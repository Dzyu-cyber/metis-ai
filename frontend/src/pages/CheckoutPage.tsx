import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    LockKeyhole,
    ShoppingBag,
    MapPin,
    Plus,
} from "lucide-react";
import axios from "axios";

import { getCart } from "../api/cartApi";
import { checkout, checkoutOnline } from "../api/orderApi";
import { getAddresses } from "../api/addressApi";

import { useCart } from "../context/CartContext";

import type { Cart } from "../types/Cart";
import type { CheckoutRequest } from "../types/Order";
import type { Address } from "../types/Address";

import "./CheckoutPage.css";

const initialForm: CheckoutRequest = {
    shippingFullName: "",
    shippingPhone: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    postalCode: "",
    country: "India",
};

type PaymentMethod = "COD" | "ONLINE";

function addressToCheckoutForm(address: Address): CheckoutRequest {
    return {
        shippingFullName: address.fullName,
        shippingPhone: address.phoneNumber,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2 || "",
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: address.country,
    };
}

function CheckoutPage() {
    const navigate = useNavigate();
    const { refreshCart } = useCart();

    const [cart, setCart] = useState<Cart | null>(null);
    const [form, setForm] = useState<CheckoutRequest>(initialForm);
    const [addresses, setAddresses] = useState<Address[]>([]);
    const [selectedAddressId, setSelectedAddressId] = useState("manual");
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [addressError, setAddressError] = useState("");

    useEffect(() => {
        let active = true;

        const loadCheckoutData = async () => {
            try {
                const [cartResult, addressResult] = await Promise.allSettled([
                    getCart(),
                    getAddresses(),
                ]);

                if (!active) return;

                if (cartResult.status === "rejected") {
                    throw cartResult.reason;
                }

                setCart(cartResult.value);

                if (addressResult.status === "fulfilled") {
                    const savedAddresses = addressResult.value;
                    setAddresses(savedAddresses);

                    const defaultAddress = savedAddresses.find(
                        (address) => address.defaultAddress
                    );

                    if (defaultAddress) {
                        setSelectedAddressId(String(defaultAddress.id));
                        setForm(addressToCheckoutForm(defaultAddress));
                    }
                } else {
                    console.error(
                        "Failed to load saved addresses:",
                        addressResult.reason
                    );

                    setAddressError(
                        "Saved addresses could not be loaded. You can still enter your delivery details manually."
                    );
                }
            } catch (err) {
                console.error("Failed to load checkout data:", err);

                if (active) {
                    setError("Unable to load your cart. Please try again.");
                }
            } finally {
                if (active) setLoading(false);
            }
        };

        loadCheckoutData();

        return () => {
            active = false;
        };
    }, []);

    const formatPrice = (price: number) =>
        new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(price);

    const handleAddressSelection = (value: string) => {
        setSelectedAddressId(value);
        setError("");

        if (value === "manual") {
            setForm(initialForm);
            return;
        }

        const selectedAddress = addresses.find(
            (address) => String(address.id) === value
        );

        if (selectedAddress) {
            setForm(addressToCheckoutForm(selectedAddress));
        }
    };

    const handleChange = (
        event: React.ChangeEvent<HTMLInputElement>
    ) => {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        if (!cart || cart.items.length === 0) {
            setError("Your cart is empty.");
            return;
        }

        setError("");
        setSubmitting(true);

        const checkoutData: CheckoutRequest = {
            ...form,
            shippingFullName: form.shippingFullName.trim(),
            shippingPhone: form.shippingPhone.trim(),
            addressLine1: form.addressLine1.trim(),
            addressLine2: form.addressLine2?.trim() || "",
            city: form.city.trim(),
            state: form.state.trim(),
            postalCode: form.postalCode.trim(),
            country: form.country.trim(),
        };

        try {
            if (paymentMethod === "COD") {
                const order = await checkout(checkoutData);
                await refreshCart();

                navigate(`/orders/${encodeURIComponent(order.orderNumber)}`, {
                    replace: true,
                    state: { order },
                });
            } else {
                const idempotencyKey = crypto.randomUUID();

                const session = await checkoutOnline(
                    checkoutData,
                    idempotencyKey
                );

                await refreshCart();

                const simulatorPath = session.checkoutUrl.startsWith("/")
                    ? session.checkoutUrl
                    : new URL(session.checkoutUrl).pathname;

                navigate(
                    `${simulatorPath}?orderNumber=${encodeURIComponent(
                        session.orderNumber
                    )}`
                );
            }
        } catch (err) {
            console.error("Checkout failed:", err);

            if (axios.isAxiosError(err)) {
                if (err.response?.status === 400) {
                    setError(
                        err.response.data?.message ||
                            "Checkout could not be completed. Please check your details and product availability."
                    );
                } else if (err.response?.status === 401) {
                    setError(
                        "Your session has expired. Please sign in again."
                    );
                } else {
                    setError(
                        err.response?.data?.message ||
                            "Unable to place your order. Please try again."
                    );
                }
            } else {
                setError("Something went wrong. Please try again.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <main className="checkout-state container">
                <div className="loading-spinner" />
                <p>Preparing checkout...</p>
            </main>
        );
    }

    if (!cart || cart.items.length === 0) {
        return (
            <main className="checkout-state container">
                <ShoppingBag size={42} />
                <h1>Your cart is empty</h1>
                <p>Add some products before proceeding to checkout.</p>
                <Link to="/products" className="primary-button">
                    Browse products
                </Link>
            </main>
        );
    }

    return (
        <main className="checkout-page container">
            <Link to="/cart" className="checkout-back-link">
                <ArrowLeft size={17} />
                Back to cart
            </Link>

            <div className="checkout-heading">
                <span className="eyebrow">ALMOST THERE</span>
                <h1>Checkout</h1>
                <p>Confirm your delivery details to place your order.</p>
            </div>

            <form onSubmit={handleSubmit} className="checkout-layout">
                <section className="checkout-form-section">
                    <div className="checkout-section-heading">
                        <h2>Shipping information</h2>
                        <p>Where should we deliver your order?</p>
                    </div>

                    {addresses.length > 0 && (
                        <div className="checkout-saved-addresses">
                            <div className="checkout-address-heading">
                                <MapPin size={18} />
                                <div>
                                    <strong>Choose a saved address</strong>
                                    <span>
                                        Select an address from your account.
                                    </span>
                                </div>
                            </div>

                            <select
                                value={selectedAddressId}
                                onChange={(event) =>
                                    handleAddressSelection(event.target.value)
                                }
                            >
                                {addresses.map((address) => (
                                    <option
                                        key={address.id}
                                        value={String(address.id)}
                                    >
                                        {address.fullName} — {address.city}
                                        {address.defaultAddress
                                            ? " (Default)"
                                            : ""}
                                    </option>
                                ))}

                                <option value="manual">
                                    Enter a different address
                                </option>
                            </select>

                            <Link
                                to="/account"
                                className="checkout-manage-addresses"
                            >
                                <Plus size={15} />
                                Manage saved addresses
                            </Link>
                        </div>
                    )}

                    {addressError && (
                        <div className="checkout-address-notice">
                            {addressError}
                        </div>
                    )}

                    <div className="checkout-fields">
                        <div className="checkout-field full-width">
                            <label htmlFor="shippingFullName">Full name *</label>
                            <input
                                id="shippingFullName"
                                name="shippingFullName"
                                value={form.shippingFullName}
                                onChange={handleChange}
                                maxLength={100}
                                autoComplete="name"
                                required
                            />
                        </div>

                        <div className="checkout-field full-width">
                            <label htmlFor="shippingPhone">Phone number *</label>
                            <input
                                id="shippingPhone"
                                name="shippingPhone"
                                type="tel"
                                value={form.shippingPhone}
                                onChange={handleChange}
                                maxLength={20}
                                autoComplete="tel"
                                required
                            />
                        </div>

                        <div className="checkout-field full-width">
                            <label htmlFor="addressLine1">Address line 1 *</label>
                            <input
                                id="addressLine1"
                                name="addressLine1"
                                value={form.addressLine1}
                                onChange={handleChange}
                                maxLength={255}
                                autoComplete="address-line1"
                                required
                            />
                        </div>

                        <div className="checkout-field full-width">
                            <label htmlFor="addressLine2">Address line 2</label>
                            <input
                                id="addressLine2"
                                name="addressLine2"
                                value={form.addressLine2}
                                onChange={handleChange}
                                maxLength={255}
                                autoComplete="address-line2"
                            />
                        </div>

                        <div className="checkout-field">
                            <label htmlFor="city">City *</label>
                            <input
                                id="city"
                                name="city"
                                value={form.city}
                                onChange={handleChange}
                                maxLength={100}
                                autoComplete="address-level2"
                                required
                            />
                        </div>

                        <div className="checkout-field">
                            <label htmlFor="state">State *</label>
                            <input
                                id="state"
                                name="state"
                                value={form.state}
                                onChange={handleChange}
                                maxLength={100}
                                autoComplete="address-level1"
                                required
                            />
                        </div>

                        <div className="checkout-field">
                            <label htmlFor="postalCode">Postal code *</label>
                            <input
                                id="postalCode"
                                name="postalCode"
                                value={form.postalCode}
                                onChange={handleChange}
                                maxLength={20}
                                autoComplete="postal-code"
                                required
                            />
                        </div>

                        <div className="checkout-field">
                            <label htmlFor="country">Country *</label>
                            <input
                                id="country"
                                name="country"
                                value={form.country}
                                onChange={handleChange}
                                maxLength={100}
                                autoComplete="country-name"
                                required
                            />
                        </div>
                    </div>

                    <div className="payment-method-section">
                        <h2>Payment method</h2>

                        <label className={`payment-option ${paymentMethod === "COD" ? "payment-option-selected" : ""}`}>
                            <input
                                type="radio"
                                name="paymentMethod"
                                value="COD"
                                checked={paymentMethod === "COD"}
                                onChange={() => setPaymentMethod("COD")}
                            />
                            <div>
                                <strong>Cash on Delivery</strong>
                                <p>Pay when your order arrives.</p>
                            </div>
                            <span className="cod-label">COD</span>
                        </label>

                        <label className={`payment-option ${paymentMethod === "ONLINE" ? "payment-option-selected" : ""}`}>
                            <input
                                type="radio"
                                name="paymentMethod"
                                value="ONLINE"
                                checked={paymentMethod === "ONLINE"}
                                onChange={() => setPaymentMethod("ONLINE")}
                            />
                            <div>
                                <strong>Online Payment</strong>
                                <p>
                                    Continue to the Metis local payment simulator.
                                </p>
                            </div>
                            <span className="cod-label">ONLINE</span>
                        </label>
                    </div>

                    {error && (
                        <div className="checkout-error" role="alert">
                            {error}
                        </div>
                    )}
                </section>

                <aside className="checkout-summary">
                    <h2>Order summary</h2>

                    <div className="checkout-summary-items">
                        {cart.items.map((item) => (
                            <div className="checkout-summary-item" key={item.id}>
                                <div>
                                    <strong>{item.productName}</strong>
                                    <span>Qty: {item.quantity}</span>
                                </div>
                                <strong>{formatPrice(item.lineTotal)}</strong>
                            </div>
                        ))}
                    </div>

                    <div className="checkout-summary-divider" />

                    <div className="checkout-total-row">
                        <span>Subtotal</span>
                        <strong>{formatPrice(cart.subtotal)}</strong>
                    </div>

                    <div className="checkout-total-row">
                        <span>Payment</span>
                        <span>
                            {paymentMethod === "COD"
                                ? "Cash on Delivery"
                                : "Online Payment"}
                        </span>
                    </div>

                    <p className="checkout-total-note">
                        Final amount is calculated and confirmed by the server
                        when you place your order.
                    </p>

                    <button
                        type="submit"
                        className="primary-button place-order-button"
                        disabled={submitting}
                    >
                        {submitting
                            ? "Processing..."
                            : paymentMethod === "COD"
                              ? "Place order"
                              : "Continue to payment"}
                    </button>

                    <div className="checkout-secure-note">
                        <LockKeyhole size={15} />
                        Your order is processed securely.
                    </div>
                </aside>
            </form>
        </main>
    );
}

export default CheckoutPage;
