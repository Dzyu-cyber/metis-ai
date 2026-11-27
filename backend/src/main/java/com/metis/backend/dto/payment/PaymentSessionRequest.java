package com.metis.backend.dto.payment;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PaymentSessionRequest(

        @NotBlank
        @Size(max = 100)
        String orderNumber

) {
}
