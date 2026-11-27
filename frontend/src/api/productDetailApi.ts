import api from "./axios";

import type { ProductSpecification } from "../types/ProductSpecification";
import type { ProductReview } from "../types/ProductReview";
import type { ProductReviewSummary } from "../types/ProductReviewSummary";

export interface ProductReviewRequest {
    rating: number;
    comment: string;
}

export const getProductSpecifications = async (
    productId: number
): Promise<ProductSpecification[]> => {
    const response = await api.get<ProductSpecification[]>(
        `/products/${productId}/specifications`
    );

    return response.data;
};

export const getProductReviews = async (
    productId: number
): Promise<ProductReview[]> => {
    const response = await api.get<ProductReview[]>(
        `/products/${productId}/reviews`
    );

    return response.data;
};

export const getProductReviewSummary = async (
    productId: number
): Promise<ProductReviewSummary> => {
    const response = await api.get<ProductReviewSummary>(
        `/products/${productId}/reviews/summary`
    );

    return response.data;
};

export const createProductReview = async (
    productId: number,
    data: ProductReviewRequest
): Promise<ProductReview> => {
    const response = await api.post<ProductReview>(
        `/products/${productId}/reviews`,
        data
    );

    return response.data;
};

export const updateProductReview = async (
    reviewId: number,
    data: ProductReviewRequest
): Promise<ProductReview> => {
    const response = await api.put<ProductReview>(
        `/reviews/${reviewId}`,
        data
    );

    return response.data;
};

export const deleteProductReview = async (
    reviewId: number
): Promise<void> => {
    await api.delete(`/reviews/${reviewId}`);
};
