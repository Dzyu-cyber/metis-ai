
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Package, ShoppingBag } from "lucide-react";

import { getOrders } from "../api/orderApi";
import type { Order } from "../types/Order";

import "./OrderHistoryPage.css";

function formatPrice(price: number): string {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(price);
}

function formatDate(date: string): string {
    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function OrderHistoryPage() {
    const [orders, setOrders] = useState<Order[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchOrders = async () => {
            try {
                setIsLoading(true);
                setError("");

                const data = await getOrders();
                setOrders(data);
            } catch {
                setError("We couldn't load your orders. Please try again.");
            } finally {
                setIsLoading(false);
            }
        };

        void fetchOrders();
    }, []);

    if (isLoading) {
        return (
            <main className="order-history-page container">
                <p className="order-history-message">Loading your orders...</p>
            </main>
        );
    }

    if (error) {
        return (
            <main className="order-history-page container">
                <h1>Your Orders</h1>
                <p className="order-history-error">{error}</p>
            </main>
        );
    }

    return (
        <main className="order-history-page container">
            <div className="order-history-header">
                <div>
                    <span className="eyebrow">YOUR ACCOUNT</span>
                    <h1>Your Orders</h1>
                    <p>View your purchases and track their progress.</p>
                </div>

                <Link to="/products" className="order-history-shop-link">
                    Continue shopping <ArrowRight size={16} />
                </Link>
            </div>

            {orders.length === 0 ? (
                <section className="order-history-empty">
                    <div className="order-history-empty-icon">
                        <ShoppingBag size={30} />
                    </div>

                    <h2>No orders yet</h2>
                    <p>
                        Your purchases will appear here once you place your
                        first order.
                    </p>

                    <Link to="/products" className="primary-button">
                        Explore products
                    </Link>
                </section>
            ) : (
                <section className="order-history-list">
                    <div className="order-history-count">
                        {orders.length} {orders.length === 1 ? "order" : "orders"}
                    </div>

                    {orders.map((order) => (
                        <article className="order-history-card" key={order.id}>
                            <div className="order-history-card-top">
                                <div className="order-history-order-icon">
                                    <Package size={20} />
                                </div>

                                <div className="order-history-order-info">
                                    <span>Order number</span>
                                    <strong>{order.orderNumber}</strong>
                                </div>

                                <span
                                    className={`order-status status-${order.status.toLowerCase()}`}
                                >
                                    {order.status.replaceAll("_", " ")}
                                </span>
                            </div>

                            <div className="order-history-card-details">
                                <div>
                                    <span>Order date</span>
                                    <strong>{formatDate(order.createdAt)}</strong>
                                </div>

                                <div>
                                    <span>Items</span>
                                    <strong>
                                        {order.items.reduce(
                                            (total, item) => total + item.quantity,
                                            0
                                        )}
                                    </strong>
                                </div>

                                <div>
                                    <span>Total amount</span>
                                    <strong>{formatPrice(order.totalAmount)}</strong>
                                </div>

                                <div>
                                    <span>Payment</span>
                                    <strong>
                                        {order.paymentMethod.replaceAll("_", " ")}
                                    </strong>
                                </div>
                            </div>

                            <div className="order-history-card-bottom">
                                <span>
                                    Payment: {order.paymentStatus.replaceAll("_", " ")}
                                </span>

                                <Link
                                    to={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                                >
                                    View order details <ArrowRight size={16} />
                                </Link>
                            </div>
                        </article>
                    ))}
                </section>
            )}
        </main>
    );
}

export default OrderHistoryPage;
