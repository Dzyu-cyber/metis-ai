package com.metis.backend.dto;

public record InventoryStockResponse(
        Long productId,
        String productName,
        String categoryName,
        Integer stockQuantity,
        Integer lowStockThreshold,
        boolean outOfStock
) {
}
