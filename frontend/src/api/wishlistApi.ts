import api from "./axios";
import type { WishlistItem } from "../types/WishlistItem";

export const getWishlist = async (): Promise<WishlistItem[]> => {
    const response = await api.get<WishlistItem[]>("/wishlist");
    return response.data;
};

export const addToWishlist = async (
    productId: number
): Promise<WishlistItem> => {
    const response = await api.post<WishlistItem>(
        `/wishlist/${productId}`
    );
    return response.data;
};

export const removeFromWishlist = async (
    productId: number
): Promise<void> => {
    await api.delete(`/wishlist/${productId}`);
};
