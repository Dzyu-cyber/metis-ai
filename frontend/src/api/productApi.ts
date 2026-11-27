
import api from "./axios";

import type { Product } from "../types/Product";
import type { ProductRequest } from "../types/ProductRequest";
import type { ProductPageResponse } from "../types/ProductPageResponse";

// Get all products
export const getProducts = async (): Promise<Product[]> => {
    const response = await api.get<Product[]>("/products");
    return response.data;
};

// Search products with filters and pagination
export interface ProductSearchParams {
    keyword?: string;
    categoryId?: number;
    minPrice?: number;
    maxPrice?: number;
    sortBy?: "id" | "name" | "price";
    direction?: "asc" | "desc";
    page?: number;
    size?: number;
}

export const searchProducts = async (
    params: ProductSearchParams
): Promise<ProductPageResponse> => {
    const response = await api.get<ProductPageResponse>(
        "/products/search",
        { params }
    );

    return response.data;
};

// Get one product by ID
export const getProductById = async (
    id: number
): Promise<Product> => {
    const response = await api.get<Product>(`/products/${id}`);
    return response.data;
};

// Create a product (ADMIN)
export const createProduct = async (
    data: ProductRequest
): Promise<Product> => {
    const response = await api.post<Product>("/products", data);
    return response.data;
};

// Update a product (ADMIN)
export const updateProduct = async (
    id: number,
    data: ProductRequest
): Promise<Product> => {
    const response = await api.put<Product>(`/products/${id}`, data);
    return response.data;
};

// Delete a product (ADMIN)
export const deleteProduct = async (
    id: number
): Promise<void> => {
    await api.delete(`/products/${id}`);
};
