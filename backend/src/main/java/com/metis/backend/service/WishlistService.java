package com.metis.backend.service;

import com.metis.backend.dto.ProductResponse;
import com.metis.backend.dto.WishlistItemResponse;
import com.metis.backend.entity.AppUser;
import com.metis.backend.entity.Product;
import com.metis.backend.entity.ProductImage;
import com.metis.backend.entity.WishlistItem;
import com.metis.backend.exception.ResourceNotFoundException;
import com.metis.backend.repository.ProductRepository;
import com.metis.backend.repository.UserRepository;
import com.metis.backend.repository.WishlistItemRepository;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class WishlistService {

    private final WishlistItemRepository wishlistRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;

    public WishlistService(
            WishlistItemRepository wishlistRepository,
            UserRepository userRepository,
            ProductRepository productRepository
    ) {
        this.wishlistRepository = wishlistRepository;
        this.userRepository = userRepository;
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public List<WishlistItemResponse> getWishlist(
            Authentication authentication
    ) {
        AppUser user = getAuthenticatedUser(authentication);

        return wishlistRepository
                .findAllByUser_IdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public WishlistItemResponse addToWishlist(
            Long productId,
            Authentication authentication
    ) {
        AppUser user = getAuthenticatedUser(authentication);

        Product product = productRepository.findById(productId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Product not found")
                );

        // Adding an existing item is harmless and does not create duplicates.
        return wishlistRepository
                .findByUser_IdAndProduct_Id(user.getId(), productId)
                .map(this::toResponse)
                .orElseGet(() -> {
                    WishlistItem item = new WishlistItem(user, product);
                    WishlistItem savedItem = wishlistRepository.save(item);
                    return toResponse(savedItem);
                });
    }

    @Transactional
    public void removeFromWishlist(
            Long productId,
            Authentication authentication
    ) {
        AppUser user = getAuthenticatedUser(authentication);

        wishlistRepository
                .findByUser_IdAndProduct_Id(user.getId(), productId)
                .ifPresent(wishlistRepository::delete);
    }

    private AppUser getAuthenticatedUser(
            Authentication authentication
    ) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new IllegalStateException("User is not authenticated");
        }

        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() ->
                        new ResourceNotFoundException("User not found")
                );
    }

    private WishlistItemResponse toResponse(WishlistItem item) {
        Product product = item.getProduct();

        List<ProductImage> images = product.getImages();

        String primaryImageUrl = images.stream()
                .filter(image ->
                        Boolean.TRUE.equals(image.getIsPrimary())
                )
                .findFirst()
                .map(ProductImage::getImageUrl)
                .orElseGet(() ->
                        images.stream()
                                .findFirst()
                                .map(ProductImage::getImageUrl)
                                .orElse(null)
                );

        ProductResponse productResponse = new ProductResponse(
                product.getId(),
                product.getName(),
                product.getDescription(),
                product.getPrice(),
                product.getStockQuantity(),
                product.getCategory().getId(),
                product.getCategory().getName(),
                primaryImageUrl
        );

        return new WishlistItemResponse(
                item.getId(),
                item.getCreatedAt(),
                productResponse
        );
    }
}
