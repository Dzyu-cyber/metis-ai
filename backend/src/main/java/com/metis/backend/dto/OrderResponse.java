package com.metis.backend.dto;

import com.metis.backend.entity.OrderStatus;
import com.metis.backend.entity.PaymentMethod;
import com.metis.backend.entity.PaymentStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record OrderResponse(
        Long id,
        String orderNumber,
        OrderStatus status,
        PaymentStatus paymentStatus,
        PaymentMethod paymentMethod,
        BigDecimal totalAmount,

        String shippingFullName,
        String shippingPhone,
        String addressLine1,
        String addressLine2,
        String city,
        String state,
        String postalCode,
        String country,

        LocalDateTime createdAt,
        List<OrderItemResponse> items
) {}