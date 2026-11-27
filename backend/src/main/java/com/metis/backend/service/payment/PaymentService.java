package com.metis.backend.service.payment;

import com.metis.backend.dto.payment.PaymentSessionResponse;
import com.metis.backend.dto.payment.PaymentVerificationResponse;
import com.metis.backend.entity.*;
import com.metis.backend.repository.*;
import com.metis.backend.service.InventoryService;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

@Service
public class PaymentService {

    private final OrderRepository orderRepository;
    private final PaymentAttemptRepository paymentAttemptRepository;
    private final UserRepository userRepository;
    private final OrderItemRepository orderItemRepository;
    private final ProductRepository productRepository;
    private final PaymentGateway paymentGateway;
    private final InventoryService inventoryService;

    public PaymentService(
            OrderRepository orderRepository,
            PaymentAttemptRepository paymentAttemptRepository,
            UserRepository userRepository,
            OrderItemRepository orderItemRepository,
            ProductRepository productRepository,
            PaymentGateway paymentGateway,
            InventoryService inventoryService
    ) {
        this.orderRepository = orderRepository;
        this.paymentAttemptRepository = paymentAttemptRepository;
        this.userRepository = userRepository;
        this.orderItemRepository = orderItemRepository;
        this.productRepository = productRepository;
        this.paymentGateway = paymentGateway;
        this.inventoryService = inventoryService;
    }

    @Transactional
    public PaymentSessionResponse createPaymentSession(
            String orderNumber,
            String idempotencyKey,
            Authentication authentication
    ) {
        if (idempotencyKey == null || idempotencyKey.isBlank()
                || idempotencyKey.length() > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid Idempotency-Key"
            );
        }

        AppUser user = getAuthenticatedUser(authentication);

