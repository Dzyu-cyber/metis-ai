
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Package, MapPin, CreditCard } from "lucide-react";

import { getOrderByNumber } from "../api/orderApi";
import type { Order } from "../types/Order";

import "./OrderDetailsPage.css";

const orderStages = [
    "PLACED",
    "CONFIRMED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
];

function formatPrice(price: number): string {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(price);
}

function formatDate(date: string): string {
    return new Date(date).toLocaleString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}

function OrderDetailsPage() {
    const { orderNumber } = useParams<{ orderNumber: string }>();

    const [order, setOrder] = useState<Order | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchOrder = async () => {
            if (!orderNumber) {
                setError("Invalid order number.");
                setIsLoading(false);
                return;
            }

            try {
                setIsLoading(true);
                setError("");

                const data = await getOrderByNumber(orderNumber);
                setOrder(data);
            } catch {
                setError("We couldn't find this order. Please try again.");
            } finally {
                setIsLoading(false);
            }
        };

        void fetchOrder();
    }, [orderNumber]);

    if (isLoading) {
        return (
            <main className="order-details-page container">
                <p>Loading order details...</p>
            </main>
        );
    }

    if (error || !order) {
        return (
            <main className="order-details-page container">
                <h1>Order unavailable</h1>
                <p className="order-details-error">
                    {error || "This order could not be found."}
                </p>
                <Link to="/account/orders" className="order-details-back">
                    <ArrowLeft size={16} /> Back to orders
                </Link>
            </main>
        );
    }

    const isCancelled = order.status === "CANCELLED";
    const currentStage = orderStages.indexOf(order.status);

    return (
        <main className="order-details-page container">
            <Link to="/account/orders" className="order-details-back">
                <ArrowLeft size={16} /> Back to orders
            </Link>

            <header className="order-details-header">
                <div>
                    <span className="eyebrow">ORDER DETAILS</span>
                    <h1>Order {order.orderNumber}</h1>
                    <p>Placed on {formatDate(order.createdAt)}</p>
                </div>

                <span
                    className={`order-status status-${order.status.toLowerCase()}`}
                >
                    {order.status.replaceAll("_", " ")}
                </span>
            </header>

            <div className="order-details-layout">
                <section className="order-details-main">
                    <article className="order-details-panel">
                        <div className="order-details-panel-heading">
                            <Package size={19} />
                            <h2>Order progress</h2>
                        </div>

                        {isCancelled ? (
                            <p className="order-details-cancelled">
                                This order has been cancelled.
                            </p>
                        ) : (
                            <div className="order-timeline">
                                {orderStages.map((stage, index) => {
                                    const completed = currentStage >= index;
                                    const current = currentStage === index;

                                    return (
                                        <div
                                            className={`order-timeline-step ${
                                                completed ? "completed" : ""
                                            } ${current ? "current" : ""}`}
                                            key={stage}
                                        >
                                            <span className="order-timeline-dot" />
                                            <span>
                                                {stage.replaceAll("_", " ")}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </article>

                    <article className="order-details-panel">
                        <div className="order-details-panel-heading">
                            <Package size={19} />
                            <h2>Items ordered</h2>
                        </div>

                        <div className="order-items-list">
                            {order.items.map((item) => (
                                <div className="order-item" key={item.id}>
                                    <div className="order-item-icon">
                                        <Package size={22} />
                                    </div>

                                    <div className="order-item-info">
                                        <strong>{item.productName}</strong>
                                        <span>
                                            Quantity: {item.quantity} ×{" "}
                                            {formatPrice(item.unitPrice)}
                                        </span>
                                    </div>

                                    <strong className="order-item-total">
                                        {formatPrice(item.lineTotal)}
                                    </strong>
                                </div>
                            ))}
                        </div>
                    </article>

                    <article className="order-details-panel">
                        <div className="order-details-panel-heading">
                            <MapPin size={19} />
                            <h2>Shipping address</h2>
                        </div>

                        <div className="order-shipping-address">
                            <strong>{order.shippingFullName}</strong>
                            <span>{order.shippingPhone}</span>
                            <span>{order.addressLine1}</span>

                            {order.addressLine2 && (
                                <span>{order.addressLine2}</span>
                            )}

                            <span>
                                {order.city}, {order.state} - {order.postalCode}
                            </span>
                            <span>{order.country}</span>
                        </div>
                    </article>
                </section>

                <aside className="order-details-sidebar">
                    <article className="order-details-panel">
                        <div className="order-details-panel-heading">
                            <CreditCard size={19} />
                            <h2>Payment information</h2>
                        </div>

                        <div className="order-payment-row">
                            <span>Payment method</span>
                            <strong>
                                {order.paymentMethod.replaceAll("_", " ")}
                            </strong>
                        </div>

                        <div className="order-payment-row">
                            <span>Payment status</span>
                            <strong>
                                {order.paymentStatus.replaceAll("_", " ")}
                            </strong>
                        </div>

                        <div className="order-payment-total">
                            <span>Order total</span>
                            <strong>{formatPrice(order.totalAmount)}</strong>
                        </div>
                    </article>

                    <Link to="/products" className="order-details-shop-link">
                        Continue shopping
                    </Link>
                </aside>
            </div>
        </main>
    );
}

export default OrderDetailsPage;
