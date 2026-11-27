package com.metis.backend.service.payment;

import com.metis.backend.entity.PaymentAttemptStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public interface PaymentGateway {

    PaymentSession createSession(PaymentGatewayRequest request);

    PaymentVerification verifyPayment(String gatewayReference);

    record PaymentGatewayRequest(
            String orderNumber,
            BigDecimal amount,
            String currency,
            String idempotencyKey
    ) {
    }

    record PaymentSession(
            String gatewayReference,
            String checkoutUrl,
            LocalDateTime expiresAt
    ) {
    }

    record PaymentVerification(
            PaymentAttemptStatus status,
            String gatewayTransactionId,
            String failureReason
    ) {
    }
}
