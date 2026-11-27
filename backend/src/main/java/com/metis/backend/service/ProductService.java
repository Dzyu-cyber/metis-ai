package com.metis.backend.service;

import com.metis.backend.dto.ProductRequest;
import com.metis.backend.dto.ProductResponse;
import com.metis.backend.dto.ProductPageResponse;
import com.metis.backend.entity.Category;
import com.metis.backend.entity.InventoryMovementType;
import com.metis.backend.entity.Product;
import com.metis.backend.entity.ProductImage;
import com.metis.backend.exception.ResourceNotFoundException;
import com.metis.backend.repository.CategoryRepository;
import com.metis.backend.repository.ProductRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final InventoryService inventoryService;

    public ProductService(
            ProductRepository productRepository,
            CategoryRepository categoryRepository,
            InventoryService inventoryService
    ) {
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
        this.inventoryService = inventoryService;
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> getAllProducts() {
        return productRepository.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public Optional<ProductResponse> getProductById(Long id) {
        return productRepository.findById(id)
                .map(this::toResponse);
    }

    @Transactional
    public ProductResponse createProduct(ProductRequest request) {

        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() ->
                        new ResourceNotFoundException("Category not found"));

        int initialStock = request.getStockQuantity();

        Product product = new Product(
                request.getName(),
                request.getDescription(),
                request.getPrice(),
                0,
                category
        );

        Product savedProduct = productRepository.save(product);

        // Record the initial inventory instead of silently assigning stock.
        if (initialStock > 0) {
            inventoryService.recordMovement(
                    savedProduct,
                    initialStock,
                    InventoryMovementType.RESTOCK,
                    null,
                    "Initial stock recorded when product was created"
            );
        }

        return toResponse(savedProduct);
    }

    @Transactional
    public Optional<ProductResponse> updateProduct(
            Long id,
            ProductRequest request
    ) {

        return productRepository.findById(id)
                .map(product -> {

                    Category category = categoryRepository
                            .findById(request.getCategoryId())
                            .orElseThrow(() ->
                                    new ResourceNotFoundException(
                                            "Category not found"
                                    ));

                    product.setName(request.getName());
                    product.setDescription(request.getDescription());
                    product.setPrice(request.getPrice());
                    product.setCategory(category);

                    // Stock is intentionally not updated here.
                    // All stock changes must use InventoryService.

                    return toResponse(productRepository.save(product));
                });
    }

    @Transactional
    public boolean deleteProduct(Long id) {

        if (!productRepository.existsById(id)) {
            return false;
        }

        productRepository.deleteById(id);
        return true;
    }

    @Transactional(readOnly = true)
    public ProductPageResponse searchProducts(
            String keyword,
            Long categoryId,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            int page,
            int size,
            String sortBy,
            String direction
    ) {

        if (minPrice != null && maxPrice != null
                && minPrice.compareTo(maxPrice) > 0) {
            throw new IllegalArgumentException(
                    "Minimum price cannot exceed maximum price"
            );
        }

        if (page < 0 || size < 1 || size > 100) {
            throw new IllegalArgumentException(
                    "Invalid pagination parameters"
            );
        }

        if (!List.of("id", "name", "price").contains(sortBy)) {
            throw new IllegalArgumentException("Invalid sort field");
        }

        Sort.Direction sortDirection =
                Sort.Direction.fromOptionalString(direction)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Direction must be asc or desc"
                                ));

        Pageable pageable = PageRequest.of(
                page,
                size,
                Sort.by(sortDirection, sortBy)
        );

        Specification<Product> specification =
                ProductSpecificationFilter.search(keyword)
                        .and(ProductSpecificationFilter.hasCategory(categoryId))
                        .and(ProductSpecificationFilter.hasPriceBetween(
                                minPrice, maxPrice
                        ));

        Page<Product> productPage =
                productRepository.findAll(specification, pageable);

        List<ProductResponse> products = productPage.getContent()
                .stream()
                .map(this::toResponse)
                .toList();

        return new ProductPageResponse(
                products,
                productPage.getNumber(),
                productPage.getSize(),
                productPage.getTotalElements(),
                productPage.getTotalPages(),
                productPage.isLast()
        );
    }

    private ProductResponse toResponse(Product product) {

        List<ProductImage> images = product.getImages();

        String primaryImageUrl = images.stream()
                .filter(image -> Boolean.TRUE.equals(image.getIsPrimary()))
                .findFirst()
                .map(ProductImage::getImageUrl)
                .orElseGet(() ->
                        images.stream()
                                .findFirst()
                                .map(ProductImage::getImageUrl)
                                .orElse(null)
                );

        return new ProductResponse(
                product.getId(),
                product.getName(),
                product.getDescription(),
                product.getPrice(),
                product.getStockQuantity(),
                product.getCategory().getId(),
                product.getCategory().getName(),
                primaryImageUrl
        );
    }
}
