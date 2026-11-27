import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
    Link,
    useLocation,
    useNavigate,
    useParams,
} from "react-router-dom";

import {
    ArrowLeft,
    Package,
    Star,
    Truck,
    ShieldCheck,
    RefreshCw,
    Pencil,
    Trash2,
    X,
} from "lucide-react";

import axios from "axios";

import { getProductById } from "../api/productApi";

import {
    getProductSpecifications,
    getProductReviews,
    getProductReviewSummary,
    createProductReview,
    updateProductReview,
    deleteProductReview,
} from "../api/productDetailApi";

import { getProductImages } from "../api/productImageApi";

import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

import WishlistButton from "../components/WishlistButton";

import type { Product } from "../types/Product";
import type { ProductImage } from "../types/ProductImage";
import type { ProductSpecification } from "../types/ProductSpecification";
import type { ProductReview } from "../types/ProductReview";
import type { ProductReviewSummary } from "../types/ProductReviewSummary";

import "./ProductDetailsPage.css";

function ProductDetailsPage() {
    const { id } = useParams<{ id: string }>();

    const navigate = useNavigate();
    const location = useLocation();

    const { isAuthenticated } = useAuth();
    const { addItem } = useCart();

    const [product, setProduct] = useState<Product | null>(null);
    const [images, setImages] = useState<ProductImage[]>([]);
    const [selectedImageId, setSelectedImageId] = useState<number | null>(null);

    const [specifications, setSpecifications] = useState<ProductSpecification[]>([]);
    const [reviews, setReviews] = useState<ProductReview[]>([]);

    const [reviewSummary, setReviewSummary] = useState<ProductReviewSummary>({
        averageRating: 0,
        totalReviews: 0,
    });

    const [reviewRating, setReviewRating] = useState(5);
    const [reviewComment, setReviewComment] = useState("");
    const [editingReviewId, setEditingReviewId] = useState<number | null>(null);

    const [reviewSubmitting, setReviewSubmitting] = useState(false);
    const [reviewDeletingId, setReviewDeletingId] = useState<number | null>(null);
    const [reviewError, setReviewError] = useState("");
    const [reviewMessage, setReviewMessage] = useState("");

    const [loading, setLoading] = useState(true);
    const [addingToCart, setAddingToCart] = useState(false);
    const [cartMessage, setCartMessage] = useState("");
    const [error, setError] = useState("");

    const refreshReviews = useCallback(async () => {
        if (!id || !Number.isInteger(Number(id)) || Number(id) <= 0) {
            return;
        }

        const productId = Number(id);

        const [reviewData, summaryData] = await Promise.all([
            getProductReviews(productId),
            getProductReviewSummary(productId),
        ]);

        setReviews(reviewData);
        setReviewSummary(summaryData);
    }, [id]);

    useEffect(() => {
        let active = true;

        const loadProductDetails = async () => {
            if (!id || !Number.isInteger(Number(id)) || Number(id) <= 0) {
                setError("Invalid product ID.");
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                setError("");

                const productId = Number(id);

                const [
                    productData,
                    specificationData,
                    reviewData,
                    summaryData,
                    imageData,
                ] = await Promise.all([
                    getProductById(productId),
                    getProductSpecifications(productId),
                    getProductReviews(productId),
                    getProductReviewSummary(productId),
                    getProductImages(productId).catch(() => []),
                ]);

                if (!active) return;

                setProduct(productData);
                setSpecifications(specificationData);
                setReviews(reviewData);
                setReviewSummary(summaryData);
                setImages(imageData);

                const primaryImage = imageData.find((image) => image.isPrimary);
                setSelectedImageId(primaryImage?.id ?? imageData[0]?.id ?? null);
            } catch (err) {
                console.error("Failed to load product details:", err);

                if (active) {
                    setError(
                        "We couldn't load this product. It may not exist or the server may be unavailable."
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        void loadProductDetails();

        return () => {
            active = false;
        };
    }, [id]);

    useEffect(() => {
        void refreshReviews().catch((err) => {
            console.error("Failed to refresh reviews:", err);
        });
    }, [isAuthenticated, refreshReviews]);

    const selectedImage =
        images.find((image) => image.id === selectedImageId) ?? images[0];

    const displayedImageUrl =
        selectedImage?.imageUrl ?? product?.primaryImageUrl ?? null;

    const formatPrice = (price: number) => {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(price);
    };

    const formatDate = (date: string) => {
        return new Date(date).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
    };

    const handleAddToCart = async () => {
        if (!product) return;

        if (!isAuthenticated) {
            navigate("/login", {
                state: { from: location },
            });
            return;
        }

        try {
            setAddingToCart(true);
            setCartMessage("");
            setError("");

            await addItem(product.id, 1);

            setCartMessage("Product added to your cart.");
        } catch (err) {
            console.error("Failed to add product to cart:", err);

            if (axios.isAxiosError(err)) {
                if (err.response?.status === 400) {
                    setError(
                        err.response.data?.message ||
                        "This quantity is currently unavailable."
                    );
                } else if (err.response?.status === 404) {
                    setError("This product is no longer available.");
                } else {
                    setError("Unable to add this product. Please try again.");
                }
            } else {
                setError("Something went wrong. Please try again.");
            }
        } finally {
            setAddingToCart(false);
        }
    };

    const handleReviewSubmit = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        if (!product) return;

        if (!isAuthenticated) {
            navigate("/login", {
                state: { from: location },
            });
            return;
        }

        const trimmedComment = reviewComment.trim();

        if (!trimmedComment) {
            setReviewError("Please write a review before submitting.");
            return;
        }

        try {
            setReviewSubmitting(true);
            setReviewError("");
            setReviewMessage("");

            const reviewData = {
                rating: reviewRating,
                comment: trimmedComment,
            };

            if (editingReviewId !== null) {
                await updateProductReview(editingReviewId, reviewData);
                setReviewMessage("Your review has been updated.");
            } else {
                await createProductReview(product.id, reviewData);
                setReviewMessage("Your review has been submitted.");
            }

            setReviewRating(5);
            setReviewComment("");
            setEditingReviewId(null);

            await refreshReviews();
        } catch (err) {
            console.error("Failed to save review:", err);

            if (axios.isAxiosError(err)) {
                if (err.response?.status === 401) {
                    setReviewError("Please log in to submit a review.");
                } else if (err.response?.status === 403) {
                    setReviewError("You are not allowed to modify this review.");
                } else if (err.response?.status === 400) {
                    setReviewError(
                        err.response.data?.message ||
                        "Please check your rating and review."
                    );
                } else {
                    setReviewError("Unable to save your review. Please try again.");
                }
            } else {
                setReviewError("Something went wrong. Please try again.");
            }
        } finally {
            setReviewSubmitting(false);
        }
    };

    const handleEditReview = (review: ProductReview) => {
        setEditingReviewId(review.id);
        setReviewRating(review.rating);
        setReviewComment(review.comment);
        setReviewError("");
        setReviewMessage("");

        document.getElementById("review-form")?.scrollIntoView({
            behavior: "smooth",
            block: "center",
        });
    };

    const handleCancelEdit = () => {
        setEditingReviewId(null);
        setReviewRating(5);
        setReviewComment("");
        setReviewError("");
        setReviewMessage("");
    };

    const handleDeleteReview = async (reviewId: number) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this review?"
        );

        if (!confirmed) return;

        try {
            setReviewDeletingId(reviewId);
            setReviewError("");
            setReviewMessage("");

            await deleteProductReview(reviewId);

            if (editingReviewId === reviewId) {
                handleCancelEdit();
            }

            setReviewMessage("Your review has been deleted.");

            await refreshReviews();
        } catch (err) {
            console.error("Failed to delete review:", err);

            if (axios.isAxiosError(err)) {
                if (err.response?.status === 403) {
                    setReviewError("You are not allowed to delete this review.");
                } else if (err.response?.status === 401) {
                    setReviewError("Please log in again to delete your review.");
                } else {
                    setReviewError("Unable to delete this review. Please try again.");
                }
            } else {
                setReviewError("Something went wrong. Please try again.");
            }
        } finally {
            setReviewDeletingId(null);
        }
    };

    if (loading) {
        return (
            <main className="product-details-state container">
                <div className="loading-spinner" />
                <p>Loading product details...</p>
            </main>
        );
    }

    if (error && !product) {
        return (
            <main className="product-details-state container">
                <Package size={40} />
                <h2>Product unavailable</h2>
                <p>{error}</p>

                <Link to="/products" className="primary-button">
                    Browse products
                </Link>
            </main>
        );
    }

    if (!product) return null;

    return (
        <main className="product-details-page container">
            <Link to="/products" className="back-link">
                <ArrowLeft size={17} />
                Back to products
            </Link>

            <section className="product-details-layout">
                <div className="product-gallery">
                    <div className="product-details-image">
                        {displayedImageUrl ? (
                            <img
                                src={displayedImageUrl}
                                alt={product.name}
                            />
                        ) : (
                            <div className="product-image-placeholder">
                                <Package size={100} strokeWidth={1.2} />
                                <span>{product.categoryName}</span>
                            </div>
                        )}
                    </div>

                    {images.length > 1 && (
                        <div className="product-image-thumbnails">
                            {images.map((image) => (
                                <button
                                    key={image.id}
                                    type="button"
                                    className={`product-image-thumbnail ${
                                        selectedImage?.id === image.id
                                            ? "active"
                                            : ""
                                    }`}
                                    onClick={() => setSelectedImageId(image.id)}
                                    aria-label={`View image of ${product.name}`}
                                    aria-pressed={selectedImage?.id === image.id}
                                >
                                    <img
                                        src={image.imageUrl}
                                        alt={`${product.name} view`}
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="product-details-info">
                    <span className="product-category">
                        {product.categoryName}
                    </span>

                    <h1>{product.name}</h1>

                    <div className="product-rating">
                        <div className="rating-stars">
                            <Star size={17} fill="currentColor" />
                            <span>
                                {reviewSummary.averageRating.toFixed(1)}
                            </span>
                        </div>

                        <span>
                            {reviewSummary.totalReviews} reviews
                        </span>
                    </div>

                    <div className="product-details-price">
                        {formatPrice(product.price)}
                    </div>

                    <p className="product-details-description">
                        {product.description ||
                            "No description available for this product."}
                    </p>

                    <div className="product-stock">
                        <span
                            className={
                                product.stockQuantity > 0
                                    ? "stock-indicator in-stock"
                                    : "stock-indicator out-of-stock"
                            }
                        />

                        {product.stockQuantity > 0
                            ? `${product.stockQuantity} units available`
                            : "Currently out of stock"}
                    </div>

                    <div className="product-details-benefits">
                        <div>
                            <Truck size={20} />
                            <span>
                                Delivery information available at checkout
                            </span>
                        </div>

                        <div>
                            <ShieldCheck size={20} />
                            <span>Secure checkout</span>
                        </div>

                        <div>
                            <RefreshCw size={20} />
                            <span>Order support available</span>
                        </div>
                    </div>

                    {cartMessage && (
                        <div className="cart-success-message" role="status">
                            {cartMessage}{" "}
                            <Link to="/cart">View cart</Link>
                        </div>
                    )}

                    {error && (
                        <div className="cart-error" role="alert">
                            {error}
                        </div>
                    )}

                    <div className="product-purchase-actions">
                        <button
                            className="primary-button product-add-button"
                            onClick={handleAddToCart}
                            disabled={
                                product.stockQuantity <= 0 || addingToCart
                            }
                        >
                            {product.stockQuantity <= 0
                                ? "Out of stock"
                                : addingToCart
                                    ? "Adding..."
                                    : "Add to cart"}
                        </button>

                        <WishlistButton
                            productId={product.id}
                            productName={product.name}
                            className="product-details-wishlist"
                            showLabel
                        />
                    </div>
                </div>
            </section>

            <section className="product-information-section">
                <div className="section-heading">
                    <span className="eyebrow">PRODUCT INFORMATION</span>
                    <h2>Specifications</h2>
                    <p>Technical details and product attributes.</p>
                </div>

                {specifications.length > 0 ? (
                    <div className="specifications-table">
                        {specifications.map((specification) => (
                            <div
                                className="specification-row"
                                key={specification.id}
                            >
                                <span>{specification.specName}</span>
                                <strong>{specification.specValue}</strong>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="empty-message">
                        No specifications have been added for this product yet.
                    </p>
                )}
            </section>

            <section className="product-reviews-section">
                <div className="section-heading">
                    <span className="eyebrow">CUSTOMER FEEDBACK</span>
                    <h2>Customer reviews</h2>
                    <p>
                        Feedback shared by customers who purchased this product.
                    </p>
                </div>

                <div className="review-summary">
                    <div className="review-average">
                        <strong>
                            {reviewSummary.averageRating.toFixed(1)}
                        </strong>

                        <div className="rating-stars">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                    key={star}
                                    size={17}
                                    fill={
                                        star <=
                                        Math.round(reviewSummary.averageRating)
                                            ? "currentColor"
                                            : "none"
                                    }
                                />
                            ))}
                        </div>

                        <span>
                            Based on {reviewSummary.totalReviews} reviews
                        </span>
                    </div>
                </div>

                <div className="review-form-container" id="review-form">
                    <div className="review-form-heading">
                        <h3>
                            {editingReviewId !== null
                                ? "Edit your review"
                                : "Share your experience"}
                        </h3>
                        <p>
                            Your feedback helps other customers make better decisions.
                        </p>
                    </div>

                    {isAuthenticated ? (
                        <form onSubmit={handleReviewSubmit} className="review-form">
                            <label className="review-rating-label">
                                Your rating
                            </label>

                            <div className="review-rating-selector">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        type="button"
                                        className="review-rating-button"
                                        onClick={() => setReviewRating(star)}
                                        aria-label={`Rate ${star} out of 5`}
                                        aria-pressed={reviewRating === star}
                                    >
                                        <Star
                                            size={27}
                                            fill={
                                                star <= reviewRating
                                                    ? "currentColor"
                                                    : "none"
                                            }
                                        />
                                    </button>
                                ))}
                                <span>{reviewRating} out of 5</span>
                            </div>

                            <label htmlFor="review-comment">
                                Your review
                            </label>

                            <textarea
                                id="review-comment"
                                value={reviewComment}
                                onChange={(event) =>
                                    setReviewComment(event.target.value)
                                }
                                placeholder="Tell others what you think about this product..."
                                maxLength={2000}
                                rows={4}
                                required
                            />

                            <div className="review-character-count">
                                {reviewComment.length}/2000
                            </div>

                            {reviewError && (
                                <p className="review-error" role="alert">
                                    {reviewError}
                                </p>
                            )}

                            {reviewMessage && (
                                <p className="review-success" role="status">
                                    {reviewMessage}
                                </p>
                            )}

                            <div className="review-form-actions">
                                <button
                                    type="submit"
                                    className="primary-button"
                                    disabled={
                                        reviewSubmitting ||
                                        !reviewComment.trim()
                                    }
                                >
                                    {reviewSubmitting
                                        ? "Saving..."
                                        : editingReviewId !== null
                                            ? "Update review"
                                            : "Submit review"}
                                </button>

                                {editingReviewId !== null && (
                                    <button
                                        type="button"
                                        className="secondary-button"
                                        onClick={handleCancelEdit}
                                        disabled={reviewSubmitting}
                                    >
                                        <X size={16} />
                                        Cancel
                                    </button>
                                )}
                            </div>
                        </form>
                    ) : (
                        <div className="review-login-prompt">
                            <p>Log in to share your experience with this product.</p>
                            <button
                                type="button"
                                className="primary-button"
                                onClick={() =>
                                    navigate("/login", {
                                        state: { from: location },
                                    })
                                }
                            >
                                Log in to write a review
                            </button>
                        </div>
                    )}
                </div>

                {reviews.length > 0 ? (
                    <div className="reviews-list">
                        {reviews.map((review) => (
                            <article className="review-card" key={review.id}>
                                <div className="review-card-header">
                                    <div>
                                        <h3>{review.reviewerName}</h3>
                                        <span>
                                            {formatDate(review.createdAt)}
                                        </span>
                                    </div>

                                    <div className="rating-stars">
                                        {[1, 2, 3, 4, 5].map((star) => (
                                            <Star
                                                key={star}
                                                size={15}
                                                fill={
                                                    star <= review.rating
                                                        ? "currentColor"
                                                        : "none"
                                                }
                                            />
                                        ))}
                                    </div>
                                </div>

                                <p>{review.comment}</p>

                                {review.isOwner && (
                                    <div className="review-actions">
                                        <button
                                            type="button"
                                            className="review-edit-button"
                                            onClick={() => handleEditReview(review)}
                                            disabled={
                                                reviewSubmitting ||
                                                reviewDeletingId !== null
                                            }
                                        >
                                            <Pencil size={15} />
                                            Edit
                                        </button>

                                        <button
                                            type="button"
                                            className="review-delete-button"
                                            onClick={() =>
                                                handleDeleteReview(review.id)
                                            }
                                            disabled={
                                                reviewDeletingId === review.id ||
                                                reviewSubmitting
                                            }
                                        >
                                            <Trash2 size={15} />
                                            {reviewDeletingId === review.id
                                                ? "Deleting..."
                                                : "Delete"}
                                        </button>
                                    </div>
                                )}
                            </article>
                        ))}
                    </div>
                ) : (
                    <p className="empty-message">
                        No reviews yet. Be the first to share your experience.
                    </p>
                )}
            </section>
        </main>
    );
}

export default ProductDetailsPage;
