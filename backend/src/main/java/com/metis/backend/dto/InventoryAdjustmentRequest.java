package com.metis.backend.dto;

import com.metis.backend.entity.InventoryMovementType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record InventoryAdjustmentRequest(

        @NotNull
        Integer quantityChanged,

        @NotNull
        InventoryMovementType movementType,

        @NotBlank
        @Size(max = 500)
        String notes

) {
}
