package com.metis.backend.dto.payment;

import com.metis.backend.entity.PaymentAttemptStatus;
import com.metis.backend.entity.PaymentProvider;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentSessionResponse(
        Long paymentAttemptId,
        String orderNumber,
        PaymentProvider provider,
        PaymentAttemptStatus status,
        BigDecimal amount,
        String currency,
        String checkoutUrl,
        LocalDateTime expiresAt
) {
}