package com.metis.backend.dto;

import com.metis.backend.entity.InventoryMovementType;

import java.time.LocalDateTime;

public record InventoryMovementResponse(
        Long id,
        Long productId,
        String productName,
        InventoryMovementType movementType,
        Integer quantityChanged,
        Integer stockBefore,
        Integer stockAfter,
        String orderNumber,
        String notes,
        LocalDateTime createdAt
) {
}
