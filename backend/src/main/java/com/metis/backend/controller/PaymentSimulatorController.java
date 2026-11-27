package com.metis.backend.controller;

import com.metis.backend.service.payment.LocalPaymentGateway;
import org.springframework.context.annotation.Profile;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/payment-simulator")
@Profile("dev")
public class PaymentSimulatorController {

    private final LocalPaymentGateway paymentGateway;

    public PaymentSimulatorController(
            LocalPaymentGateway paymentGateway
    ) {
        this.paymentGateway = paymentGateway;
    }

    @PostMapping("/{reference}/success")
    public ResponseEntity<Map<String, String>> simulateSuccess(
            @PathVariable String reference
    ) {

        paymentGateway.simulateSuccess(reference);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Payment simulated successfully",
                        "reference", reference
                )
        );
    }

    @PostMapping("/{reference}/failure")
    public ResponseEntity<Map<String, String>> simulateFailure(
            @PathVariable String reference
    ) {

        paymentGateway.simulateFailure(reference);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Payment failure simulated",
                        "reference", reference
                )
        );
    }
}
