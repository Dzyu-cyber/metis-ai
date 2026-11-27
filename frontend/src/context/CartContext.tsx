import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";

import type { ReactNode } from "react";

import { useAuth } from "./AuthContext";
import { getCart, addCartItem } from "../api/cartApi";

import type { Cart } from "../types/Cart";

interface CartContextType {
    totalItems: number;
    refreshCart: () => Promise<Cart | null>;
    addItem: (productId: number, quantity?: number) => Promise<Cart>;
    syncCart: (cart: Cart) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

interface CartProviderProps {
    children: ReactNode;
}

export function CartProvider({ children }: CartProviderProps) {
    const { isAuthenticated, isLoading } = useAuth();
    const [totalItems, setTotalItems] = useState(0);

    const refreshCart = useCallback(async (): Promise<Cart | null> => {
        if (!isAuthenticated) {
            setTotalItems(0);
            return null;
        }

        const cart = await getCart();
        setTotalItems(cart.totalItems);

        return cart;
    }, [isAuthenticated]);

    const addItem = useCallback(
        async (productId: number, quantity = 1): Promise<Cart> => {
            const cart = await addCartItem({ productId, quantity });
            setTotalItems(cart.totalItems);
            return cart;
        },
        []
    );

    const syncCart = useCallback((cart: Cart) => {
        setTotalItems(cart.totalItems);
    }, []);

    useEffect(() => {
        if (isLoading) return;

        if (!isAuthenticated) {
            setTotalItems(0);
            return;
        }

        refreshCart().catch((error) => {
            console.error("Failed to synchronize cart:", error);
            setTotalItems(0);
        });
    }, [isAuthenticated, isLoading, refreshCart]);

    const value = useMemo(
        () => ({
            totalItems,
            refreshCart,
            addItem,
            syncCart,
        }),
        [totalItems, refreshCart, addItem, syncCart]
    );

    return (
        <CartContext.Provider value={value}>
            {children}
        </CartContext.Provider>
    );
}

export function useCart(): CartContextType {
    const context = useContext(CartContext);

    if (!context) {
        throw new Error("useCart must be used inside a CartProvider");
    }

    return context;
}