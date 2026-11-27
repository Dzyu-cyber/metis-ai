import api from "./axios";
import type { ProductImage } from "../types/ProductImage";

export const getProductImages = async (
    productId: number
): Promise<ProductImage[]> => {
    const response = await api.get<ProductImage[]>(
        `/products/${productId}/images`
    );

    return response.data;
};

export const uploadProductImage = async (
    productId: number,
    file: File
): Promise<ProductImage> => {
    const formData = new FormData();
    formData.append("file", file);

    const response = await api.post<ProductImage>(
        `/products/${productId}/images`,
        formData,
        {
            headers: {
                "Content-Type": undefined,
            },
        }
    );

    return response.data;
};

export const setPrimaryProductImage = async (
    productId: number,
    imageId: number
): Promise<ProductImage> => {
    const response = await api.patch<ProductImage>(
        `/products/${productId}/images/${imageId}/primary`
    );

    return response.data;
};

export const deleteProductImage = async (
    productId: number,
    imageId: number
): Promise<void> => {
    await api.delete(
        `/products/${productId}/images/${imageId}`
    );
};