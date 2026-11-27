import { useEffect, useState, type FormEvent } from "react";
import {
    Search,
    SlidersHorizontal,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";

import ProductCard from "../components/ProductCard";
import { searchProducts } from "../api/productApi";
import { getCategories } from "../api/categoryApi";

import type { ProductSearchParams } from "../api/productApi";
import type { Product } from "../types/Product";
import type { Category } from "../types/Category";
import type { ProductPageResponse } from "../types/ProductPageResponse";

import "./ProductsPage.css";

const PAGE_SIZE = 8;

interface FilterForm {
    keyword: string;
    categoryId: string;
    minPrice: string;
    maxPrice: string;
    sortBy: "id" | "name" | "price";
    direction: "asc" | "desc";
}

const initialFilters: FilterForm = {
    keyword: "",
    categoryId: "",
    minPrice: "",
    maxPrice: "",
    sortBy: "id",
    direction: "asc",
};

function ProductsPage() {
    const [form, setForm] = useState<FilterForm>(initialFilters);
    const [filters, setFilters] = useState<FilterForm>(initialFilters);

    const [categories, setCategories] = useState<Category[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [pageData, setPageData] =
        useState<ProductPageResponse | null>(null);

    const [page, setPage] = useState(0);
    const [retryCount, setRetryCount] = useState(0);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [filterError, setFilterError] = useState("");

    // Load categories once.

    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const data = await getCategories();
                setCategories(data);
            } catch (err) {
                console.error("Failed to load categories:", err);
            }
        };

        fetchCategories();
    }, []);

    // Load products whenever filters, page or retry count changes.

    useEffect(() => {
        let active = true;

        const fetchProducts = async () => {
            try {
                setLoading(true);
                setError("");

                const params: ProductSearchParams = {
                    page,
                    size: PAGE_SIZE,
                    sortBy: filters.sortBy,
                    direction: filters.direction,
                };

                if (filters.keyword.trim()) {
                    params.keyword = filters.keyword.trim();
                }

                if (filters.categoryId) {
                    params.categoryId = Number(filters.categoryId);
                }

                if (filters.minPrice !== "") {
                    params.minPrice = Number(filters.minPrice);
                }

                if (filters.maxPrice !== "") {
                    params.maxPrice = Number(filters.maxPrice);
                }

                const data = await searchProducts(params);

                if (active) {
                    setPageData(data);
                    setProducts(data.content);
                }
            } catch (err) {
                console.error("Failed to load products:", err);

                if (active) {
                    setError(
                        "Unable to load products. Please try again."
                    );
                    setProducts([]);
                    setPageData(null);
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        fetchProducts();

        return () => {
            active = false;
        };
    }, [filters, page, retryCount]);

    const handleChange = (
        field: keyof FilterForm,
        value: string
    ) => {
        setForm((previous) => ({
            ...previous,
            [field]: value,
        }));
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setFilterError("");

        const min = form.minPrice === ""
            ? undefined
            : Number(form.minPrice);

        const max = form.maxPrice === ""
            ? undefined
            : Number(form.maxPrice);

        if (
            (min !== undefined && (!Number.isFinite(min) || min < 0)) ||
            (max !== undefined && (!Number.isFinite(max) || max < 0))
        ) {
            setFilterError("Please enter valid non-negative prices.");
            return;
        }

        if (min !== undefined && max !== undefined && min > max) {
            setFilterError(
                "Minimum price cannot be greater than maximum price."
            );
            return;
        }

        setPage(0);
        setFilters({ ...form });
    };

    const handleReset = () => {
        setForm(initialFilters);
        setFilters(initialFilters);
        setPage(0);
        setFilterError("");
    };

    return (
        <main className="catalogue-page">
            <div className="container">

                <section className="catalogue-heading">
                    <div>
                        <span className="eyebrow">THE METIS STORE</span>
                        <h1>Explore products</h1>
                        <p>Find products that fit your needs.</p>
                    </div>

                    <div className="catalogue-count">
                        <span>{pageData?.totalElements ?? 0}</span>
                        <span>products available</span>
                    </div>
                </section>

                <form
                    className="catalogue-filters"
                    onSubmit={handleSubmit}
                >
                    <div className="catalogue-search">
                        <Search size={19} />

                        <input
                            type="text"
                            placeholder="Search products..."
                            value={form.keyword}
                            onChange={(event) =>
                                handleChange("keyword", event.target.value)
                            }
                        />

                        <button type="submit">Search</button>
                    </div>

                    <div className="filter-divider"></div>

                    <div className="filter-heading">
                        <SlidersHorizontal size={17} />
                        <span>Filters and sorting</span>
                    </div>

                    <div className="filter-grid">
                        <div className="filter-field">
                            <label htmlFor="category">Category</label>

                            <select
                                id="category"
                                value={form.categoryId}
                                onChange={(event) =>
                                    handleChange("categoryId", event.target.value)
                                }
                            >
                                <option value="">All categories</option>

                                {categories.map((category) => (
                                    <option
                                        key={category.id}
                                        value={category.id}
                                    >
                                        {category.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="filter-field">
                            <label htmlFor="minPrice">Minimum price (₹)</label>

                            <input
                                id="minPrice"
                                type="number"
                                min="0"
                                placeholder="0"
                                value={form.minPrice}
                                onChange={(event) =>
                                    handleChange("minPrice", event.target.value)
                                }
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="maxPrice">Maximum price (₹)</label>

                            <input
                                id="maxPrice"
                                type="number"
                                min="0"
                                placeholder="No limit"
                                value={form.maxPrice}
                                onChange={(event) =>
                                    handleChange("maxPrice", event.target.value)
                                }
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="sortBy">Sort by</label>

                            <select
                                id="sortBy"
                                value={form.sortBy}
                                onChange={(event) =>
                                    handleChange("sortBy", event.target.value)
                                }
                            >
                                <option value="id">Default</option>
                                <option value="name">Product name</option>
                                <option value="price">Price</option>
                            </select>
                        </div>

                        <div className="filter-field">
                            <label htmlFor="direction">Order</label>

                            <select
                                id="direction"
                                value={form.direction}
                                onChange={(event) =>
                                    handleChange("direction", event.target.value)
                                }
                            >
                                <option value="asc">Ascending</option>
                                <option value="desc">Descending</option>
                            </select>
                        </div>
                    </div>

                    {filterError && (
                        <p className="filter-error">{filterError}</p>
                    )}

                    <div className="filter-actions">
                        <button type="submit" className="apply-filters">
                            Apply filters
                        </button>

                        <button
                            type="button"
                            className="reset-filters"
                            onClick={handleReset}
                        >
                            Clear filters
                        </button>
                    </div>
                </form>

                <section className="catalogue-results">
                    <div className="results-heading">
                        <div>
                            <h2>All products</h2>

                            {!loading && pageData && (
                                <p>
                                    Showing {products.length} of{" "}
                                    {pageData.totalElements} products
                                </p>
                            )}
                        </div>
                    </div>

                    {loading && (
                        <div className="catalogue-message">
                            <div className="loading-spinner"></div>
                            <p>Finding products for you...</p>
                        </div>
                    )}

                    {!loading && error && (
                        <div className="catalogue-message catalogue-error">
                            <p>{error}</p>

                            <button
                                onClick={() =>
                                    setRetryCount((previous) => previous + 1)
                                }
                            >
                                Try again
                            </button>
                        </div>
                    )}

                    {!loading && !error && products.length === 0 && (
                        <div className="catalogue-message">
                            <h3>No products found</h3>
                            <p>Try changing your search or filters.</p>

                            <button onClick={handleReset}>
                                Clear filters
                            </button>
                        </div>
                    )}

                    {!loading && !error && products.length > 0 && (
                        <div className="product-grid">
                            {products.map((product) => (
                                <ProductCard
                                    key={product.id}
                                    product={product}
                                />
                            ))}
                        </div>
                    )}

                    {!loading &&
                        !error &&
                        pageData &&
                        pageData.totalPages > 1 && (
                            <div className="catalogue-pagination">
                                <button
                                    disabled={page === 0}
                                    onClick={() =>
                                        setPage((previous) => previous - 1)
                                    }
                                    aria-label="Previous page"
                                >
                                    <ChevronLeft size={18} />
                                    Previous
                                </button>

                                <span>
                                    Page {pageData.pageNumber + 1} of{" "}
                                    {pageData.totalPages}
                                </span>

                                <button
                                    disabled={pageData.last}
                                    onClick={() =>
                                        setPage((previous) => previous + 1)
                                    }
                                    aria-label="Next page"
                                >
                                    Next
                                    <ChevronRight size={18} />
                                </button>
                            </div>
                        )}
                </section>
            </div>
        </main>
    );
}

export default ProductsPage;
