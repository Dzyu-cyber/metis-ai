import type { Product } from "./Product";

export interface WishlistItem {
    id: number;
    addedAt: string;
    product: Product;
}
