package com.metis.backend.service;

import com.metis.backend.dto.ImageUploadResponse;
import com.metis.backend.dto.ProductImageResponse;
import com.metis.backend.entity.Product;
import com.metis.backend.entity.ProductImage;
import com.metis.backend.exception.ResourceNotFoundException;
import com.metis.backend.repository.ProductImageRepository;
import com.metis.backend.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@Service
public class ProductImageService {

    private final ProductImageRepository productImageRepository;
    private final ProductRepository productRepository;
    private final CloudinaryService cloudinaryService;

    public ProductImageService(
            ProductImageRepository productImageRepository,
            ProductRepository productRepository,
            CloudinaryService cloudinaryService) {

        this.productImageRepository = productImageRepository;
        this.productRepository = productRepository;
        this.cloudinaryService = cloudinaryService;
    }

    public List<ProductImageResponse> getProductImages(Long productId) {

        if (!productRepository.existsById(productId)) {
            throw new ResourceNotFoundException("Product not found");
        }

        return productImageRepository
                .findByProduct_IdOrderByIsPrimaryDescDisplayOrderAscCreatedAtAsc(
                        productId
                )
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public ProductImageResponse uploadImage(
            Long productId,
            MultipartFile file) {

        Product product = productRepository.findByIdForUpdate(productId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Product not found"));

        List<ProductImage> existingImages =
                productImageRepository
                        .findByProduct_IdOrderByIsPrimaryDescDisplayOrderAscCreatedAtAsc(
                                productId
                        );

        ImageUploadResponse uploadedImage =
                cloudinaryService.uploadImage(file);

        try {
            boolean isPrimary = existingImages.isEmpty();

            ProductImage productImage = new ProductImage(
                    product,
                    uploadedImage.getSecureUrl(),
                    uploadedImage.getPublicId(),
                    isPrimary,
                    existingImages.size()
            );

            product.addImage(productImage);

            ProductImage savedImage =
                    productImageRepository.save(productImage);

            return toResponse(savedImage);

        } catch (RuntimeException exception) {

            try {
                cloudinaryService.deleteImage(uploadedImage.getPublicId());
            } catch (RuntimeException cleanupException) {
                exception.addSuppressed(cleanupException);
            }

            throw exception;
        }
    }

    @Transactional
    public ProductImageResponse setPrimaryImage(
            Long productId,
            Long imageId) {

        productRepository.findByIdForUpdate(productId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Product not found"));

        List<ProductImage> images =
                productImageRepository
                        .findByProduct_IdOrderByIsPrimaryDescDisplayOrderAscCreatedAtAsc(
                                productId
                        );

        ProductImage selectedImage = images.stream()
                .filter(image -> image.getId().equals(imageId))
                .findFirst()
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Product image not found"
                        ));

        for (ProductImage image : images) {
            image.setIsPrimary(image.getId().equals(imageId));
        }

        productImageRepository.saveAll(images);

        return toResponse(selectedImage);
    }

    @Transactional
    public void deleteImage(Long productId, Long imageId) {

        Product product = productRepository.findByIdForUpdate(productId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Product not found"));

        ProductImage image = productImageRepository
                .findByIdAndProduct_Id(imageId, productId)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Product image not found"
                        ));

        boolean wasPrimary = Boolean.TRUE.equals(image.getIsPrimary());

        // Remove the actual image from Cloudinary first.
        cloudinaryService.deleteImage(image.getPublicId());

        // Remove the database relationship.
        product.removeImage(image);

        productImageRepository.flush();

        // Assign a new primary image if the previous one was deleted.
        if (wasPrimary) {

            List<ProductImage> remainingImages =
                    productImageRepository
                            .findByProduct_IdOrderByIsPrimaryDescDisplayOrderAscCreatedAtAsc(
                                    productId
                            );

            if (!remainingImages.isEmpty()) {
                ProductImage nextPrimary = remainingImages.get(0);

                nextPrimary.setIsPrimary(true);

                productImageRepository.save(nextPrimary);
            }
        }
    }

    private ProductImageResponse toResponse(ProductImage image) {

        return new ProductImageResponse(
                image.getId(),
                image.getImageUrl(),
                image.getPublicId(),
                image.getIsPrimary(),
                image.getDisplayOrder(),
                image.getCreatedAt()
        );
    }
}
