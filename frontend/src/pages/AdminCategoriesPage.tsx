
import { useEffect, useState } from "react";
import { Plus, Trash2, Tag, RefreshCw } from "lucide-react";

import {
    getCategories,
    createCategory,
    deleteCategory,
} from "../api/categoryApi";

import type { Category } from "../types/Category";

import "./AdminCategoriesPage.css";

function getErrorMessage(error: unknown): string {
    if (
        typeof error === "object" &&
        error !== null &&
        "response" in error
    ) {
        const response = error.response;

        if (
            typeof response === "object" &&
            response !== null &&
            "data" in response
        ) {
            const data = response.data;

            if (
                typeof data === "object" &&
                data !== null &&
                "message" in data &&
                typeof data.message === "string"
            ) {
                return data.message;
            }
        }
    }

    return "Something went wrong. Please try again.";
}

function AdminCategoriesPage() {
    const [categories, setCategories] = useState<Category[]>([]);
    const [categoryName, setCategoryName] = useState("");

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const loadCategories = async () => {
        try {
            setIsLoading(true);
            setError("");

            const data = await getCategories();
            setCategories(data);
        } catch {
            setError("Unable to load categories. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        void loadCategories();
    }, []);

    const handleCreate = async (
        event: React.FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        const trimmedName = categoryName.trim();

        if (!trimmedName) {
            setError("Please enter a category name.");
            return;
        }

        const alreadyExists = categories.some(
            (category) =>
                category.name.toLowerCase() === trimmedName.toLowerCase()
        );

        if (alreadyExists) {
            setError("This category already exists.");
            return;
        }

        try {
            setIsSaving(true);
            setError("");
            setSuccess("");

            const newCategory = await createCategory({
                name: trimmedName,
            });

            setCategories((previous) =>
                [...previous, newCategory].sort((a, b) =>
                    a.name.localeCompare(b.name)
                )
            );

            setCategoryName("");
            setSuccess(`"${newCategory.name}" was created successfully.`);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (category: Category) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${category.name}"?`
        );

        if (!confirmed) return;

        try {
            setDeletingId(category.id);
            setError("");
            setSuccess("");

            await deleteCategory(category.id);

            setCategories((previous) =>
                previous.filter((item) => item.id !== category.id)
            );

            setSuccess(`"${category.name}" was deleted successfully.`);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <main className="admin-categories-page container">
            <header className="admin-categories-header">
                <div>
                    <span className="eyebrow">STORE MANAGEMENT</span>
                    <h1>Categories</h1>
                    <p>Organize the products in your store.</p>
                </div>

                <button
                    type="button"
                    className="admin-category-refresh"
                    onClick={() => void loadCategories()}
                    disabled={isLoading}
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>
            </header>

            {error && (
                <div className="admin-category-alert error">
                    {error}
                </div>
            )}

            {success && (
                <div className="admin-category-alert success">
                    {success}
                </div>
            )}

            <section className="admin-category-create-panel">
                <div className="admin-category-section-heading">
                    <div>
                        <h2>Add New Category</h2>
                        <p>Create a category for your product catalogue.</p>
                    </div>
                </div>

                <form
                    className="admin-category-create-form"
                    onSubmit={handleCreate}
                >
                    <div className="admin-category-input-group">
                        <label htmlFor="category-name">
                            Category Name
                        </label>

                        <input
                            id="category-name"
                            type="text"
                            placeholder="e.g. Electronics"
                            value={categoryName}
                            onChange={(event) =>
                                setCategoryName(event.target.value)
                            }
                            maxLength={100}
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        className="admin-category-add-button"
                        disabled={isSaving}
                    >
                        <Plus size={18} />
                        {isSaving ? "Creating..." : "Create Category"}
                    </button>
                </form>
            </section>

            <section className="admin-category-list-panel">
                <div className="admin-category-list-heading">
                    <div>
                        <h2>All Categories</h2>
                        <p>
                            {categories.length} categories in your catalogue
                        </p>
                    </div>
                </div>

                {isLoading ? (
                    <div className="admin-category-empty">
                        Loading categories...
                    </div>
                ) : categories.length === 0 ? (
                    <div className="admin-category-empty">
                        <Tag size={34} />
                        <p>No categories have been created yet.</p>
                    </div>
                ) : (
                    <div className="admin-category-table-wrapper">
                        <table className="admin-category-table">
                            <thead>
                                <tr>
                                    <th>Category</th>
                                    <th>Category ID</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {categories.map((category) => (
                                    <tr key={category.id}>
                                        <td>
                                            <div className="admin-category-name">
                                                <Tag size={18} />
                                                <strong>{category.name}</strong>
                                            </div>
                                        </td>

                                        <td>#{category.id}</td>

                                        <td>
                                            <button
                                                type="button"
                                                className="admin-category-delete-button"
                                                onClick={() =>
                                                    void handleDelete(category)
                                                }
                                                disabled={
                                                    deletingId === category.id
                                                }
                                                aria-label={`Delete ${category.name}`}
                                                title="Delete category"
                                            >
                                                <Trash2 size={17} />
                                                {deletingId === category.id
                                                    ? "Deleting..."
                                                    : "Delete"}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </main>
    );
}

export default AdminCategoriesPage;
