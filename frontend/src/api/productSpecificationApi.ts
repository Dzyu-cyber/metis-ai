import api from "./axios";
import type {
    ProductSpecification,
    ProductSpecificationRequest,
} from "../types/ProductSpecification";

export const getProductSpecifications = async (
    productId: number
): Promise<ProductSpecification[]> => {
    const response = await api.get<ProductSpecification[]>(
        `/products/${productId}/specifications`
    );

    return response.data;
};

export const createProductSpecification = async (
    productId: number,
    request: ProductSpecificationRequest
): Promise<ProductSpecification> => {
    const response = await api.post<ProductSpecification>(
        `/products/${productId}/specifications`,
        request
    );

    return response.data;
};

export const updateProductSpecification = async (
    productId: number,
    specificationId: number,
    request: ProductSpecificationRequest
): Promise<ProductSpecification> => {
    const response = await api.put<ProductSpecification>(
        `/products/${productId}/specifications/${specificationId}`,
        request
    );

    return response.data;
};

export const deleteProductSpecification = async (
    productId: number,
    specificationId: number
): Promise<void> => {
    await api.delete(
        `/products/${productId}/specifications/${specificationId}`
    );
};