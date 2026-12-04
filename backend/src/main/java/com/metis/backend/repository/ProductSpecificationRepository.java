package com.metis.backend.repository;

import com.metis.backend.entity.ProductSpecification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ProductSpecificationRepository
        extends JpaRepository<ProductSpecification, Long> {

    List<ProductSpecification> findAllByProduct_Id(Long productId);

    List<ProductSpecification> findAllByProduct_IdIn(
            Collection<Long> productIds
    );

    Optional<ProductSpecification> findByIdAndProduct_Id(
            Long id,
            Long productId
    );

    boolean existsByProduct_IdAndSpecNameIgnoreCase(
            Long productId,
            String specName
    );

    boolean existsByProduct_IdAndSpecNameIgnoreCaseAndIdNot(
            Long productId,
            String specName,
            Long id
    );
}
