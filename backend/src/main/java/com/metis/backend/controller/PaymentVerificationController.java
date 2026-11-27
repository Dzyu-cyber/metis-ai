package com.metis.backend.controller;

import com.metis.backend.dto.payment.PaymentVerificationResponse;
import com.metis.backend.service.payment.PaymentService;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/payments")
public class PaymentVerificationController {

    private final PaymentService paymentService;

    public PaymentVerificationController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/orders/{orderNumber}/verify")
    public ResponseEntity<PaymentVerificationResponse> verifyPayment(
            @PathVariable String orderNumber,
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                paymentService.verifyPayment(orderNumber, authentication)
        );
    }
}
