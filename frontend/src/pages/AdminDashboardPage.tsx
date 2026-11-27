
import { useEffect, useState } from "react";
import {
    Package,
    ShoppingCart,
    Layers,
    AlertTriangle,
    IndianRupee,
} from "lucide-react";

import { getProducts } from "../api/productApi";
import { getCategories } from "../api/categoryApi";
import { getAdminOrders } from "../api/orderApi";

import type { Product } from "../types/Product";
import type { Category } from "../types/Category";
import type { Order } from "../types/Order";

import "./AdminDashboardPage.css";

function formatPrice(price: number): string {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(price);
}

function formatDate(date: string): string {
    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function AdminDashboardPage() {
    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [orders, setOrders] = useState<Order[]>([]);

    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const loadDashboard = async () => {
            try {
                setIsLoading(true);
                setError("");

                const [productData, categoryData, orderData] =
                    await Promise.all([
                        getProducts(),
                        getCategories(),
                        getAdminOrders(),
                    ]);

                setProducts(productData);
                setCategories(categoryData);
                setOrders(orderData);
            } catch {
                setError(
                    "Unable to load dashboard data. Please check your admin access and try again."
                );
            } finally {
                setIsLoading(false);
            }
        };

        void loadDashboard();
    }, []);

    const lowStockProducts = products.filter(
        (product) => product.stockQuantity <= 5
    );

    const recentOrders = [...orders]
        .sort(
            (a, b) =>
                new Date(b.createdAt).getTime() -
                new Date(a.createdAt).getTime()
        )
        .slice(0, 5);

    const totalOrderValue = orders
        .filter((order) => order.status !== "CANCELLED")
        .reduce((total, order) => total + order.totalAmount, 0);

    if (isLoading) {
        return (
            <main className="admin-dashboard container">
                <p className="admin-dashboard-message">
                    Loading dashboard...
                </p>
            </main>
        );
    }

    if (error) {
        return (
            <main className="admin-dashboard container">
                <h1>Admin Dashboard</h1>
                <p className="admin-dashboard-error">{error}</p>
            </main>
        );
    }

    return (
        <main className="admin-dashboard container">
            <header className="admin-dashboard-header">
                <div>
                    <span className="eyebrow">METIS MANAGEMENT</span>
                    <h1>Admin Dashboard</h1>
                    <p>Overview of your store's activity.</p>
                </div>
            </header>

            <section className="admin-stats-grid">
                <article className="admin-stat-card">
                    <div className="admin-stat-icon blue">
                        <Package size={21} />
                    </div>
                    <span>Total Products</span>
                    <strong>{products.length}</strong>
                </article>

                <article className="admin-stat-card">
                    <div className="admin-stat-icon purple">
                        <Layers size={21} />
                    </div>
                    <span>Categories</span>
                    <strong>{categories.length}</strong>
                </article>

                <article className="admin-stat-card">
                    <div className="admin-stat-icon green">
                        <ShoppingCart size={21} />
                    </div>
                    <span>Total Orders</span>
                    <strong>{orders.length}</strong>
                </article>

                <article className="admin-stat-card">
                    <div className="admin-stat-icon orange">
                        <AlertTriangle size={21} />
                    </div>
                    <span>Low Stock Products</span>
                    <strong>{lowStockProducts.length}</strong>
                </article>
            </section>

            <section className="admin-value-card">
                <div className="admin-value-icon">
                    <IndianRupee size={22} />
                </div>

                <div>
                    <span>Total Order Value</span>
                    <strong>{formatPrice(totalOrderValue)}</strong>
                    <p>
                        Excludes cancelled orders. This is order value,
                        not confirmed collected revenue.
                    </p>
                </div>
            </section>

            <section className="admin-dashboard-section">
                <div className="admin-section-header">
                    <h2>Recent Orders</h2>
                    <p>Latest customer purchases</p>
                </div>

                {recentOrders.length === 0 ? (
                    <div className="admin-empty-state">
                        No orders have been placed yet.
                    </div>
                ) : (
                    <div className="admin-table-wrapper">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Order Number</th>
                                    <th>Date</th>
                                    <th>Customer</th>
                                    <th>Amount</th>
                                    <th>Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {recentOrders.map((order) => (
                                    <tr key={order.id}>
                                        <td>{order.orderNumber}</td>
                                        <td>{formatDate(order.createdAt)}</td>
                                        <td>{order.shippingFullName}</td>
                                        <td>{formatPrice(order.totalAmount)}</td>
                                        <td>
                                            <span
                                                className={`admin-order-status status-${order.status.toLowerCase()}`}
                                            >
                                                {order.status.replaceAll("_", " ")}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <section className="admin-dashboard-section">
                <div className="admin-section-header">
                    <h2>Low Stock Alerts</h2>
                    <p>Products with 5 or fewer units remaining</p>
                </div>

                {lowStockProducts.length === 0 ? (
                    <div className="admin-empty-state">
                        All products have sufficient stock.
                    </div>
                ) : (
                    <div className="admin-low-stock-list">
                        {lowStockProducts.map((product) => (
                            <div
                                className="admin-low-stock-item"
                                key={product.id}
                            >
                                <div>
                                    <strong>{product.name}</strong>
                                    <span>{product.categoryName}</span>
                                </div>

                                <span
                                    className={
                                        product.stockQuantity === 0
                                            ? "stock-out"
                                            : "stock-low"
                                    }
                                >
                                    {product.stockQuantity === 0
                                        ? "Out of stock"
                                        : `${product.stockQuantity} left`}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </main>
    );
}

export default AdminDashboardPage;
