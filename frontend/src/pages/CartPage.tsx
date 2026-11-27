import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import axios from "axios";

import {
    getCart,
    updateCartItem,
    removeCartItem,
    clearCart,
} from "../api/cartApi";

import { useCart } from "../context/CartContext";

import type { Cart } from "../types/Cart";

import "./CartPage.css";

function CartPage() {
    const { syncCart } = useCart();

    const [cart, setCart] = useState<Cart | null>(null);
    const [loading, setLoading] = useState(true);
    const [updatingItem, setUpdatingItem] = useState<number | null>(null);
    const [clearing, setClearing] = useState(false);
    const [error, setError] = useState("");

    const loadCart = useCallback(async () => {
        try {
            setError("");

            const data = await getCart();

            setCart(data);
            syncCart(data);
        } catch (err) {
            console.error("Failed to load cart:", err);
            setError("Unable to load your cart. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [syncCart]);

    useEffect(() => {
        loadCart();
    }, [loadCart]);

    const formatPrice = (price: number) =>
        new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(price);

    const handleQuantityChange = async (
        itemId: number,
        currentQuantity: number,
        change: number
    ) => {
        const newQuantity = currentQuantity + change;

        if (newQuantity < 1) return;

        try {
            setUpdatingItem(itemId);
            setError("");

            const updatedCart = await updateCartItem(itemId, {
                quantity: newQuantity,
            });

            setCart(updatedCart);
            syncCart(updatedCart);
        } catch (err) {
            console.error("Failed to update cart item:", err);

            if (axios.isAxiosError(err) && err.response?.status === 400) {
                setError(
                    err.response.data?.message ||
                    "The requested quantity is unavailable."
                );
            } else {
                setError("Unable to update the item. Please try again.");
            }
        } finally {
            setUpdatingItem(null);
        }
    };

    const handleRemoveItem = async (itemId: number) => {
        try {
            setUpdatingItem(itemId);
            setError("");

            const updatedCart = await removeCartItem(itemId);

            setCart(updatedCart);
            syncCart(updatedCart);
        } catch (err) {
            console.error("Failed to remove cart item:", err);
            setError("Unable to remove this item. Please try again.");
        } finally {
            setUpdatingItem(null);
        }
    };

    const handleClearCart = async () => {
        if (!window.confirm("Are you sure you want to clear your cart?")) {
            return;
        }

        try {
            setClearing(true);
            setError("");

            await clearCart();

            const emptyCart = await getCart();

            setCart(emptyCart);
            syncCart(emptyCart);
        } catch (err) {
            console.error("Failed to clear cart:", err);
            setError("Unable to clear your cart. Please try again.");
        } finally {
            setClearing(false);
        }
    };

    if (loading) {
        return (
            <main className="cart-state container">
                <div className="loading-spinner" />
                <p>Loading your cart...</p>
            </main>
        );
    }

    if (error && !cart) {
        return (
            <main className="cart-state container">
                <ShoppingBag size={42} />
                <h2>Couldn't load your cart</h2>
                <p>{error}</p>

                <button
                    className="primary-button"
                    onClick={() => {
                        setLoading(true);
                        loadCart();
                    }}
                >
                    Try again
                </button>
            </main>
        );
    }

    if (!cart || cart.items.length === 0) {
        return (
            <main className="cart-empty container">
                <div className="cart-empty-icon">
                    <ShoppingBag size={42} />
                </div>

                <h1>Your cart is empty</h1>
                <p>
                    You haven't added anything to your cart yet.
                    Explore our products and find something you like.
                </p>

                <Link to="/products" className="primary-button">
                    Explore products
                </Link>
            </main>
        );
    }

    return (
        <main className="cart-page container">
            <div className="cart-heading">
                <div>
                    <span className="eyebrow">YOUR SELECTION</span>
                    <h1>Shopping cart</h1>
                    <p>
                        {cart.totalItems}{" "}
                        {cart.totalItems === 1 ? "item" : "items"} in your cart
                    </p>
                </div>

                <button
                    className="clear-cart-button"
                    onClick={handleClearCart}
                    disabled={clearing || updatingItem !== null}
                >
                    <Trash2 size={16} />
                    {clearing ? "Clearing..." : "Clear cart"}
                </button>
            </div>

            {error && (
                <div className="cart-error" role="alert">
                    {error}
                </div>
            )}

            <div className="cart-layout">
                <section className="cart-items">
                    {cart.items.map((item) => (
                        <article className="cart-item" key={item.id}>
                            <div className="cart-item-image">
                                <ShoppingBag size={32} />
                            </div>

                            <div className="cart-item-info">
                                <h2>{item.productName}</h2>

                                <span className="cart-item-price">
                                    {formatPrice(item.unitPrice)} each
                                </span>

                                <div className="cart-item-actions">
                                    <div className="quantity-control">
                                        <button
                                            aria-label="Decrease quantity"
                                            disabled={
                                                item.quantity <= 1 ||
                                                updatingItem !== null ||
                                                clearing
                                            }
                                            onClick={() =>
                                                handleQuantityChange(
                                                    item.id,
                                                    item.quantity,
                                                    -1
                                                )
                                            }
                                        >
                                            <Minus size={14} />
                                        </button>

                                        <span>{item.quantity}</span>

                                        <button
                                            aria-label="Increase quantity"
                                            disabled={
                                                updatingItem !== null ||
                                                clearing
                                            }
                                            onClick={() =>
                                                handleQuantityChange(
                                                    item.id,
                                                    item.quantity,
                                                    1
                                                )
                                            }
                                        >
                                            <Plus size={14} />
                                        </button>
                                    </div>

                                    <button
                                        className="remove-item-button"
                                        disabled={
                                            updatingItem !== null || clearing
                                        }
                                        onClick={() =>
                                            handleRemoveItem(item.id)
                                        }
                                    >
                                        <Trash2 size={15} />
                                        Remove
                                    </button>
                                </div>
                            </div>

                            <strong className="cart-item-total">
                                {formatPrice(item.lineTotal)}
                            </strong>
                        </article>
                    ))}

                    <Link
                        to="/products"
                        className="continue-shopping-link"
                    >
                        Continue shopping
                    </Link>
                </section>

                <aside className="cart-summary">
                    <h2>Order summary</h2>

                    <div className="summary-row">
                        <span>Items ({cart.totalItems})</span>
                        <span>{formatPrice(cart.subtotal)}</span>
                    </div>

                    <div className="summary-row">
                        <span>Shipping</span>
                        <span>Calculated at checkout</span>
                    </div>

                    <div className="summary-divider" />

                    <div className="summary-total">
                        <span>Subtotal</span>
                        <strong>{formatPrice(cart.subtotal)}</strong>
                    </div>

                    <p className="summary-note">
                        Final order total will be confirmed during checkout.
                    </p>

                    <Link
                        to="/checkout"
                        className="primary-button checkout-button"
                    >
                        Proceed to checkout
                    </Link>
                </aside>
            </div>
        </main>
    );
}

export default CartPage;