        CustomerOrder order = orderRepository
                .findByOrderNumberAndUser_Id(orderNumber, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Order not found"
                ));

        if (order.getPaymentMethod() != PaymentMethod.ONLINE_PAYMENT) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This order does not use online payment"
            );
        }

        if (order.getStatus() == OrderStatus.CANCELLED
                || order.getPaymentStatus() != PaymentStatus.PENDING) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This order is not eligible for payment"
            );
        }

        var existingAttempt =
                paymentAttemptRepository.findByIdempotencyKey(idempotencyKey);

        if (existingAttempt.isPresent()) {
            PaymentAttempt existing = existingAttempt.get();

            if (!existing.getOrder().getId().equals(order.getId())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Idempotency key has already been used"
                );
            }

            return toSessionResponse(existing);
        }

        List<PaymentAttempt> existingAttempts =
                paymentAttemptRepository
                        .findAllByOrder_IdOrderByCreatedAtDesc(order.getId());

        if (!existingAttempts.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A payment attempt already exists for this order"
            );
        }

        PaymentGateway.PaymentSession gatewaySession =
                paymentGateway.createSession(
                        new PaymentGateway.PaymentGatewayRequest(
                                order.getOrderNumber(),
                                order.getTotalAmount(),
                                "INR",
                                idempotencyKey
                        )
                );

        PaymentAttempt attempt = new PaymentAttempt();
        attempt.setOrder(order);
        attempt.setProvider(PaymentProvider.LOCAL_SIMULATOR);
        attempt.setStatus(PaymentAttemptStatus.PENDING);
        attempt.setAmount(order.getTotalAmount());
        attempt.setCurrency("INR");
        attempt.setIdempotencyKey(idempotencyKey);
        attempt.setGatewayReference(gatewaySession.gatewayReference());
        attempt.setCheckoutUrl(gatewaySession.checkoutUrl());
        attempt.setExpiresAt(gatewaySession.expiresAt());

        PaymentAttempt savedAttempt =
                paymentAttemptRepository.save(attempt);

        return toSessionResponse(savedAttempt);
    }

    @Transactional
    public PaymentVerificationResponse verifyPayment(
            String orderNumber,
            Authentication authentication
    ) {
        AppUser user = getAuthenticatedUser(authentication);

        CustomerOrder order = orderRepository
                .findByOrderNumberForUpdate(orderNumber)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Order not found"
                ));

        if (!order.getUser().getId().equals(user.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Order not found"
            );
        }

        List<PaymentAttempt> attempts =
                paymentAttemptRepository
                        .findAllByOrder_IdOrderByCreatedAtDesc(order.getId());

        if (attempts.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Payment attempt not found"
            );
        }

        PaymentAttempt attempt = attempts.get(0);

        if (attempt.getStatus() != PaymentAttemptStatus.PENDING) {
            return verificationResponse(
                    order, attempt, "Payment has already been processed"
            );
        }

        if (order.getStatus() == OrderStatus.CANCELLED) {
            attempt.setStatus(PaymentAttemptStatus.EXPIRED);
            attempt.setCompletedAt(LocalDateTime.now());
            order.setPaymentStatus(PaymentStatus.FAILED);

            paymentAttemptRepository.save(attempt);
            orderRepository.save(order);

            return verificationResponse(
                    order, attempt, "The order was cancelled"
            );
        }

        if (attempt.getExpiresAt() != null
                && !attempt.getExpiresAt().isAfter(LocalDateTime.now())) {
            expireAndRelease(order, attempt);

            return verificationResponse(
                    order, attempt, "Payment session expired. Reserved stock was released."
            );
        }

        PaymentGateway.PaymentVerification result =
                paymentGateway.verifyPayment(attempt.getGatewayReference());

        if (result.status() == PaymentAttemptStatus.SUCCEEDED) {
            attempt.setStatus(PaymentAttemptStatus.SUCCEEDED);
            attempt.setGatewayTransactionId(result.gatewayTransactionId());
            attempt.setCompletedAt(LocalDateTime.now());

            order.setPaymentStatus(PaymentStatus.PAID);
            order.setStatus(OrderStatus.CONFIRMED);

            paymentAttemptRepository.save(attempt);
            orderRepository.save(order);

            return verificationResponse(
                    order, attempt, "Payment successful"
            );
        }

        if (result.status() == PaymentAttemptStatus.FAILED
                || result.status() == PaymentAttemptStatus.EXPIRED) {
            attempt.setStatus(result.status());
            attempt.setFailureReason(result.failureReason());
            attempt.setCompletedAt(LocalDateTime.now());

            order.setPaymentStatus(PaymentStatus.FAILED);
            order.setStatus(OrderStatus.CANCELLED);

            releaseReservedStock(order);

            paymentAttemptRepository.save(attempt);
            orderRepository.save(order);

            return verificationResponse(
                    order, attempt, "Payment failed. Reserved stock was released."
            );
        }

        return verificationResponse(
                order, attempt, "Payment is still pending"
        );
    }

    private void expireAndRelease(
            CustomerOrder order,
            PaymentAttempt attempt
    ) {
        attempt.setStatus(PaymentAttemptStatus.EXPIRED);
        attempt.setFailureReason("Payment session expired");
        attempt.setCompletedAt(LocalDateTime.now());

        order.setPaymentStatus(PaymentStatus.FAILED);
        order.setStatus(OrderStatus.CANCELLED);

        releaseReservedStock(order);

        paymentAttemptRepository.save(attempt);
        orderRepository.save(order);
    }

    private void releaseReservedStock(CustomerOrder order) {
        List<OrderItem> items =
                orderItemRepository.findAllByOrder_Id(order.getId());

        List<OrderItem> sortedItems = items.stream()
                .sorted(Comparator.comparing(OrderItem::getProductId))
                .toList();

        for (OrderItem item : sortedItems) {
            Product product = productRepository
                    .findByIdForUpdate(item.getProductId())
                    .orElse(null);

            if (product != null) {
                inventoryService.recordMovement(
                        product,
                        item.getQuantity(),
                        InventoryMovementType.ORDER_RESERVATION_RELEASED,
                        order.getOrderNumber(),
                        "Reserved stock released after payment failure or expiry"
                );
            }
        }
    }

    private AppUser getAuthenticatedUser(Authentication authentication) {
        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "User not found"
                ));
    }

    private PaymentSessionResponse toSessionResponse(
            PaymentAttempt attempt
    ) {
        return new PaymentSessionResponse(
                attempt.getId(),
                attempt.getOrder().getOrderNumber(),
                attempt.getProvider(),
                attempt.getStatus(),
                attempt.getAmount(),
                attempt.getCurrency(),
                attempt.getCheckoutUrl(),
                attempt.getExpiresAt()
        );
    }

    private PaymentVerificationResponse verificationResponse(
            CustomerOrder order,
            PaymentAttempt attempt,
            String message
    ) {
        return new PaymentVerificationResponse(
                order.getOrderNumber(),
                attempt.getStatus(),
                order.getPaymentStatus(),
                order.getStatus(),
                message
        );
    }
}
