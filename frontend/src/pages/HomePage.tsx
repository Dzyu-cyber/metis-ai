import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
    ArrowRight,
    ArrowUpRight,
    Headphones,
    Laptop,
    Shirt,
    Smartphone,
    Sparkles,
} from "lucide-react";

import ProductCard from "../components/ProductCard";

import { getProducts } from "../api/productApi";
import { getCategories } from "../api/categoryApi";

import type { Product } from "../types/Product";
import type { Category } from "../types/Category";

function getCategoryIcon(categoryName: string) {
    const name = categoryName.toLowerCase();

    if (name.includes("laptop") || name.includes("computer")) {
        return Laptop;
    }

    if (name.includes("phone") || name.includes("mobile")) {
        return Smartphone;
    }

    if (name.includes("fashion") || name.includes("clothing")) {
        return Shirt;
    }

    if (name.includes("audio") || name.includes("headphone")) {
        return Headphones;
    }

    return Smartphone;
}

function HomePage() {

    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {

        const fetchStoreData = async () => {

            try {
                setLoading(true);
                setError("");

                const [productData, categoryData] = await Promise.all([
                    getProducts(),
                    getCategories(),
                ]);

                setProducts(productData);
                setCategories(categoryData);

            } catch (err) {
                console.error("Failed to load store data:", err);

                setError(
                    "We couldn't load the store right now. Please try again."
                );

            } finally {
                setLoading(false);
            }
        };

        fetchStoreData();

    }, []);

    return (
        <main>

            {/* HERO SECTION */}

            <section className="hero-section">
                <div className="container hero-content">

                    <div className="hero-text">

                        <div className="hero-label">
                            <Sparkles size={15} />
                            <span>A smarter way to shop</span>
                        </div>

                        <h1>
                            Find what you need.
                            <span> Choose with confidence.</span>
                        </h1>

                        <p>
                            Discover products that fit your needs.
                            Compare your options and make better
                            purchasing decisions with Metis.
                        </p>

                        <div className="hero-actions">

                            <Link to="/products" className="primary-button">
                                Explore products
                                <ArrowRight size={18} />
                            </Link>

                            <a href="#categories" className="secondary-button">
                                Browse categories
                            </a>

                        </div>

                        <div className="hero-note">
                            <span className="hero-note-dot"></span>
                            <span>Shopping made more thoughtful.</span>
                        </div>

                    </div>

                    <div className="hero-visual">

                        <div className="hero-image-main">
                            <img
                                src="https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=900"
                                alt="Laptop on a desk"
                            />
                        </div>

                        <div className="hero-floating-card">
                            <div className="floating-icon">
                                <Sparkles size={20} />
                            </div>

                            <div>
                                <strong>Shop smarter</strong>
                                <span>Find the right fit for you</span>
                            </div>
                        </div>

                        <div className="hero-decoration"></div>

                    </div>

                </div>
            </section>

            {/* CATEGORIES */}

            <section className="category-section" id="categories">
                <div className="container">

                    <div className="section-heading">
                        <div>
                            <span className="eyebrow">EXPLORE</span>
                            <h2>Browse categories</h2>
                            <p>Start with what you're looking for.</p>
                        </div>

                        <Link to="/products" className="text-link">
                            View all
                            <ArrowUpRight size={17} />
                        </Link>
                    </div>

                    {loading ? (
                        <p>Loading categories...</p>
                    ) : (
                        <div className="category-grid">

                            {categories.map((category) => {
                                const Icon = getCategoryIcon(category.name);

                                return (
                                    <Link
                                        to={`/products?categoryId=${category.id}`}
                                        className="category-card"
                                        key={category.id}
                                    >
                                        <div className="category-icon">
                                            <Icon size={25} />
                                        </div>

                                        <div>
                                            <h3>{category.name}</h3>
                                            <p>Explore products</p>
                                        </div>

                                        <ArrowUpRight
                                            className="category-arrow"
                                            size={18}
                                        />
                                    </Link>
                                );
                            })}

                        </div>
                    )}

                    {!loading && categories.length === 0 && (
                        <p>No categories available yet.</p>
                    )}

                </div>
            </section>

            {/* FEATURED PRODUCTS */}

            <section className="featured-section" id="featured">
                <div className="container">

                    <div className="section-heading">
                        <div>
                            <span className="eyebrow">OUR SELECTION</span>
                            <h2>Featured products</h2>
                            <p>Explore what's available in our store.</p>
                        </div>

                        <Link to="/products" className="text-link">
                            View all products
                            <ArrowRight size={17} />
                        </Link>
                    </div>

                    {loading && (
                        <p>Loading products...</p>
                    )}

                    {error && (
                        <div style={{
                            padding: "20px",
                            borderRadius: "10px",
                            background: "#fff1f1",
                            color: "#b83232",
                        }}>
                            {error}
                        </div>
                    )}

                    {!loading && !error && products.length === 0 && (
                        <p>No products available at the moment.</p>
                    )}

                    {!loading && !error && products.length > 0 && (
                        <div className="product-grid">

                            {products.slice(0, 4).map((product) => (
                                <ProductCard
                                    key={product.id}
                                    product={product}
                                />
                            ))}

                        </div>
                    )}

                </div>
            </section>

            {/* AI INTRODUCTION */}

            <section className="assistant-section">
                <div className="container">

                    <div className="assistant-banner">

                        <div className="assistant-content">

                            <div className="assistant-label">
                                <Sparkles size={15} />
                                THE METIS EXPERIENCE
                            </div>

                            <h2>Not sure what to buy?</h2>

                            <p>
                                Imagine having a shopping assistant that
                                understands what you need and helps you
                                compare your options. That's what we're
                                building with Metis.
                            </p>

                            <span className="assistant-coming">
                                AI shopping assistant — coming soon
                            </span>

                        </div>

                        <div className="assistant-art">
                            <div className="assistant-circle">
                                <Sparkles size={48} />
                            </div>
                        </div>

                    </div>

                </div>
            </section>

        </main>
    );
}

export default HomePage;
