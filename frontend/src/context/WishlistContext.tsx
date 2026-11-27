import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";

import { useAuth } from "./AuthContext";
import {
    getWishlist,
    addToWishlist as addWishlistItem,
    removeFromWishlist as removeWishlistItem,
} from "../api/wishlistApi";

import type { WishlistItem } from "../types/WishlistItem";

interface WishlistContextType {
    items: WishlistItem[];
    totalItems: number;
    loading: boolean;
    isInWishlist: (productId: number) => boolean;
    addToWishlist: (productId: number) => Promise<void>;
    removeFromWishlist: (productId: number) => Promise<void>;
    refreshWishlist: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextType | undefined>(
    undefined
);

interface WishlistProviderProps {
    children: ReactNode;
}

export function WishlistProvider({ children }: WishlistProviderProps) {
    const { isAuthenticated } = useAuth();

    const [items, setItems] = useState<WishlistItem[]>([]);
    const [loading, setLoading] = useState(false);

    const refreshWishlist = useCallback(async () => {
        if (!isAuthenticated) {
            setItems([]);
            return;
        }

        setLoading(true);

        try {
            const data = await getWishlist();
            setItems(data);
        } finally {
            setLoading(false);
        }
    }, [isAuthenticated]);

    useEffect(() => {
        if (!isAuthenticated) {
            setItems([]);
            setLoading(false);
            return;
        }

        void refreshWishlist().catch((error) => {
            console.error("Failed to load wishlist:", error);
        });
    }, [isAuthenticated, refreshWishlist]);

    const isInWishlist = useCallback(
        (productId: number) =>
            items.some((item) => item.product.id === productId),
        [items]
    );

    const addToWishlist = useCallback(
        async (productId: number) => {
            const savedItem = await addWishlistItem(productId);

            setItems((previous) => {
                const alreadyExists = previous.some(
                    (item) => item.product.id === productId
                );

                if (alreadyExists) {
                    return previous;
                }

                return [savedItem, ...previous];
            });
        },
        []
    );

    const removeFromWishlist = useCallback(
        async (productId: number) => {
            await removeWishlistItem(productId);

            setItems((previous) =>
                previous.filter(
                    (item) => item.product.id !== productId
                )
            );
        },
        []
    );

    const value = useMemo(
        () => ({
            items,
            totalItems: items.length,
            loading,
            isInWishlist,
            addToWishlist,
            removeFromWishlist,
            refreshWishlist,
        }),
        [
            items,
            loading,
            isInWishlist,
            addToWishlist,
            removeFromWishlist,
            refreshWishlist,
        ]
    );

    return (
        <WishlistContext.Provider value={value}>
            {children}
        </WishlistContext.Provider>
    );
}

export function useWishlist() {
    const context = useContext(WishlistContext);

    if (!context) {
        throw new Error(
            "useWishlist must be used within a WishlistProvider"
        );
    }

    return context;
}
