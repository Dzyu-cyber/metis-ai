import { Heart, Package, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";

import { useWishlist } from "../context/WishlistContext";

import "./WishlistPage.css";

function WishlistPage() {
    const {
        items,
        loading,
        removeFromWishlist,
    } = useWishlist();

    const [removingId, setRemovingId] = useState<number | null>(null);
    const [error, setError] = useState("");

    const formatPrice = (price: number) =>
        new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(price);

    const handleRemove = async (productId: number) => {
        try {
            setRemovingId(productId);
            setError("");

            await removeFromWishlist(productId);
        } catch (err) {
            console.error("Failed to remove wishlist item:", err);
            setError("Unable to remove this product. Please try again.");
        } finally {
            setRemovingId(null);
        }
    };

    if (loading) {
        return (
            <main className="wishlist-page container">
                <div className="wishlist-state">
                    <div className="loading-spinner" />
                    <p>Loading your wishlist...</p>
                </div>
            </main>
        );
    }

    return (
        <main className="wishlist-page container">
            <header className="wishlist-heading">
                <div>
                    <span className="eyebrow">YOUR COLLECTION</span>
                    <h1>My wishlist</h1>
                    <p>Products you've saved for later.</p>
                </div>

                <div className="wishlist-count">
                    <Heart size={18} />
                    <span>{items.length} saved</span>
                </div>
            </header>

            {error && (
                <div className="wishlist-error" role="alert">
                    {error}
                </div>
            )}

            {items.length === 0 ? (
                <section className="wishlist-empty">
                    <div className="wishlist-empty-icon">
                        <Heart size={34} />
                    </div>

                    <h2>Your wishlist is empty</h2>

                    <p>
                        Save products you're interested in and
                        they'll appear here.
                    </p>

                    <Link to="/products" className="primary-button">
                        Explore products
                    </Link>
                </section>
            ) : (
                <section className="wishlist-grid">
                    {items.map((item) => {
                        const product = item.product;

                        return (
                            <article
                                className="wishlist-card"
                                key={item.id}
                            >
                                <Link
                                    to={`/products/${product.id}`}
                                    className="wishlist-card-image"
                                >
                                    {product.primaryImageUrl ? (
                                        <img
                                            src={product.primaryImageUrl}
                                            alt={product.name}
                                        />
                                    ) : (
                                        <div className="wishlist-placeholder">
                                            <Package size={42} />
                                            <span>{product.categoryName}</span>
                                        </div>
                                    )}
                                </Link>

                                <div className="wishlist-card-content">
                                    <span className="wishlist-category">
                                        {product.categoryName}
                                    </span>

                                    <Link
                                        to={`/products/${product.id}`}
                                        className="wishlist-product-name"
                                    >
                                        {product.name}
                                    </Link>

                                    <strong className="wishlist-price">
                                        {formatPrice(product.price)}
                                    </strong>

                                    <div className="wishlist-card-actions">
                                        <Link
                                            to={`/products/${product.id}`}
                                            className="wishlist-view-button"
                                        >
                                            View product
                                        </Link>

                                        <button
                                            type="button"
                                            className="wishlist-remove-button"
                                            onClick={() =>
                                                handleRemove(product.id)
                                            }
                                            disabled={removingId === product.id}
                                            aria-label={`Remove ${product.name} from wishlist`}
                                        >
                                            <Trash2 size={17} />
                                            {removingId === product.id
                                                ? "Removing..."
                                                : "Remove"}
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </section>
            )}
        </main>
    );
}

export default WishlistPage;
