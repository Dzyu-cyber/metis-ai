package com.metis.backend.controller;

import com.metis.backend.dto.CheckoutRequest;
import com.metis.backend.dto.payment.PaymentSessionResponse;
import com.metis.backend.service.OrderService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/orders/checkout")
public class OnlineCheckoutController {

    private final OrderService orderService;

    public OnlineCheckoutController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping("/online")
    public ResponseEntity<PaymentSessionResponse> checkoutOnline(
            @Valid @RequestBody CheckoutRequest request,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            Authentication authentication
    ) {
        PaymentSessionResponse response = orderService.checkoutOnline(
                request,
                idempotencyKey,
                authentication
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}
