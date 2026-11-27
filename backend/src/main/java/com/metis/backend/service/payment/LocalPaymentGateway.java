package com.metis.backend.service.payment;

import com.metis.backend.entity.PaymentAttemptStatus;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Component
public class LocalPaymentGateway implements PaymentGateway {

    private final ConcurrentMap<String, PaymentVerification> paymentResults =
            new ConcurrentHashMap<>();

    @Override
    public PaymentSession createSession(PaymentGatewayRequest request) {

        String gatewayReference = "SIM-" +
                UUID.randomUUID()
                        .toString()
                        .replace("-", "")
                        .toUpperCase();

        LocalDateTime expiresAt = LocalDateTime.now().plusMinutes(15);

        paymentResults.put(
                gatewayReference,
                new PaymentVerification(
                        PaymentAttemptStatus.PENDING,
                        null,
                        null
                )
        );

        return new PaymentSession(
                gatewayReference,
                "/payment-simulator/" + gatewayReference,
                expiresAt
        );
    }

    @Override
    public PaymentVerification verifyPayment(String gatewayReference) {

        PaymentVerification result = paymentResults.get(gatewayReference);

        if (result == null) {
            throw new IllegalArgumentException(
                    "Payment reference not found"
            );
        }

        return result;
    }

    public void simulateSuccess(String gatewayReference) {

        updatePaymentResult(
                gatewayReference,
                new PaymentVerification(
                        PaymentAttemptStatus.SUCCEEDED,
                        "SIM-TXN-" + UUID.randomUUID()
                                .toString()
                                .replace("-", "")
                                .toUpperCase(),
                        null
                )
        );
    }

    public void simulateFailure(String gatewayReference) {

        updatePaymentResult(
                gatewayReference,
                new PaymentVerification(
                        PaymentAttemptStatus.FAILED,
                        null,
                        "Payment declined by simulator"
                )
        );
    }

    private void updatePaymentResult(
            String gatewayReference,
            PaymentVerification verification
    ) {

        PaymentVerification existing = paymentResults.get(gatewayReference);

        if (existing == null) {
            throw new IllegalArgumentException(
                    "Payment reference not found"
            );
        }

        if (existing.status() != PaymentAttemptStatus.PENDING) {
            throw new IllegalStateException(
                    "Payment has already been completed"
            );
        }

        paymentResults.put(gatewayReference, verification);
    }
}
