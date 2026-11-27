package com.metis.backend.controller;

import com.metis.backend.dto.payment.PaymentSessionRequest;
import com.metis.backend.dto.payment.PaymentSessionResponse;
import com.metis.backend.service.payment.PaymentService;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/orders/{orderNumber}/session")
    public ResponseEntity<PaymentSessionResponse> createPaymentSession(
            @PathVariable String orderNumber,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody PaymentSessionRequest request,
            Authentication authentication
    ) {

        if (!orderNumber.equals(request.orderNumber())) {
            throw new IllegalArgumentException(
                    "Order number in request does not match URL"
            );
        }

        PaymentSessionResponse response =
                paymentService.createPaymentSession(
                        orderNumber,
                        idempotencyKey,
                        authentication
                );

        return ResponseEntity.ok(response);
    }
}