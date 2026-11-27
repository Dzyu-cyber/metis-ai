import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { CheckCircle2, Package, ShoppingBag } from "lucide-react";

import { getOrderByNumber } from "../api/orderApi";

import type { Order } from "../types/Order";

import "./OrderConfirmationPage.css";

function OrderConfirmationPage() {
    const { orderNumber } = useParams<{ orderNumber: string }>();
    const location = useLocation();

    const existingOrder = (location.state as { order?: Order } | null)?.order;

    const [order, setOrder] = useState<Order | null>(
        existingOrder?.orderNumber === orderNumber
            ? existingOrder ?? null
            : null
    );

    const [loading, setLoading] = useState(!existingOrder);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        const loadOrder = async () => {
            if (!orderNumber) {
                setError("Invalid order number.");
                setLoading(false);
                return;
            }

            if (existingOrder?.orderNumber === orderNumber) {
                setOrder(existingOrder);
                setLoading(false);
                return;
            }

            try {
                const data = await getOrderByNumber(orderNumber);

                if (active) {
                    setOrder(data);
                }
            } catch (err) {
                console.error("Failed to load order:", err);

                if (active) {
                    setError(
                        "We couldn't retrieve this order. Please try again."
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        loadOrder();

        return () => {
            active = false;
        };
    }, [orderNumber, existingOrder]);

    const formatPrice = (price: number) =>
        new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(price);

    const formatDate = (date: string) =>
        new Date(date).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short",
        });

    if (loading) {
        return (
            <main className="order-state container">
                <div className="loading-spinner" />
                <p>Retrieving your order...</p>
            </main>
        );
    }

    if (error || !order) {
        return (
            <main className="order-state container">
                <Package size={42} />
                <h1>Order unavailable</h1>
                <p>{error || "We couldn't find this order."}</p>

                <Link to="/products" className="primary-button">
                    Browse products
                </Link>
            </main>
        );
    }

    return (
        <main className="order-confirmation-page container">
            <section className="order-success-header">
                <div className="order-success-icon">
                    <CheckCircle2 size={42} />
                </div>

                <span className="eyebrow">ORDER CONFIRMED</span>
                <h1>Thank you for your order!</h1>
                <p>
                    Your order has been placed successfully. We've received
                    your details and will process it shortly.
                </p>
            </section>

            <section className="order-details-card">
                <div className="order-reference">
                    <div>
                        <span>Order number</span>
                        <strong>{order.orderNumber}</strong>
                    </div>

                    <div>
                        <span>Order date</span>
                        <strong>{formatDate(order.createdAt)}</strong>
                    </div>
                </div>

                <div className="order-status-row">
                    <div>
                        <span>Order status</span>
                        <strong>{order.status.replaceAll("_", " ")}</strong>
                    </div>

                    <div>
                        <span>Payment method</span>
                        <strong>
                            {order.paymentMethod.replaceAll("_", " ")}
                        </strong>
                    </div>

                    <div>
                        <span>Payment status</span>
                        <strong>
                            {order.paymentStatus.replaceAll("_", " ")}
                        </strong>
                    </div>
                </div>

                <div className="order-items-section">
                    <h2>
                        <ShoppingBag size={19} />
                        Order items
                    </h2>

                    {order.items.map((item) => (
                        <div className="confirmed-order-item" key={item.id}>
                            <div className="confirmed-order-icon">
                                <Package size={22} />
                            </div>

                            <div className="confirmed-order-info">
                                <strong>{item.productName}</strong>
                                <span>
                                    {formatPrice(item.unitPrice)} × {item.quantity}
                                </span>
                            </div>

                            <strong>{formatPrice(item.lineTotal)}</strong>
                        </div>
                    ))}
                </div>

                <div className="order-total-row">
                    <span>Total amount</span>
                    <strong>{formatPrice(order.totalAmount)}</strong>
                </div>

                <div className="shipping-address-section">
                    <h2>Delivery address</h2>

                    <strong>{order.shippingFullName}</strong>
                    <p>{order.shippingPhone}</p>
                    <p>{order.addressLine1}</p>

                    {order.addressLine2 && <p>{order.addressLine2}</p>}

                    <p>
                        {order.city}, {order.state} - {order.postalCode}
                    </p>
                    <p>{order.country}</p>
                </div>
            </section>

            <div className="order-next-actions">
                <Link to="/products" className="primary-button">
                    Continue shopping
                </Link>
            </div>
        </main>
    );
}

export default OrderConfirmationPage;