import { ArrowUpRight, Package } from "lucide-react";
import { Link } from "react-router-dom";

import type { Product } from "../types/Product";
import WishlistButton from "./WishlistButton";

interface ProductCardProps {
    product: Product;
}

function ProductCard({ product }: ProductCardProps) {
    const isOutOfStock = product.stockQuantity <= 0;

    return (
        <article className="product-card">
            <div className="product-image">
                {product.primaryImageUrl ? (
                    <img
                        src={product.primaryImageUrl}
                        alt={product.name}
                        loading="lazy"
                        style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                        }}
                    />
                ) : (
                    <div
                        style={{
                            width: "100%",
                            height: "100%",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "12px",
                            color: "#428bd1",
                            background: "linear-gradient(145deg, #edf6ff, #dceeff)",
                        }}
                    >
                        <Package size={46} strokeWidth={1.4} />
                        <span style={{ fontSize: "12px", color: "#718096" }}>
                            {product.categoryName}
                        </span>
                    </div>
                )}

                <WishlistButton
                    productId={product.id}
                    productName={product.name}
                    className="product-card-wishlist"
                />
            </div>

            <div className="product-info">
                <span className="product-category">
                    {product.categoryName}
                </span>

                <Link
                    to={`/products/${product.id}`}
                    className="product-name"
                >
                    {product.name}
                </Link>

                <p
                    style={{
                        color: "#718096",
                        fontSize: "12px",
                        lineHeight: "1.6",
                        minHeight: "38px",
                    }}
                >
                    {product.description || "No description available."}
                </p>

                <div className="product-bottom">
                    <div>
                        <span className="product-price">
                            ₹{product.price.toLocaleString("en-IN")}
                        </span>

                        <span
                            style={{
                                display: "block",
                                fontSize: "11px",
                                marginTop: "5px",
                                color: isOutOfStock ? "#d9534f" : "#718096",
                            }}
                        >
                            {isOutOfStock
                                ? "Out of stock"
                                : `${product.stockQuantity} available`}
                        </span>
                    </div>

                    <Link
                        to={`/products/${product.id}`}
                        className="view-product"
                        aria-label={`View ${product.name}`}
                    >
                        View <ArrowUpRight size={15} />
                    </Link>
                </div>
            </div>
        </article>
    );
}

export default ProductCard;
