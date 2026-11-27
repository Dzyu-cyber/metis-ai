package com.metis.backend.dto;

import java.time.LocalDateTime;

public class WishlistItemResponse {

    private Long id;
    private LocalDateTime addedAt;
    private ProductResponse product;

    public WishlistItemResponse(
            Long id,
            LocalDateTime addedAt,
            ProductResponse product
    ) {
        this.id = id;
        this.addedAt = addedAt;
        this.product = product;
    }

    public Long getId() {
        return id;
    }

    public LocalDateTime getAddedAt() {
        return addedAt;
    }

    public ProductResponse getProduct() {
        return product;
    }
}
