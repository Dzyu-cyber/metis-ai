package com.metis.backend.repository;

import com.metis.backend.entity.ProductImage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProductImageRepository
        extends JpaRepository<ProductImage, Long> {

    List<ProductImage> findByProduct_IdOrderByIsPrimaryDescDisplayOrderAscCreatedAtAsc(
            Long productId
    );

    Optional<ProductImage> findByIdAndProduct_Id(
            Long imageId,
            Long productId
    );

    long countByProduct_Id(Long productId);

    boolean existsByProduct_IdAndIsPrimaryTrue(Long productId);
}
