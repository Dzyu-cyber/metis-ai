package com.metis.backend.service;

import com.metis.backend.dto.CheckoutRequest;
import com.metis.backend.dto.OrderItemResponse;
import com.metis.backend.dto.OrderResponse;
import com.metis.backend.dto.payment.PaymentSessionResponse;
import com.metis.backend.service.payment.PaymentService;
import com.metis.backend.entity.*;
import com.metis.backend.repository.*;


import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;


import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final InventoryService inventoryService;
    private final PaymentService paymentService;

    public OrderService(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            CartRepository cartRepository,
            CartItemRepository cartItemRepository,
            ProductRepository productRepository,
            UserRepository userRepository,
            InventoryService inventoryService,
            PaymentService paymentService
    ) {
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.inventoryService = inventoryService;
        this.paymentService = paymentService;
    }

    @Transactional
    public OrderResponse checkout(CheckoutRequest request, Authentication authentication) {
        AppUser user = getAuthenticatedUser(authentication);

        CustomerOrder order = createOrder(
                request,
                user,
                PaymentMethod.CASH_ON_DELIVERY,
                InventoryMovementType.ORDER_PLACED,
                "Stock deducted for cash-on-delivery checkout"
        );

        return buildOrderResponse(
                order,
                orderItemRepository.findAllByOrder_Id(order.getId())
        );
    }

    @Transactional
    public PaymentSessionResponse checkoutOnline(
            CheckoutRequest request,
            String idempotencyKey,
            Authentication authentication
    ) {
        if (idempotencyKey == null || idempotencyKey.isBlank()
                || idempotencyKey.length() > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A valid Idempotency-Key header is required"
            );
        }

        AppUser user = getAuthenticatedUser(authentication);

        CustomerOrder order = createOrder(
                request,
                user,
                PaymentMethod.ONLINE_PAYMENT,
                InventoryMovementType.ORDER_RESERVED,
                "Stock reserved for online payment"
        );

        PaymentSessionResponse paymentSession =
                paymentService.createPaymentSession(
                        order.getOrderNumber(),
                        idempotencyKey,
                        authentication
                );

        Cart cart = cartRepository.findByUser_Id(user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.CONFLICT, "Your cart is empty"
                ));

        cartItemRepository.deleteAllByCart_Id(cart.getId());

        return paymentSession;
    }

    private CustomerOrder createOrder(
            CheckoutRequest request,
            AppUser user,
            PaymentMethod paymentMethod,
            InventoryMovementType movementType,
            String movementNotes
    ) {
        Cart cart = cartRepository.findByUser_Id(user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.CONFLICT, "Your cart is empty"
                ));

        List<CartItem> cartItems =
                cartItemRepository.findAllByCart_IdOrderByIdAsc(cart.getId());

        if (cartItems.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Your cart is empty"
            );
        }

        List<CartItem> sortedItems = cartItems.stream()
                .sorted(Comparator.comparing(item -> item.getProduct().getId()))
                .toList();

        CustomerOrder order = new CustomerOrder();
        String orderNumber = "ORD-" +
                UUID.randomUUID().toString().replace("-", "").toUpperCase();

        order.setOrderNumber(orderNumber);
        order.setUser(user);
        order.setStatus(OrderStatus.PLACED);
        order.setPaymentStatus(PaymentStatus.PENDING);
        order.setPaymentMethod(paymentMethod);
        order.setShippingFullName(request.shippingFullName());
        order.setShippingPhone(request.shippingPhone());
        order.setAddressLine1(request.addressLine1());
        order.setAddressLine2(request.addressLine2());
        order.setCity(request.city());
        order.setState(request.state());
        order.setPostalCode(request.postalCode());
        order.setCountry(request.country());

        BigDecimal total = BigDecimal.ZERO;
        List<OrderItem> orderItems = new ArrayList<>();

        for (CartItem cartItem : sortedItems) {
            Long productId = cartItem.getProduct().getId();

            Product product = productRepository.findByIdForUpdate(productId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "A product in your cart is no longer available"
                    ));

            int quantity = cartItem.getQuantity();

            if (quantity <= 0) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT, "Invalid cart quantity"
                );
            }

            if (product.getStockQuantity() < quantity) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Insufficient stock for " + product.getName()
                );
            }

            BigDecimal unitPrice = product.getPrice();
            BigDecimal lineTotal =
                    unitPrice.multiply(BigDecimal.valueOf(quantity));

            OrderItem orderItem = new OrderItem(
                    order,
                    product.getId(),
                    product.getName(),
                    unitPrice,
                    quantity,
                    lineTotal
            );

            orderItems.add(orderItem);
            total = total.add(lineTotal);

            inventoryService.recordMovement(
                    product,
                    -quantity,
                    movementType,
                    orderNumber,
                    movementNotes
            );
        }

        order.setTotalAmount(total);

        CustomerOrder savedOrder = orderRepository.save(order);
        orderItemRepository.saveAll(orderItems);

        return savedOrder;
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getMyOrders(Authentication authentication) {
        AppUser user = getAuthenticatedUser(authentication);

        List<CustomerOrder> orders =
                orderRepository.findAllByUser_IdOrderByCreatedAtDesc(user.getId());

        return orders.stream().map(order -> {
            List<OrderItem> items =
                    orderItemRepository.findAllByOrder_Id(order.getId());
            return buildOrderResponse(order, items);
        }).toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse getMyOrder(
            String orderNumber,
            Authentication authentication
    ) {
        AppUser user = getAuthenticatedUser(authentication);

        CustomerOrder order = orderRepository
                .findByOrderNumberAndUser_Id(orderNumber, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Order not found"
                ));

        List<OrderItem> items =
                orderItemRepository.findAllByOrder_Id(order.getId());

        return buildOrderResponse(order, items);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getAllOrders() {
        List<CustomerOrder> orders =
                orderRepository.findAllByOrderByCreatedAtDesc();

        return orders.stream().map(order -> {
            List<OrderItem> items =
                    orderItemRepository.findAllByOrder_Id(order.getId());
            return buildOrderResponse(order, items);
        }).toList();
    }

    @Transactional
    public OrderResponse updateOrderStatus(
            String orderNumber,
            OrderStatus newStatus
    ) {
        CustomerOrder order = orderRepository
                .findByOrderNumberForUpdate(orderNumber)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Order not found"
                ));

        OrderStatus currentStatus = order.getStatus();

        Map<OrderStatus, List<OrderStatus>> allowedTransitions = Map.of(
                OrderStatus.PLACED,
                List.of(OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
                OrderStatus.CONFIRMED,
                List.of(OrderStatus.PROCESSING, OrderStatus.CANCELLED),
                OrderStatus.PROCESSING,
                List.of(OrderStatus.SHIPPED, OrderStatus.CANCELLED),
                OrderStatus.SHIPPED,
                List.of(OrderStatus.DELIVERED),
                OrderStatus.DELIVERED,
                List.of(),
                OrderStatus.CANCELLED,
                List.of()
        );

        if (!allowedTransitions.get(currentStatus).contains(newStatus)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot change order status from " + currentStatus
                            + " to " + newStatus
            );
        }

        if (newStatus == OrderStatus.CANCELLED) {
            List<OrderItem> items =
                    orderItemRepository.findAllByOrder_Id(order.getId());

            List<OrderItem> sortedItems = items.stream()
                    .sorted(Comparator.comparing(OrderItem::getProductId))
                    .toList();

            InventoryMovementType movementType =
                    order.getPaymentMethod() == PaymentMethod.ONLINE_PAYMENT
                            && order.getPaymentStatus() == PaymentStatus.PENDING
                            ? InventoryMovementType.ORDER_RESERVATION_RELEASED
                            : InventoryMovementType.ORDER_CANCELLED;

            String notes = movementType ==
                    InventoryMovementType.ORDER_RESERVATION_RELEASED
                    ? "Reserved stock released because unpaid order was cancelled"
                    : "Stock restored because order was cancelled";

            for (OrderItem item : sortedItems) {
                productRepository.findByIdForUpdate(item.getProductId())
                        .ifPresent(product -> inventoryService.recordMovement(
                                product,
                                item.getQuantity(),
                                movementType,
                                order.getOrderNumber(),
                                notes
                        ));
            }
        }

        order.setStatus(newStatus);
        CustomerOrder savedOrder = orderRepository.save(order);

        List<OrderItem> items =
                orderItemRepository.findAllByOrder_Id(savedOrder.getId());

        return buildOrderResponse(savedOrder, items);
    }

    private AppUser getAuthenticatedUser(Authentication authentication) {
        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "User not found"
                ));
    }

    private OrderResponse buildOrderResponse(
            CustomerOrder order,
            List<OrderItem> items
    ) {
        List<OrderItemResponse> itemResponses = items.stream()
                .map(item -> new OrderItemResponse(
                        item.getId(),
                        item.getProductId(),
                        item.getProductName(),
                        item.getUnitPrice(),
                        item.getQuantity(),
                        item.getLineTotal()
                ))
                .toList();

        return new OrderResponse(
                order.getId(),
                order.getOrderNumber(),
                order.getStatus(),
                order.getPaymentStatus(),
                order.getPaymentMethod(),
                order.getTotalAmount(),
                order.getShippingFullName(),
                order.getShippingPhone(),
                order.getAddressLine1(),
                order.getAddressLine2(),
                order.getCity(),
                order.getState(),
                order.getPostalCode(),
                order.getCountry(),
                order.getCreatedAt(),
                itemResponses
        );
    }
}
