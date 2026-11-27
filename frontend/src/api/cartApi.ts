import api from "./axios";

import type {
    Cart,
    AddCartItemRequest,
    UpdateCartItemRequest,
} from "../types/Cart";

export const getCart = async (): Promise<Cart> => {
    const response = await api.get<Cart>("/cart");
    return response.data;
};

export const addCartItem = async (
    data: AddCartItemRequest
): Promise<Cart> => {
    const response = await api.post<Cart>("/cart/items", data);
    return response.data;
};

export const updateCartItem = async (
    itemId: number,
    data: UpdateCartItemRequest
): Promise<Cart> => {
    const response = await api.put<Cart>(
        `/cart/items/${itemId}`,
        data
    );

    return response.data;
};

export const removeCartItem = async (
    itemId: number
): Promise<Cart> => {
    const response = await api.delete<Cart>(`/cart/items/${itemId}`);
    return response.data;
};

export const clearCart = async (): Promise<void> => {
    await api.delete("/cart");
};