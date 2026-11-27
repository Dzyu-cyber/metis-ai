package com.metis.backend.dto;

import java.time.LocalDateTime;

public class ProductReviewResponse {

    private Long id;
    private String reviewerName;
    private Integer rating;
    private String comment;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private boolean isOwner;

    public ProductReviewResponse(
            Long id,
            String reviewerName,
            Integer rating,
            String comment,
            LocalDateTime createdAt,
            LocalDateTime updatedAt,
            boolean isOwner) {

        this.id = id;
        this.reviewerName = reviewerName;
        this.rating = rating;
        this.comment = comment;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        this.isOwner = isOwner;
    }

    public Long getId() {
        return id;
    }

    public String getReviewerName() {
        return reviewerName;
    }

    public Integer getRating() {
        return rating;
    }

    public String getComment() {
        return comment;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public boolean isOwner() {
        return isOwner;
    }
}