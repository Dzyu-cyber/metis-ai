package com.metis.backend.service;

import com.metis.backend.dto.InventoryMovementResponse;
import com.metis.backend.dto.InventoryStockResponse;
import com.metis.backend.entity.InventoryMovement;
import com.metis.backend.entity.InventoryMovementType;
import com.metis.backend.entity.Product;
import com.metis.backend.repository.InventoryMovementRepository;
import com.metis.backend.repository.ProductRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class InventoryService {

    private final ProductRepository productRepository;
    private final InventoryMovementRepository movementRepository;
    private final int defaultLowStockThreshold;

    public InventoryService(
            ProductRepository productRepository,
            InventoryMovementRepository movementRepository,
            @Value("${inventory.low-stock-threshold:5}")
            int defaultLowStockThreshold
    ) {
        this.productRepository = productRepository;
        this.movementRepository = movementRepository;
        this.defaultLowStockThreshold = defaultLowStockThreshold;
    }

    @Transactional
    public InventoryMovement recordMovement(
            Product product,
            int quantityChanged,
            InventoryMovementType movementType,
            String orderNumber,
            String notes
    ) {
        if (product == null) {
            throw new IllegalArgumentException("Product cannot be null.");
        }

        if (quantityChanged == 0) {
            throw new IllegalArgumentException(
                    "Inventory movement quantity cannot be zero."
            );
        }

        if (movementType == null) {
            throw new IllegalArgumentException(
                    "Inventory movement type cannot be null."
            );
        }

        Integer currentStock = product.getStockQuantity();

        if (currentStock == null || currentStock < 0) {
            throw new IllegalStateException(
                    "Product has an invalid stock quantity."
            );
        }

        int stockBefore = currentStock;
        long calculatedStockAfter = (long) stockBefore + quantityChanged;

        if (calculatedStockAfter < 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Insufficient stock for product: " + product.getName()
            );
        }

        if (calculatedStockAfter > Integer.MAX_VALUE) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Stock quantity exceeds the maximum allowed value."
            );
        }

        int stockAfter = (int) calculatedStockAfter;

        product.setStockQuantity(stockAfter);
        productRepository.save(product);

        InventoryMovement movement = new InventoryMovement();
        movement.setProductId(product.getId());
        movement.setProductName(product.getName());
        movement.setMovementType(movementType);
        movement.setQuantityChanged(quantityChanged);
        movement.setStockBefore(stockBefore);
        movement.setStockAfter(stockAfter);
        movement.setOrderNumber(orderNumber);
        movement.setNotes(notes);

        return movementRepository.save(movement);
    }

    @Transactional
    public InventoryMovementResponse adjustStock(
            Long productId,
            int quantityChanged,
            InventoryMovementType movementType,
            String notes
    ) {
        if (quantityChanged == 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Quantity change cannot be zero."
            );
        }

        if (movementType != InventoryMovementType.RESTOCK
                && movementType != InventoryMovementType.ADMIN_ADJUSTMENT) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only RESTOCK and ADMIN_ADJUSTMENT are allowed here."
            );
        }

        if (movementType == InventoryMovementType.RESTOCK
                && quantityChanged < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Restock quantity must be positive."
            );
        }

        Product product = productRepository.findByIdForUpdate(productId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Product not found with ID: " + productId
                ));

        InventoryMovement movement = recordMovement(
                product,
                quantityChanged,
                movementType,
                null,
                notes
        );

        return toResponse(movement);
    }

    @Transactional(readOnly = true)
    public List<InventoryMovementResponse> getAllMovements() {
        return movementRepository
                .findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<InventoryMovementResponse> getMovementsByProduct(
            Long productId
    ) {
        // Movement history is retained even if the product is deleted.
        return movementRepository
                .findAllByProductIdOrderByCreatedAtDesc(productId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<InventoryStockResponse> getLowStockProducts(
            Integer requestedThreshold
    ) {
        int threshold = requestedThreshold != null
                ? requestedThreshold
                : defaultLowStockThreshold;

        if (threshold < 0 || threshold > 10000) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Threshold must be between 0 and 10000."
            );
        }

        return productRepository.findAll()
                .stream()
                .filter(product -> product.getStockQuantity() <= threshold)
                .map(product -> new InventoryStockResponse(
                        product.getId(),
                        product.getName(),
                        product.getCategory().getName(),
                        product.getStockQuantity(),
                        threshold,
                        product.getStockQuantity() == 0
                ))
                .toList();
    }

    private InventoryMovementResponse toResponse(
            InventoryMovement movement
    ) {
        return new InventoryMovementResponse(
                movement.getId(),
                movement.getProductId(),
                movement.getProductName(),
                movement.getMovementType(),
                movement.getQuantityChanged(),
                movement.getStockBefore(),
                movement.getStockAfter(),
                movement.getOrderNumber(),
                movement.getNotes(),
                movement.getCreatedAt()
        );
    }
}
