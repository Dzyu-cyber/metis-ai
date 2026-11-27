import { useCallback, useEffect, useMemo, useState } from "react";

import {
    AlertTriangle,
    ArrowDownRight,
    ArrowUpRight,
    Boxes,
    Clock,
    History,
    Package,
    Plus,
    RefreshCw,
    Search,
    X,
} from "lucide-react";

import { getProducts } from "../api/productApi";

import {
    adjustProductStock,
    getInventoryMovements,
    getLowStockProducts,
    getProductInventoryMovements,
} from "../api/inventoryApi";

import type { Product } from "../types/Product";

import type {
    InventoryMovement,
    InventoryMovementType,
    InventoryStock,
} from "../types/Inventory";

import "./AdminInventoryPage.css";

type AdjustmentType = "RESTOCK" | "ADMIN_ADJUSTMENT";

function formatDate(date: string): string {
    return new Date(date).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function getMovementLabel(type: InventoryMovementType): string {
    const labels: Record<InventoryMovementType, string> = {
        ORDER_PLACED: "Order placed",
        ORDER_CANCELLED: "Order cancelled",
        ADMIN_ADJUSTMENT: "Stock adjustment",
        RESTOCK: "Restock",
    };

    return labels[type];
}

function AdminInventoryPage() {
    const [products, setProducts] = useState<Product[]>([]);
    const [lowStockProducts, setLowStockProducts] = useState<InventoryStock[]>([]);
    const [movements, setMovements] = useState<InventoryMovement[]>([]);

    const [searchTerm, setSearchTerm] = useState("");
    const [stockFilter, setStockFilter] = useState("ALL");

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [isAdjustmentOpen, setIsAdjustmentOpen] = useState(false);
    const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
    const [adjustmentType, setAdjustmentType] =
        useState<AdjustmentType>("RESTOCK");
    const [quantity, setQuantity] = useState("");
    const [notes, setNotes] = useState("");

    const [historyProductId, setHistoryProductId] = useState<number | null>(null);
    const [productHistory, setProductHistory] = useState<InventoryMovement[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    const loadDashboard = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const [productData, lowStockData, movementData] = await Promise.all([
                getProducts(),
                getLowStockProducts(),
                getInventoryMovements(),
            ]);

            setProducts(productData);
            setLowStockProducts(lowStockData);
            setMovements(movementData);
        } catch (err) {
            console.error("Failed to load inventory dashboard:", err);
            setError("Unable to load inventory data. Please try again.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadDashboard();
    }, [loadDashboard]);

    const outOfStockCount = products.filter(
        (product) => product.stockQuantity === 0
    ).length;

    const lowStockCount = lowStockProducts.filter(
        (product) => !product.outOfStock
    ).length;

    const totalUnits = products.reduce(
        (total, product) => total + product.stockQuantity,
        0
    );

    const filteredProducts = useMemo(() => {
        const term = searchTerm.trim().toLowerCase();

        return products.filter((product) => {
            const matchesSearch =
                product.name.toLowerCase().includes(term) ||
                product.categoryName.toLowerCase().includes(term) ||
                String(product.id).includes(term);

            const matchesStock =
                stockFilter === "ALL" ||
                (stockFilter === "OUT" && product.stockQuantity === 0) ||
                (stockFilter === "LOW" &&
                    product.stockQuantity > 0 &&
                    product.stockQuantity <= 5) ||
                (stockFilter === "AVAILABLE" && product.stockQuantity > 5);

            return matchesSearch && matchesStock;
        });
    }, [products, searchTerm, stockFilter]);

    const openAdjustment = (product: Product) => {
        setSelectedProductId(product.id);
        setAdjustmentType("RESTOCK");
        setQuantity("");
        setNotes("");
        setError("");
        setSuccess("");
        setIsAdjustmentOpen(true);
    };

    const closeAdjustment = () => {
        if (saving) return;

        setIsAdjustmentOpen(false);
        setSelectedProductId(null);
        setQuantity("");
        setNotes("");
    };

    const handleAdjustment = async (
        event: React.FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        if (selectedProductId === null) return;

        const parsedQuantity = Number(quantity);

        if (
            !Number.isInteger(parsedQuantity) ||
            parsedQuantity === 0
        ) {
            setError("Enter a valid non-zero whole number.");
            return;
        }

        if (adjustmentType === "RESTOCK" && parsedQuantity < 0) {
            setError("Restock quantity must be positive.");
            return;
        }

        if (!notes.trim()) {
            setError("Please provide a reason for this stock change.");
            return;
        }

        try {
            setSaving(true);
            setError("");

            await adjustProductStock(selectedProductId, {
                quantityChanged: parsedQuantity,
                movementType: adjustmentType,
                notes: notes.trim(),
            });

            setIsAdjustmentOpen(false);
            setSelectedProductId(null);
            setQuantity("");
            setNotes("");
            setSuccess("Inventory updated successfully.");

            await loadDashboard();
        } catch (err) {
            console.error("Inventory adjustment failed:", err);
            setError(
                "Unable to update stock. Check the quantity and try again."
            );
        } finally {
            setSaving(false);
        }
    };

    const openProductHistory = async (productId: number) => {
        try {
            setHistoryLoading(true);
            setHistoryProductId(productId);
            setError("");

            const history = await getProductInventoryMovements(productId);
            setProductHistory(history);
        } catch (err) {
            console.error("Failed to load product history:", err);
            setError("Unable to load this product's inventory history.");
            setHistoryProductId(null);
        } finally {
            setHistoryLoading(false);
        }
    };

    const selectedProduct = products.find(
        (product) => product.id === selectedProductId
    );

    const historyProduct = products.find(
        (product) => product.id === historyProductId
    );

    const getStockLabel = (stock: number) => {
        if (stock === 0) return "Out of stock";
        if (stock <= 5) return "Low stock";
        return "In stock";
    };

    if (loading) {
        return (
            <main className="admin-inventory-page container">
                <div className="inventory-loading">
                    <RefreshCw size={22} />
                    <p>Loading inventory...</p>
                </div>
            </main>
        );
    }

    return (
        <main className="admin-inventory-page container">
            <header className="admin-inventory-header">
                <div>
                    <span className="eyebrow">STORE MANAGEMENT</span>
                    <h1>Inventory</h1>
                    <p>Monitor stock levels and manage inventory movements.</p>
                </div>

                <button
                    type="button"
                    className="inventory-refresh-button"
                    onClick={() => void loadDashboard()}
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>
            </header>

            {error && (
                <div className="inventory-alert error">
                    <AlertTriangle size={17} />
                    {error}
                    <button type="button" onClick={() => setError("")}>
                        <X size={15} />
                    </button>
                </div>
            )}

            {success && (
                <div className="inventory-alert success">
                    {success}
                    <button type="button" onClick={() => setSuccess("")}>
                        <X size={15} />
                    </button>
                </div>
            )}

            <section className="inventory-stats">
                <article className="inventory-stat-card">
                    <div className="inventory-stat-icon blue">
                        <Package size={20} />
                    </div>
                    <div>
                        <span>Total products</span>
                        <strong>{products.length}</strong>
                    </div>
                </article>

                <article className="inventory-stat-card">
                    <div className="inventory-stat-icon purple">
                        <Boxes size={20} />
                    </div>
                    <div>
                        <span>Total units in stock</span>
                        <strong>{totalUnits.toLocaleString("en-IN")}</strong>
                    </div>
                </article>

                <article className="inventory-stat-card">
                    <div className="inventory-stat-icon amber">
                        <AlertTriangle size={20} />
                    </div>
                    <div>
                        <span>Low-stock products</span>
                        <strong>{lowStockCount}</strong>
                    </div>
                </article>

                <article className="inventory-stat-card">
                    <div className="inventory-stat-icon red">
                        <Package size={20} />
                    </div>
                    <div>
                        <span>Out of stock</span>
                        <strong>{outOfStockCount}</strong>
                    </div>
                </article>
            </section>

            <section className="inventory-alert-panel">
                <div className="inventory-section-heading">
                    <div>
                        <h2>Stock alerts</h2>
                        <p>Products with five or fewer units remaining.</p>
                    </div>
                    <span className="inventory-alert-count">
                        {lowStockProducts.length} alerts
                    </span>
                </div>

                {lowStockProducts.length === 0 ? (
                    <div className="inventory-empty">
                        <Boxes size={25} />
                        <p>All products are above the low-stock threshold.</p>
                    </div>
                ) : (
                    <div className="inventory-alert-list">
                        {lowStockProducts.map((product) => (
                            <div
                                className="inventory-alert-item"
                                key={product.productId}
                            >
                                <div>
                                    <strong>{product.productName}</strong>
                                    <span>{product.categoryName}</span>
                                </div>

                                <span
                                    className={
                                        product.outOfStock
                                            ? "inventory-status out"
                                            : "inventory-status low"
                                    }
                                >
                                    {product.outOfStock
                                        ? "Out of stock"
                                        : `${product.stockQuantity} left`}
                                </span>

                                <button
                                    type="button"
                                    onClick={() => {
                                        const productToRestock = products.find(
                                            (item) => item.id === product.productId
                                        );
                                        if (productToRestock) {
                                            openAdjustment(productToRestock);
                                        }
                                    }}
                                >
                                    <Plus size={15} />
                                    Restock
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            <section className="inventory-products-panel">
                <div className="inventory-section-heading inventory-products-heading">
                    <div>
                        <h2>Product inventory</h2>
                        <p>{filteredProducts.length} products shown</p>
                    </div>

                    <div className="inventory-search">
                        <Search size={17} />
                        <input
                            type="search"
                            placeholder="Search products..."
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                        />
                    </div>
                </div>

                <div className="inventory-filter-row">
                    {[
                        { value: "ALL", label: "All products" },
                        { value: "AVAILABLE", label: "In stock" },
                        { value: "LOW", label: "Low stock" },
                        { value: "OUT", label: "Out of stock" },
                    ].map((filter) => (
                        <button
                            type="button"
                            key={filter.value}
                            className={
                                stockFilter === filter.value ? "active" : ""
                            }
                            onClick={() => setStockFilter(filter.value)}
                        >
                            {filter.label}
                        </button>
                    ))}
                </div>

                {filteredProducts.length === 0 ? (
                    <div className="inventory-empty">
                        <Package size={28} />
                        <p>No products match your search or filter.</p>
                    </div>
                ) : (
                    <div className="inventory-table-wrapper">
                        <table className="inventory-table">
                            <thead>
                                <tr>
                                    <th>Product</th>
                                    <th>Category</th>
                                    <th>Price</th>
                                    <th>Available units</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredProducts.map((product) => (
                                    <tr key={product.id}>
                                        <td>
                                            <div className="inventory-product-name">
                                                <strong>{product.name}</strong>
                                                <span>ID: {product.id}</span>
                                            </div>
                                        </td>

                                        <td>{product.categoryName}</td>

                                        <td>
                                            {new Intl.NumberFormat("en-IN", {
                                                style: "currency",
                                                currency: "INR",
                                                maximumFractionDigits: 0,
                                            }).format(product.price)}
                                        </td>

                                        <td>
                                            <strong>{product.stockQuantity}</strong>
                                        </td>

                                        <td>
                                            <span
                                                className={`inventory-status ${
                                                    product.stockQuantity === 0
                                                        ? "out"
                                                        : product.stockQuantity <= 5
                                                            ? "low"
                                                            : "available"
                                                }`}
                                            >
                                                {getStockLabel(product.stockQuantity)}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="inventory-row-actions">
                                                <button
                                                    type="button"
                                                    onClick={() => openAdjustment(product)}
                                                >
                                                    <Plus size={15} />
                                                    Adjust
                                                </button>

                                                <button
                                                    type="button"
                                                    className="history-action"
                                                    onClick={() =>
                                                        void openProductHistory(product.id)
                                                    }
                                                >
                                                    <History size={15} />
                                                    History
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <section className="inventory-movements-panel">
                <div className="inventory-section-heading">
                    <div>
                        <h2>Recent inventory movements</h2>
                        <p>Latest stock changes across your catalogue.</p>
                    </div>
                    <Clock size={19} />
                </div>

                {movements.length === 0 ? (
                    <div className="inventory-empty">
                        <History size={26} />
                        <p>No inventory movements have been recorded yet.</p>
                    </div>
                ) : (
                    <div className="inventory-movement-list">
                        {movements.slice(0, 10).map((movement) => (
                            <div
                                className="inventory-movement-item"
                                key={movement.id}
                            >
                                <div className="inventory-movement-icon">
                                    {movement.quantityChanged > 0 ? (
                                        <ArrowUpRight size={18} />
                                    ) : (
                                        <ArrowDownRight size={18} />
                                    )}
                                </div>

                                <div className="inventory-movement-details">
                                    <strong>{movement.productName}</strong>
                                    <span>{getMovementLabel(movement.movementType)}</span>
                                    <small>{formatDate(movement.createdAt)}</small>
                                </div>

                                <div className="inventory-movement-quantity">
                                    <strong
                                        className={
                                            movement.quantityChanged > 0
                                                ? "positive"
                                                : "negative"
                                        }
                                    >
                                        {movement.quantityChanged > 0 ? "+" : ""}
                                        {movement.quantityChanged}
                                    </strong>
                                    <span>
                                        {movement.stockBefore} → {movement.stockAfter}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {isAdjustmentOpen && selectedProduct && (
                <div className="inventory-modal-backdrop">
                    <section
                        className="inventory-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="inventory-adjustment-title"
                    >
                        <div className="inventory-modal-header">
                            <div>
                                <span className="eyebrow">STOCK MANAGEMENT</span>
                                <h2 id="inventory-adjustment-title">
                                    Adjust inventory
                                </h2>
                                <p>{selectedProduct.name}</p>
                            </div>

                            <button
                                type="button"
                                onClick={closeAdjustment}
                                disabled={saving}
                                aria-label="Close adjustment form"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="inventory-current-stock">
                            <span>Current stock</span>
                            <strong>{selectedProduct.stockQuantity} units</strong>
                        </div>

                        <form onSubmit={handleAdjustment}>
                            <label htmlFor="adjustment-type">
                                Adjustment type
                            </label>
                            <select
                                id="adjustment-type"
                                value={adjustmentType}
                                onChange={(event) =>
                                    setAdjustmentType(
                                        event.target.value as AdjustmentType
                                    )
                                }
                            >
                                <option value="RESTOCK">Restock</option>
                                <option value="ADMIN_ADJUSTMENT">
                                    Manual stock correction
                                </option>
                            </select>

                            <label htmlFor="adjustment-quantity">
                                Quantity change
                            </label>
                            <input
                                id="adjustment-quantity"
                                type="number"
                                step="1"
                                required
                                placeholder={
                                    adjustmentType === "RESTOCK"
                                        ? "Example: 20"
                                        : "Example: -2 or 5"
                                }
                                value={quantity}
                                onChange={(event) => setQuantity(event.target.value)}
                            />

                            <p className="inventory-form-hint">
                                {adjustmentType === "RESTOCK"
                                    ? "Enter the number of units received. Restock quantities must be positive."
                                    : "Use a positive number to add stock or a negative number to remove stock."}
                            </p>

                            <label htmlFor="adjustment-notes">
                                Reason for change
                            </label>
                            <textarea
                                id="adjustment-notes"
                                required
                                maxLength={500}
                                rows={3}
                                placeholder="Describe why this stock change is being made..."
                                value={notes}
                                onChange={(event) => setNotes(event.target.value)}
                            />

                            {error && (
                                <div className="inventory-modal-error">
                                    {error}
                                </div>
                            )}

                            <div className="inventory-modal-actions">
                                <button
                                    type="button"
                                    className="inventory-cancel-button"
                                    onClick={closeAdjustment}
                                    disabled={saving}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="inventory-save-button"
                                    disabled={saving}
                                >
                                    {saving ? "Saving..." : "Save adjustment"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}

            {historyProductId !== null && (
                <div className="inventory-modal-backdrop">
                    <section
                        className="inventory-modal inventory-history-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="inventory-history-title"
                    >
                        <div className="inventory-modal-header">
                            <div>
                                <span className="eyebrow">AUDIT TRAIL</span>
                                <h2 id="inventory-history-title">
                                    Inventory history
                                </h2>
                                <p>{historyProduct?.name ?? `Product #${historyProductId}`}</p>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    setHistoryProductId(null);
                                    setProductHistory([]);
                                }}
                                aria-label="Close inventory history"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {historyLoading ? (
                            <div className="inventory-loading">
                                <RefreshCw size={20} />
                                <p>Loading history...</p>
                            </div>
                        ) : productHistory.length === 0 ? (
                            <div className="inventory-empty">
                                <History size={25} />
                                <p>No movements recorded for this product.</p>
                            </div>
                        ) : (
                            <div className="inventory-history-list">
                                {productHistory.map((movement) => (
                                    <div
                                        className="inventory-history-item"
                                        key={movement.id}
                                    >
                                        <div>
                                            <strong>
                                                {getMovementLabel(movement.movementType)}
                                            </strong>
                                            <span>{formatDate(movement.createdAt)}</span>
                                            {movement.notes && (
                                                <small>{movement.notes}</small>
                                            )}
                                            {movement.orderNumber && (
                                                <small>
                                                    Order: {movement.orderNumber}
                                                </small>
                                            )}
                                        </div>

                                        <div>
                                            <strong
                                                className={
                                                    movement.quantityChanged > 0
                                                        ? "positive"
                                                        : "negative"
                                                }
                                            >
                                                {movement.quantityChanged > 0 ? "+" : ""}
                                                {movement.quantityChanged}
                                            </strong>
                                            <span>
                                                {movement.stockBefore} → {movement.stockAfter}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            )}
        </main>
    );
}

export default AdminInventoryPage;
