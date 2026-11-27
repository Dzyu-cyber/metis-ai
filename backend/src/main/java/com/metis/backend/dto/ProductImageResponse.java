package com.metis.backend.dto;

import java.time.LocalDateTime;

public class ProductImageResponse {

    private Long id;
    private String imageUrl;
    private String publicId;
    private Boolean isPrimary;
    private Integer displayOrder;
    private LocalDateTime createdAt;

    public ProductImageResponse(
            Long id,
            String imageUrl,
            String publicId,
            Boolean isPrimary,
            Integer displayOrder,
            LocalDateTime createdAt) {

        this.id = id;
        this.imageUrl = imageUrl;
        this.publicId = publicId;
        this.isPrimary = isPrimary;
        this.displayOrder = displayOrder;
        this.createdAt = createdAt;
    }

    public Long getId() {
        return id;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public String getPublicId() {
        return publicId;
    }

    public Boolean getIsPrimary() {
        return isPrimary;
    }

    public Integer getDisplayOrder() {
        return displayOrder;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
