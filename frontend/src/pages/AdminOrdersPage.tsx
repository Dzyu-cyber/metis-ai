
import { useEffect, useMemo, useState } from "react";
import {
    Search,
    Package,
    MapPin,
    CreditCard,
    X,
    RefreshCw,
} from "lucide-react";

import {
    getAdminOrders,
    updateOrderStatus,
} from "../api/orderApi";

import type { Order } from "../types/Order";
import type { OrderStatus } from "../api/orderApi";

import "./AdminOrdersPage.css";

const orderStatuses: OrderStatus[] = [
    "PLACED",
    "CONFIRMED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
];

const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
    PLACED: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["PROCESSING", "CANCELLED"],
    PROCESSING: ["SHIPPED", "CANCELLED"],
    SHIPPED: ["DELIVERED"],
    DELIVERED: [],
    CANCELLED: [],
};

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
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}

function AdminOrdersPage() {
    const [orders, setOrders] = useState<Order[]>([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");

    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const [newStatus, setNewStatus] = useState<OrderStatus | "">("");

    const [isLoading, setIsLoading] = useState(true);
    const [isUpdating, setIsUpdating] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {
        const fetchOrders = async () => {
            try {
                setIsLoading(true);
                setError("");

                const data = await getAdminOrders();

                setOrders(data);
            } catch {
                setError("Unable to load orders. Please try again.");
            } finally {
                setIsLoading(false);
            }
        };

        void fetchOrders();
    }, []);

    const filteredOrders = useMemo(() => {
        return [...orders]
            .filter((order) => {
                const search = searchTerm.toLowerCase();

                const matchesSearch =
                    order.orderNumber.toLowerCase().includes(search) ||
                    order.shippingFullName.toLowerCase().includes(search);

                const matchesStatus =
                    statusFilter === "ALL" ||
                    order.status === statusFilter;

                return matchesSearch && matchesStatus;
            })
            .sort(
                (a, b) =>
                    new Date(b.createdAt).getTime() -
                    new Date(a.createdAt).getTime()
            );
    }, [orders, searchTerm, statusFilter]);

    const openOrderDetails = (order: Order) => {
        setSelectedOrder(order);
        setNewStatus("");
        setError("");
        setSuccess("");
    };

    const closeOrderDetails = () => {
        if (isUpdating) return;

        setSelectedOrder(null);
        setNewStatus("");
        setError("");
        setSuccess("");
    };

    const handleStatusUpdate = async () => {
        if (!selectedOrder || !newStatus) return;

        setError("");
        setSuccess("");

        try {
            setIsUpdating(true);

            const updatedOrder = await updateOrderStatus(
                selectedOrder.orderNumber,
                newStatus
            );

            setOrders((currentOrders) =>
                currentOrders.map((order) =>
                    order.orderNumber === updatedOrder.orderNumber
                        ? updatedOrder
                        : order
                )
            );

            setSelectedOrder(updatedOrder);
            setNewStatus("");

            setSuccess("Order status updated successfully.");
        } catch {
            setError(
                "Unable to update order status. The requested transition may not be allowed."
            );
        } finally {
            setIsUpdating(false);
        }
    };

    const availableTransitions = selectedOrder
        ? allowedTransitions[selectedOrder.status as OrderStatus] ?? []
        : [];

    if (isLoading) {
        return (
            <main className="admin-orders-page container">
                <p>Loading orders...</p>
            </main>
        );
    }

    return (
        <main className="admin-orders-page container">
            <header className="admin-orders-header">
                <div>
                    <span className="eyebrow">STORE MANAGEMENT</span>
                    <h1>Orders</h1>
                    <p>Manage customer purchases and order status.</p>
                </div>

                <div className="admin-orders-total">
                    <strong>{orders.length}</strong>
                    <span>Total Orders</span>
                </div>
            </header>

            {error && !selectedOrder && (
                <div className="admin-orders-alert error">
                    {error}
                </div>
            )}

            <section className="admin-orders-panel">
                <div className="admin-orders-toolbar">
                    <div>
                        <h2>All Orders</h2>
                        <p>{filteredOrders.length} orders found</p>
                    </div>

                    <div className="admin-orders-filters">
                        <div className="admin-orders-search">
                            <Search size={17} />

                            <input
                                type="search"
                                placeholder="Search order or customer..."
                                value={searchTerm}
                                onChange={(event) =>
                                    setSearchTerm(event.target.value)
                                }
                            />
                        </div>

                        <select
                            value={statusFilter}
                            onChange={(event) =>
                                setStatusFilter(event.target.value)
                            }
                            aria-label="Filter by order status"
                        >
                            <option value="ALL">All statuses</option>

                            {orderStatuses.map((status) => (
                                <option key={status} value={status}>
                                    {status.replaceAll("_", " ")}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {filteredOrders.length === 0 ? (
                    <div className="admin-orders-empty">
                        <Package size={34} />
                        <p>No matching orders found.</p>
                    </div>
                ) : (
                    <div className="admin-orders-table-wrapper">
                        <table className="admin-orders-table">
                            <thead>
                                <tr>
                                    <th>Order Number</th>
                                    <th>Customer</th>
                                    <th>Date</th>
                                    <th>Amount</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredOrders.map((order) => (
                                    <tr key={order.id}>
                                        <td>
                                            <strong>{order.orderNumber}</strong>
                                        </td>

                                        <td>{order.shippingFullName}</td>

                                        <td>{formatDate(order.createdAt)}</td>

                                        <td>{formatPrice(order.totalAmount)}</td>

                                        <td>
                                            <span
                                                className={`admin-order-badge status-${order.status.toLowerCase()}`}
                                            >
                                                {order.status.replaceAll("_", " ")}
                                            </span>
                                        </td>

                                        <td>
                                            <button
                                                type="button"
                                                className="admin-view-order-button"
                                                onClick={() =>
                                                    openOrderDetails(order)
                                                }
                                            >
                                                View Details
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {selectedOrder && (
                <div
                    className="admin-order-modal-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeOrderDetails();
                        }
                    }}
                >
                    <section
                        className="admin-order-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="admin-order-modal-title"
                    >
                        <header className="admin-order-modal-header">
                            <div>
                                <span className="eyebrow">ORDER INFORMATION</span>
                                <h2 id="admin-order-modal-title">
                                    {selectedOrder.orderNumber}
                                </h2>
                                <p>{formatDate(selectedOrder.createdAt)}</p>
                            </div>

                            <button
                                type="button"
                                className="admin-order-modal-close"
                                onClick={closeOrderDetails}
                                disabled={isUpdating}
                                aria-label="Close order details"
                            >
                                <X size={20} />
                            </button>
                        </header>

                        {error && (
                            <div className="admin-orders-alert error">
                                {error}
                            </div>
                        )}

                        {success && (
                            <div className="admin-orders-alert success">
                                {success}
                            </div>
                        )}

                        <div className="admin-order-modal-content">
                            <div className="admin-order-detail-section">
                                <h3>
                                    <Package size={18} />
                                    Products
                                </h3>

                                {selectedOrder.items.map((item) => (
                                    <div
                                        className="admin-order-item"
                                        key={item.id}
                                    >
                                        <div>
                                            <strong>{item.productName}</strong>
                                            <span>
                                                {item.quantity} ×{" "}
                                                {formatPrice(item.unitPrice)}
                                            </span>
                                        </div>

                                        <strong>
                                            {formatPrice(item.lineTotal)}
                                        </strong>
                                    </div>
                                ))}
                            </div>

                            <div className="admin-order-detail-section">
                                <h3>
                                    <MapPin size={18} />
                                    Shipping Address
                                </h3>

                                <div className="admin-order-address">
                                    <strong>
                                        {selectedOrder.shippingFullName}
                                    </strong>

                                    <span>{selectedOrder.shippingPhone}</span>
                                    <span>{selectedOrder.addressLine1}</span>

                                    {selectedOrder.addressLine2 && (
                                        <span>
                                            {selectedOrder.addressLine2}
                                        </span>
                                    )}

                                    <span>
                                        {selectedOrder.city},{" "}
                                        {selectedOrder.state} -{" "}
                                        {selectedOrder.postalCode}
                                    </span>

                                    <span>{selectedOrder.country}</span>
                                </div>
                            </div>

                            <div className="admin-order-detail-section">
                                <h3>
                                    <CreditCard size={18} />
                                    Payment
                                </h3>

                                <div className="admin-order-payment-row">
                                    <span>Method</span>
                                    <strong>
                                        {selectedOrder.paymentMethod.replaceAll(
                                            "_",
                                            " "
                                        )}
                                    </strong>
                                </div>

                                <div className="admin-order-payment-row">
                                    <span>Payment status</span>
                                    <strong>
                                        {selectedOrder.paymentStatus.replaceAll(
                                            "_",
                                            " "
                                        )}
                                    </strong>
                                </div>

                                <div className="admin-order-payment-row total">
                                    <span>Order total</span>
                                    <strong>
                                        {formatPrice(selectedOrder.totalAmount)}
                                    </strong>
                                </div>
                            </div>

                            <div className="admin-order-detail-section">
                                <h3>Order Status</h3>

                                <div className="admin-current-order-status">
                                    <span>Current status</span>

                                    <span
                                        className={`admin-order-badge status-${selectedOrder.status.toLowerCase()}`}
                                    >
                                        {selectedOrder.status.replaceAll(
                                            "_",
                                            " "
                                        )}
                                    </span>
                                </div>

                                {availableTransitions.length > 0 ? (
                                    <div className="admin-status-update">
                                        <select
                                            value={newStatus}
                                            onChange={(event) =>
                                                setNewStatus(
                                                    event.target.value as
                                                        | OrderStatus
                                                        | ""
                                                )
                                            }
                                            aria-label="New order status"
                                        >
                                            <option value="">
                                                Select new status
                                            </option>

                                            {availableTransitions.map(
                                                (status) => (
                                                    <option
                                                        key={status}
                                                        value={status}
                                                    >
                                                        {status.replaceAll(
                                                            "_",
                                                            " "
                                                        )}
                                                    </option>
                                                )
                                            )}
                                        </select>

                                        <button
                                            type="button"
                                            className="admin-update-status-button"
                                            onClick={() =>
                                                void handleStatusUpdate()
                                            }
                                            disabled={!newStatus || isUpdating}
                                        >
                                            {isUpdating ? (
                                                <>
                                                    <RefreshCw size={16} />
                                                    Updating...
                                                </>
                                            ) : (
                                                "Update Status"
                                            )}
                                        </button>
                                    </div>
                                ) : (
                                    <p className="admin-terminal-status">
                                        This order has reached a final status.
                                        No further status changes are available.
                                    </p>
                                )}
                            </div>
                        </div>
                    </section>
                </div>
            )}
        </main>
    );
}

export default AdminOrdersPage;
