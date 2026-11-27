package com.metis.backend.repository;

import com.metis.backend.entity.InventoryMovement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InventoryMovementRepository
        extends JpaRepository<InventoryMovement, Long> {

    List<InventoryMovement> findAllByOrderByCreatedAtDesc();

    List<InventoryMovement> findAllByProductIdOrderByCreatedAtDesc(
            Long productId
    );

    List<InventoryMovement> findAllByOrderNumberOrderByCreatedAtDesc(
            String orderNumber
    );
}
