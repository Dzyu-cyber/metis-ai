package com.metis.backend.controller;

import com.metis.backend.dto.WishlistItemResponse;
import com.metis.backend.service.WishlistService;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import org.springframework.security.core.Authentication;

import java.util.List;

@RestController
@RequestMapping("/api/wishlist")
@PreAuthorize("isAuthenticated()")
public class WishlistController {

    private final WishlistService wishlistService;

    public WishlistController(WishlistService wishlistService) {
        this.wishlistService = wishlistService;
    }

    @GetMapping
    public List<WishlistItemResponse> getWishlist(
            Authentication authentication
    ) {
        return wishlistService.getWishlist(authentication);
    }

    @PostMapping("/{productId}")
    public WishlistItemResponse addToWishlist(
            @PathVariable Long productId,
            Authentication authentication
    ) {
        return wishlistService.addToWishlist(
                productId,
                authentication
        );
    }

    @DeleteMapping("/{productId}")
    public ResponseEntity<Void> removeFromWishlist(
            @PathVariable Long productId,
            Authentication authentication
    ) {
        wishlistService.removeFromWishlist(
                productId,
                authentication
        );

        return ResponseEntity.noContent().build();
    }
}
