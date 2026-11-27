package com.metis.backend.dto.payment;

import com.metis.backend.entity.OrderStatus;
import com.metis.backend.entity.PaymentStatus;
import com.metis.backend.entity.PaymentAttemptStatus;

public record PaymentVerificationResponse(
        String orderNumber,
        PaymentAttemptStatus attemptStatus,
        PaymentStatus paymentStatus,
        OrderStatus orderStatus,
        String message
) {}
