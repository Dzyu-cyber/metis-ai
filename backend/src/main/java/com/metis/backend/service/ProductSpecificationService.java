package com.metis.backend.service;

import com.metis.backend.dto.ProductSpecificationRequest;
import com.metis.backend.dto.ProductSpecificationResponse;
import com.metis.backend.entity.Product;
import com.metis.backend.entity.ProductSpecification;
import com.metis.backend.exception.ConflictException;
import com.metis.backend.exception.ResourceNotFoundException;
import com.metis.backend.repository.ProductRepository;
import com.metis.backend.repository.ProductSpecificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ProductSpecificationService {

    private final ProductSpecificationRepository specificationRepository;
    private final ProductRepository productRepository;

    public ProductSpecificationService(
            ProductSpecificationRepository specificationRepository,
            ProductRepository productRepository) {

        this.specificationRepository = specificationRepository;
        this.productRepository = productRepository;
    }

    public List<ProductSpecificationResponse> getSpecifications(Long productId) {

        if (!productRepository.existsById(productId)) {
            throw new ResourceNotFoundException("Product not found");
        }

        return specificationRepository.findAllByProduct_Id(productId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public ProductSpecificationResponse createSpecification(
            Long productId,
            ProductSpecificationRequest request) {

        Product product = productRepository.findById(productId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Product not found"));

        String specName = normalize(request.getSpecName());
        String specValue = normalize(request.getSpecValue());

        if (specificationRepository
                .existsByProduct_IdAndSpecNameIgnoreCase(productId, specName)) {

            throw new ConflictException(
                    "Specification already exists for this product: " + specName
            );
        }

        ProductSpecification specification = new ProductSpecification(
                specName,
                specValue,
                product
        );

        return toResponse(specificationRepository.save(specification));
    }

    @Transactional
    public ProductSpecificationResponse updateSpecification(
            Long productId,
            Long id,
            ProductSpecificationRequest request) {

        ProductSpecification specification = specificationRepository
                .findByIdAndProduct_Id(id, productId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Specification not found"));

        String specName = normalize(request.getSpecName());
        String specValue = normalize(request.getSpecValue());

        if (specificationRepository
                .existsByProduct_IdAndSpecNameIgnoreCaseAndIdNot(
                        productId,
                        specName,
                        id
                )) {

            throw new ConflictException(
                    "Specification already exists for this product: " + specName
            );
        }

        specification.setSpecName(specName);
        specification.setSpecValue(specValue);

        return toResponse(specificationRepository.save(specification));
    }

    @Transactional
    public void deleteSpecification(Long productId, Long id) {

        ProductSpecification specification = specificationRepository
                .findByIdAndProduct_Id(id, productId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Specification not found"));

        specificationRepository.delete(specification);
    }

    private String normalize(String value) {
        return value.trim();
    }

    private ProductSpecificationResponse toResponse(
            ProductSpecification specification) {

        return new ProductSpecificationResponse(
                specification.getId(),
                specification.getSpecName(),
                specification.getSpecValue()
        );
    }
}
