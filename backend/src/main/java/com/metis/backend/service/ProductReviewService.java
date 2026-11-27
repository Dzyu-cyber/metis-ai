package com.metis.backend.service;

import com.metis.backend.dto.ProductReviewRequest;
import com.metis.backend.dto.ProductReviewResponse;
import com.metis.backend.dto.ProductReviewSummaryResponse;

import com.metis.backend.entity.AppUser;
import com.metis.backend.entity.Product;
import com.metis.backend.entity.ProductReview;

import com.metis.backend.exception.ResourceNotFoundException;

import com.metis.backend.repository.ProductRepository;
import com.metis.backend.repository.ProductReviewRepository;
import com.metis.backend.repository.UserRepository;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class ProductReviewService {

    private final ProductReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;

    public ProductReviewService(
            ProductReviewRepository reviewRepository,
            ProductRepository productRepository,
            UserRepository userRepository) {

        this.reviewRepository = reviewRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
    }

    public List<ProductReviewResponse> getReviews(
            Long productId,
            Authentication authentication) {

        if (!productRepository.existsById(productId)) {
            throw new ResourceNotFoundException("Product not found");
        }

        AppUser currentUser = getOptionalAuthenticatedUser(authentication)
                .orElse(null);

        return reviewRepository
                .findAllByProduct_IdOrderByCreatedAtDesc(productId)
                .stream()
                .map(review -> toResponse(review, currentUser))
                .toList();
    }

    public ProductReviewSummaryResponse getReviewSummary(Long productId) {

        if (!productRepository.existsById(productId)) {
            throw new ResourceNotFoundException("Product not found");
        }

        Double averageRating =
                reviewRepository.findAverageRatingByProductId(productId);

        long totalReviews =
                reviewRepository.countByProduct_Id(productId);

        return new ProductReviewSummaryResponse(
                averageRating == null ? 0.0 : averageRating,
                totalReviews
        );
    }

    @Transactional
    public ProductReviewResponse createReview(
            Long productId,
            ProductReviewRequest request,
            Authentication authentication) {

        Product product = productRepository.findById(productId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Product not found"));

        AppUser user = getAuthenticatedUser(authentication);

        ProductReview review = new ProductReview(
                user.getFullName(),
                request.getRating(),
                request.getComment(),
                product
        );

        review.setUser(user);

        ProductReview savedReview = reviewRepository.save(review);

        return toResponse(savedReview, user);
    }

    @Transactional
    public ProductReviewResponse updateReview(
            Long reviewId,
            ProductReviewRequest request,
            Authentication authentication) {

        ProductReview review = reviewRepository.findById(reviewId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Review not found"));

        AppUser user = getAuthenticatedUser(authentication);

        verifyOwnership(review, user, authentication);

        review.setRating(request.getRating());
        review.setComment(request.getComment());

        ProductReview updatedReview = reviewRepository.save(review);

        return toResponse(updatedReview, user);
    }

    @Transactional
    public void deleteReview(
            Long reviewId,
            Authentication authentication) {

        ProductReview review = reviewRepository.findById(reviewId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Review not found"));

        AppUser user = getAuthenticatedUser(authentication);

        verifyOwnership(review, user, authentication);

        reviewRepository.delete(review);
    }

    private AppUser getAuthenticatedUser(Authentication authentication) {

        if (authentication == null || !authentication.isAuthenticated()) {
            throw new AccessDeniedException("Authentication is required");
        }

        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() ->
                        new ResourceNotFoundException("User not found"));
    }

    private Optional<AppUser> getOptionalAuthenticatedUser(
            Authentication authentication) {

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getAuthorities().contains(
                new SimpleGrantedAuthority("ROLE_ANONYMOUS"))) {
            return Optional.empty();
        }

        return userRepository.findByEmail(authentication.getName());
    }

    private void verifyOwnership(
            ProductReview review,
            AppUser user,
            Authentication authentication) {

        boolean isAdmin = authentication.getAuthorities()
                .stream()
                .anyMatch(authority ->
                        authority.getAuthority().equals("ROLE_ADMIN"));

        boolean isOwner = review.getUser() != null
                && review.getUser().getId().equals(user.getId());

        if (!isAdmin && !isOwner) {
            throw new AccessDeniedException(
                    "You can only modify your own reviews"
            );
        }
    }

    private ProductReviewResponse toResponse(
            ProductReview review,
            AppUser currentUser) {

        boolean isOwner = currentUser != null
                && review.getUser() != null
                && review.getUser().getId().equals(currentUser.getId());

        return new ProductReviewResponse(
                review.getId(),
                review.getReviewerName(),
                review.getRating(),
                review.getComment(),
                review.getCreatedAt(),
                review.getUpdatedAt(),
                isOwner
        );
    }
}