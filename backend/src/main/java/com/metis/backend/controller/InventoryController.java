package com.metis.backend.controller;

import com.metis.backend.dto.InventoryAdjustmentRequest;
import com.metis.backend.dto.InventoryMovementResponse;
import com.metis.backend.dto.InventoryStockResponse;
import com.metis.backend.service.InventoryService;

import jakarta.validation.Valid;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/inventory")
@PreAuthorize("hasRole('ADMIN')")
public class InventoryController {

    private final InventoryService inventoryService;

    public InventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    // View all inventory movements
    @GetMapping("/movements")
    public List<InventoryMovementResponse> getAllMovements() {
        return inventoryService.getAllMovements();
    }

    // View movement history for one product
    @GetMapping("/products/{productId}/movements")
    public List<InventoryMovementResponse> getProductMovements(
            @PathVariable Long productId
    ) {
        return inventoryService.getMovementsByProduct(productId);
    }

    // Adjust product stock
    @PostMapping("/products/{productId}/adjustments")
    public InventoryMovementResponse adjustStock(
            @PathVariable Long productId,
            @Valid @RequestBody InventoryAdjustmentRequest request
    ) {
        return inventoryService.adjustStock(
                productId,
                request.quantityChanged(),
                request.movementType(),
                request.notes()
        );
    }

    // View products that have low or zero stock
    @GetMapping("/low-stock")
    public List<InventoryStockResponse> getLowStockProducts(
            @RequestParam(required = false) Integer threshold
    ) {
        return inventoryService.getLowStockProducts(threshold);
    }
}
