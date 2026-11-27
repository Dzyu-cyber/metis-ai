import { useEffect, useState } from "react";
import {
    Plus,
    Pencil,
    Trash2,
    Package,
    X,
    Search,
    ImagePlus,
    Star,
} from "lucide-react";

import {
    getProducts,
    createProduct,
    updateProduct,
    deleteProduct,
} from "../api/productApi";

import { getCategories } from "../api/categoryApi";

import {
    getProductImages,
    uploadProductImage,
    setPrimaryProductImage,
    deleteProductImage,
} from "../api/productImageApi";

import {
    getProductSpecifications,
    createProductSpecification,
    updateProductSpecification,
    deleteProductSpecification,
} from "../api/productSpecificationApi";

import type { Product } from "../types/Product";
import type { ProductImage } from "../types/ProductImage";
import type { Category } from "../types/Category";
import type { ProductRequest } from "../types/ProductRequest";
import type { ProductSpecification } from "../types/ProductSpecification";

import "./AdminProductsPage.css";

const emptyForm: ProductRequest = {
    name: "",
    description: "",
    price: 0,
    stockQuantity: 0,
    categoryId: 0,
};

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
];

function formatPrice(price: number): string {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(price);
}

function AdminProductsPage() {
    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);

    const [formData, setFormData] = useState<ProductRequest>(emptyForm);
    const [editingProductId, setEditingProductId] = useState<number | null>(null);

    const [productImages, setProductImages] = useState<ProductImage[]>([]);
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

    const [specifications, setSpecifications] = useState<ProductSpecification[]>([]);
    const [specName, setSpecName] = useState("");
    const [specValue, setSpecValue] = useState("");
    const [editingSpecificationId, setEditingSpecificationId] = useState<number | null>(null);

    const [searchTerm, setSearchTerm] = useState("");

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isLoadingImages, setIsLoadingImages] = useState(false);
    const [isManagingImages, setIsManagingImages] = useState(false);
    const [isLoadingSpecifications, setIsLoadingSpecifications] = useState(false);
    const [isSavingSpecification, setIsSavingSpecification] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Load products and categories

    const loadData = async () => {
        try {
            setIsLoading(true);
            setError("");

            const [productData, categoryData] = await Promise.all([
                getProducts(),
                getCategories(),
            ]);

            setProducts(productData);
            setCategories(categoryData);
        } catch {
            setError("Unable to load products. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    // Load images for a product

    const loadProductImages = async (productId: number) => {
        try {
            setIsLoadingImages(true);

            const imageData = await getProductImages(productId);
            setProductImages(imageData);
        } catch (imageError) {
            console.error("Failed to load product images:", imageError);
            setProductImages([]);
            setError("Unable to load this product's images.");
        } finally {
            setIsLoadingImages(false);
        }
    };

    // Load specifications for a product

    const loadProductSpecifications = async (productId: number) => {
        try {
            setIsLoadingSpecifications(true);

            const data = await getProductSpecifications(productId);
            setSpecifications(data);
        } catch (specificationError) {
            console.error(
                "Failed to load product specifications:",
                specificationError
            );

            setSpecifications([]);
            setError("Unable to load this product's specifications.");
        } finally {
            setIsLoadingSpecifications(false);
        }
    };

    useEffect(() => {
        void loadData();
    }, []);

    const filteredProducts = products.filter((product) =>
        product.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Reset specification form

    const resetSpecificationForm = () => {
        setSpecName("");
        setSpecValue("");
        setEditingSpecificationId(null);
    };

    // Open create product form

    const openCreateForm = () => {
        setEditingProductId(null);
        setFormData(emptyForm);

        setProductImages([]);
        setSelectedFiles([]);

        setSpecifications([]);
        resetSpecificationForm();

        setError("");
        setSuccess("");

        setIsFormOpen(true);
    };

    // Open edit product form

    const openEditForm = (product: Product) => {
        setEditingProductId(product.id);

        setFormData({
            name: product.name,
            description: product.description,
            price: product.price,
            stockQuantity: product.stockQuantity,
            categoryId: product.categoryId,
        });

        setProductImages([]);
        setSelectedFiles([]);

        setSpecifications([]);
        resetSpecificationForm();

        setError("");
        setSuccess("");

        setIsFormOpen(true);

        void loadProductImages(product.id);
        void loadProductSpecifications(product.id);
    };

    // Close product form

    const closeForm = () => {
        if (
            isSaving ||
            isManagingImages ||
            isSavingSpecification
        ) {
            return;
        }

        setIsFormOpen(false);
        setEditingProductId(null);
        setFormData(emptyForm);

        setProductImages([]);
        setSelectedFiles([]);

        setSpecifications([]);
        resetSpecificationForm();

        setError("");
    };

    // Image selection

    const handleImageSelection = (
        event: React.ChangeEvent<HTMLInputElement>
    ) => {
        const files = Array.from(event.target.files ?? []);
        event.target.value = "";

        setError("");

        const validFiles: File[] = [];

        for (const file of files) {
            if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
                setError(
                    `${file.name} is not supported. Use JPG, PNG, or WebP.`
                );
                continue;
            }

            if (file.size > MAX_IMAGE_SIZE) {
                setError(`${file.name} exceeds the 5 MB size limit.`);
                continue;
            }

            validFiles.push(file);
        }

        setSelectedFiles((current) => [...current, ...validFiles]);
    };

    const removeSelectedFile = (index: number) => {
        setSelectedFiles((current) =>
            current.filter((_, fileIndex) => fileIndex !== index)
        );
    };

    // Upload selected images

    const uploadSelectedImages = async (
        productId: number,
        files: File[]
    ): Promise<File[]> => {
        const failedFiles: File[] = [];

        for (const file of files) {
            try {
                await uploadProductImage(productId, file);
            } catch (uploadError) {
                console.error(
                    `Failed to upload ${file.name}:`,
                    uploadError
                );

                failedFiles.push(file);
            }
        }

        return failedFiles;
    };

    // Create or update product

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (formData.categoryId <= 0) {
            setError("Please select a category.");
            return;
        }

        if (formData.price <= 0) {
            setError("Price must be greater than zero.");
            return;
        }

        if (formData.stockQuantity < 0) {
            setError("Stock quantity cannot be negative.");
            return;
        }

        let savedProductId = editingProductId;

        try {
            setIsSaving(true);

            if (editingProductId !== null) {
                await updateProduct(editingProductId, formData);
            } else {
                const createdProduct = await createProduct(formData);
                savedProductId = createdProduct.id;
                setEditingProductId(createdProduct.id);
            }

            if (savedProductId === null) {
                throw new Error("The product ID could not be determined.");
            }

            const failedFiles = await uploadSelectedImages(
                savedProductId,
                selectedFiles
            );

            setSelectedFiles(failedFiles);

            await loadData();
            await loadProductImages(savedProductId);

            if (failedFiles.length > 0) {
                setSuccess("Product information saved successfully.");

                setError(
                    `${failedFiles.length} image(s) could not be uploaded. You can retry by saving the product again.`
                );

                setIsFormOpen(true);
            } else {
                setSuccess(
                    selectedFiles.length > 0
                        ? "Product and images saved successfully."
                        : editingProductId !== null
                            ? "Product updated successfully."
                            : "Product created successfully."
                );

                setIsFormOpen(false);
                setEditingProductId(null);
                setFormData(emptyForm);

                setProductImages([]);
                setSelectedFiles([]);

                setSpecifications([]);
                resetSpecificationForm();
            }
        } catch (saveError) {
            console.error("Failed to save product:", saveError);

            setError(
                savedProductId !== null
                    ? "The product may have been saved, but an error occurred while completing the operation. Refresh and check before retrying."
                    : "Unable to save the product. Check the information and try again."
            );
        } finally {
            setIsSaving(false);
        }
    };

    // Create or update a specification

    const handleSpecificationSubmit = async () => {
        if (editingProductId === null) {
            setError("Save the product before adding specifications.");
            return;
        }

        const trimmedName = specName.trim();
        const trimmedValue = specValue.trim();

        if (!trimmedName || !trimmedValue) {
            setError("Specification name and value are required.");
            return;
        }

        try {
            setIsSavingSpecification(true);
            setError("");
            setSuccess("");

            const request = {
                specName: trimmedName,
                specValue: trimmedValue,
            };

            if (editingSpecificationId !== null) {
                await updateProductSpecification(
                    editingProductId,
                    editingSpecificationId,
                    request
                );

                setSuccess("Specification updated successfully.");
            } else {
                await createProductSpecification(
                    editingProductId,
                    request
                );

                setSuccess("Specification added successfully.");
            }

            resetSpecificationForm();

            await loadProductSpecifications(editingProductId);
        } catch (specificationError) {
            console.error(
                "Failed to save product specification:",
                specificationError
            );

            setError(
                "Unable to save specification. Check whether the specification name already exists."
            );
        } finally {
            setIsSavingSpecification(false);
        }
    };

    // Select a specification for editing

    const handleEditSpecification = (
        specification: ProductSpecification
    ) => {
        setEditingSpecificationId(specification.id);
        setSpecName(specification.specName);
        setSpecValue(specification.specValue);

        setError("");
        setSuccess("");
    };

    // Delete a specification

    const handleDeleteSpecification = async (
        specification: ProductSpecification
    ) => {
        if (editingProductId === null) return;

        const confirmed = window.confirm(
            `Are you sure you want to delete "${specification.specName}"?`
        );

        if (!confirmed) return;

        try {
            setError("");
            setSuccess("");

            await deleteProductSpecification(
                editingProductId,
                specification.id
            );

            if (editingSpecificationId === specification.id) {
                resetSpecificationForm();
            }

            await loadProductSpecifications(editingProductId);

            setSuccess("Specification deleted successfully.");
        } catch (specificationError) {
            console.error(
                "Failed to delete product specification:",
                specificationError
            );

            setError(
                "Unable to delete this specification. Please try again."
            );
        }
    };

    // Set primary image

    const handleSetPrimaryImage = async (imageId: number) => {
        if (editingProductId === null) return;

        try {
            setIsManagingImages(true);
            setError("");

            await setPrimaryProductImage(editingProductId, imageId);

            await loadProductImages(editingProductId);
            await loadData();

            setSuccess("Primary product image updated.");
        } catch (imageError) {
            console.error("Failed to set primary image:", imageError);
            setError("Unable to change the primary image.");
        } finally {
            setIsManagingImages(false);
        }
    };

    // Delete image

    const handleDeleteImage = async (image: ProductImage) => {
        if (editingProductId === null) return;

        const confirmed = window.confirm(
            "Are you sure you want to delete this product image?"
        );

        if (!confirmed) return;

        try {
            setIsManagingImages(true);
            setError("");

            await deleteProductImage(editingProductId, image.id);

            await loadProductImages(editingProductId);
            await loadData();

            setSuccess("Product image deleted successfully.");
        } catch (imageError) {
            console.error("Failed to delete product image:", imageError);
            setError("Unable to delete this image. Please try again.");
        } finally {
            setIsManagingImages(false);
        }
    };

    // Delete product

    const handleDelete = async (product: Product) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${product.name}"?`
        );

        if (!confirmed) return;

        setError("");
        setSuccess("");

        try {
            await deleteProduct(product.id);

            setSuccess(`${product.name} was deleted successfully.`);

            await loadData();
        } catch {
            setError(
                `Unable to delete "${product.name}". It may be referenced by existing records.`
            );
        }
    };

    // Loading screen

    if (isLoading) {
        return (
            <main className="admin-products-page container">
                <p>Loading products...</p>
            </main>
        );
    }

    return (
        <main className="admin-products-page container">

            {/* Page header */}

            <header className="admin-products-header">
                <div>
                    <span className="eyebrow">STORE MANAGEMENT</span>
                    <h1>Products</h1>
                    <p>Manage your product catalogue and inventory.</p>
                </div>

                <button
                    className="admin-add-product-button"
                    onClick={openCreateForm}
                    type="button"
                >
                    <Plus size={18} />
                    Add Product
                </button>
            </header>

            {/* Page alerts */}

            {error && !isFormOpen && (
                <div className="admin-products-alert error">
                    {error}
                </div>
            )}

            {success && (
                <div className="admin-products-alert success">
                    {success}
                </div>
            )}

            {/* Product form */}

            {isFormOpen && (
                <section className="admin-product-form-panel">

                    <div className="admin-product-form-header">
                        <div>
                            <h2>
                                {editingProductId !== null
                                    ? "Edit Product"
                                    : "Add New Product"}
                            </h2>

                            <p>
                                Enter product information and manage its
                                images and specifications.
                            </p>
                        </div>

                        <button
                            className="admin-close-button"
                            onClick={closeForm}
                            type="button"
                            aria-label="Close form"
                            disabled={
                                isSaving ||
                                isManagingImages ||
                                isSavingSpecification
                            }
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit}>

                        {/* Basic product information */}

                        <div className="admin-form-grid">

                            <div className="admin-form-field">
                                <label htmlFor="product-name">
                                    Product Name
                                </label>

                                <input
                                    id="product-name"
                                    type="text"
                                    value={formData.name}
                                    onChange={(event) =>
                                        setFormData({
                                            ...formData,
                                            name: event.target.value,
                                        })
                                    }
                                    placeholder="Enter product name"
                                    required
                                />
                            </div>

                            <div className="admin-form-field">
                                <label htmlFor="product-category">
                                    Category
                                </label>

                                <select
                                    id="product-category"
                                    value={formData.categoryId || ""}
                                    onChange={(event) =>
                                        setFormData({
                                            ...formData,
                                            categoryId: Number(event.target.value),
                                        })
                                    }
                                    required
                                >
                                    <option value="" disabled>
                                        Select category
                                    </option>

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

                            <div className="admin-form-field">
                                <label htmlFor="product-price">
                                    Price (₹)
                                </label>

                                <input
                                    id="product-price"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={formData.price || ""}
                                    onChange={(event) =>
                                        setFormData({
                                            ...formData,
                                            price: Number(event.target.value),
                                        })
                                    }
                                    placeholder="Enter price"
                                    required
                                />
                            </div>

                            <div className="admin-form-field">
                                <label htmlFor="product-stock">
                                    Stock Quantity
                                </label>

                                <input
                                    id="product-stock"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={formData.stockQuantity}
                                    onChange={(event) =>
                                        setFormData({
                                            ...formData,
                                            stockQuantity: Number(event.target.value),
                                        })
                                    }
                                    required
                                />
                            </div>

                            <div className="admin-form-field full-width">
                                <label htmlFor="product-description">
                                    Description
                                </label>

                                <textarea
                                    id="product-description"
                                    rows={4}
                                    value={formData.description}
                                    onChange={(event) =>
                                        setFormData({
                                            ...formData,
                                            description: event.target.value,
                                        })
                                    }
                                    placeholder="Describe the product"
                                    required
                                />
                            </div>

                        </div>

                        {/* Product image manager */}

                        <section className="admin-image-manager">

                            <div className="admin-image-manager-heading">
                                <div>
                                    <h3>Product Images</h3>
                                    <p>
                                        Upload JPG, PNG, or WebP images.
                                        Maximum size: 5 MB per image.
                                    </p>
                                </div>

                                <ImagePlus size={22} />
                            </div>

                            {editingProductId !== null && (
                                <div className="admin-existing-images">

                                    {isLoadingImages ? (
                                        <p className="admin-image-message">
                                            Loading existing images...
                                        </p>
                                    ) : productImages.length > 0 ? (
                                        <div className="admin-image-grid">

                                            {productImages.map((image) => (
                                                <div
                                                    className="admin-image-item"
                                                    key={image.id}
                                                >
                                                    <div className="admin-image-preview">
                                                        <img
                                                            src={image.imageUrl}
                                                            alt="Product"
                                                        />

                                                        {image.isPrimary && (
                                                            <span className="admin-primary-label">
                                                                <Star
                                                                    size={12}
                                                                    fill="currentColor"
                                                                />
                                                                Primary
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="admin-image-actions">

                                                        {!image.isPrimary && (
                                                            <button
                                                                type="button"
                                                                className="admin-image-primary-button"
                                                                onClick={() =>
                                                                    void handleSetPrimaryImage(
                                                                        image.id
                                                                    )
                                                                }
                                                                disabled={isManagingImages}
                                                            >
                                                                Make primary
                                                            </button>
                                                        )}

                                                        <button
                                                            type="button"
                                                            className="admin-image-delete-button"
                                                            onClick={() =>
                                                                void handleDeleteImage(image)
                                                            }
                                                            disabled={isManagingImages}
                                                            aria-label="Delete image"
                                                            title="Delete image"
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>

                                                    </div>
                                                </div>
                                            ))}

                                        </div>
                                    ) : (
                                        <p className="admin-image-message">
                                            No images uploaded for this product yet.
                                        </p>
                                    )}

                                </div>
                            )}

                            <div className="admin-image-upload">

                                <label
                                    htmlFor="product-images"
                                    className="admin-image-upload-label"
                                >
                                    <ImagePlus size={19} />
                                    Select Images
                                </label>

                                <input
                                    id="product-images"
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    multiple
                                    onChange={handleImageSelection}
                                    disabled={isSaving}
                                />

                                <p>
                                    {editingProductId === null
                                        ? "Images will upload after the product is created."
                                        : "Selected images will upload when you save changes."}
                                </p>

                            </div>

                            {selectedFiles.length > 0 && (
                                <div className="admin-selected-files">

                                    <h4>
                                        Selected images ({selectedFiles.length})
                                    </h4>

                                    {selectedFiles.map((file, index) => (
                                        <div
                                            className="admin-selected-file"
                                            key={`${file.name}-${index}`}
                                        >
                                            <span>{file.name}</span>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    removeSelectedFile(index)
                                                }
                                                disabled={isSaving}
                                                aria-label={`Remove ${file.name}`}
                                            >
                                                <X size={15} />
                                            </button>
                                        </div>
                                    ))}

                                </div>
                            )}

                        </section>

                        {/* Product specifications */}

                        {editingProductId !== null && (
                            <section className="admin-specification-manager">

                                <div className="admin-specification-heading">
                                    <div>
                                        <h3>Product Specifications</h3>
                                        <p>
                                            Add structured product attributes
                                            such as RAM, storage, processor,
                                            size or material.
                                        </p>
                                    </div>
                                </div>

                                {isLoadingSpecifications ? (
                                    <p className="admin-specification-empty">
                                        Loading specifications...
                                    </p>
                                ) : specifications.length > 0 ? (
                                    <div className="admin-specification-list">

                                        {specifications.map((specification) => (
                                            <div
                                                className="admin-specification-row"
                                                key={specification.id}
                                            >
                                                <div className="admin-specification-details">
                                                    <strong>
                                                        {specification.specName}
                                                    </strong>

                                                    <span>
                                                        {specification.specValue}
                                                    </span>
                                                </div>

                                                <div className="admin-specification-actions">

                                                    <button
                                                        type="button"
                                                        className="admin-specification-edit-button"
                                                        onClick={() =>
                                                            handleEditSpecification(specification)
                                                        }
                                                        disabled={isSavingSpecification}
                                                        aria-label={`Edit ${specification.specName}`}
                                                        title="Edit specification"
                                                    >
                                                        <Pencil size={15} />
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="admin-specification-delete-button"
                                                        onClick={() =>
                                                            void handleDeleteSpecification(specification)
                                                        }
                                                        disabled={isSavingSpecification}
                                                        aria-label={`Delete ${specification.specName}`}
                                                        title="Delete specification"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>

                                                </div>
                                            </div>
                                        ))}

                                    </div>
                                ) : (
                                    <p className="admin-specification-empty">
                                        No specifications added yet.
                                    </p>
                                )}

                                {/* Add or edit specification */}

                                <div className="admin-specification-form">

                                    <div className="admin-specification-fields">

                                        <div className="admin-form-field">
                                            <label htmlFor="specification-name">
                                                Specification Name
                                            </label>

                                            <input
                                                id="specification-name"
                                                type="text"
                                                value={specName}
                                                onChange={(event) =>
                                                    setSpecName(event.target.value)
                                                }
                                                placeholder="e.g. RAM"
                                                maxLength={100}
                                            />
                                        </div>

                                        <div className="admin-form-field">
                                            <label htmlFor="specification-value">
                                                Specification Value
                                            </label>

                                            <input
                                                id="specification-value"
                                                type="text"
                                                value={specValue}
                                                onChange={(event) =>
                                                    setSpecValue(event.target.value)
                                                }
                                                placeholder="e.g. 16 GB"
                                                maxLength={255}
                                            />
                                        </div>

                                    </div>

                                    <div className="admin-specification-form-actions">

                                        {editingSpecificationId !== null && (
                                            <button
                                                type="button"
                                                className="admin-cancel-button"
                                                onClick={resetSpecificationForm}
                                                disabled={isSavingSpecification}
                                            >
                                                Cancel Edit
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            className="admin-save-button"
                                            onClick={() =>
                                                void handleSpecificationSubmit()
                                            }
                                            disabled={
                                                isSavingSpecification ||
                                                isLoadingSpecifications
                                            }
                                        >
                                            {isSavingSpecification
                                                ? "Saving..."
                                                : editingSpecificationId !== null
                                                    ? "Update Specification"
                                                    : "Add Specification"}
                                        </button>

                                    </div>

                                </div>

                            </section>
                        )}

                        {/* Form errors */}

                        {error && (
                            <div
                                className="admin-products-alert error"
                                role="alert"
                            >
                                {error}
                            </div>
                        )}

                        {/* Form actions */}

                        <div className="admin-form-actions">

                            <button
                                type="button"
                                className="admin-cancel-button"
                                onClick={closeForm}
                                disabled={
                                    isSaving ||
                                    isManagingImages ||
                                    isSavingSpecification
                                }
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="admin-save-button"
                                disabled={
                                    isSaving ||
                                    isManagingImages ||
                                    isSavingSpecification
                                }
                            >
                                {isSaving
                                    ? "Saving..."
                                    : editingProductId !== null
                                        ? "Save Changes"
                                        : "Create Product"}
                            </button>

                        </div>

                    </form>

                </section>
            )}

            {/* Product catalogue */}

            <section className="admin-products-list-panel">

                <div className="admin-products-list-header">
                    <div>
                        <h2>All Products</h2>
                        <p>
                            {products.length} products in your catalogue
                        </p>
                    </div>

                    <div className="admin-products-search">
                        <Search size={17} />

                        <input
                            type="search"
                            placeholder="Search products..."
                            value={searchTerm}
                            onChange={(event) =>
                                setSearchTerm(event.target.value)
                            }
                        />
                    </div>
                </div>

                {filteredProducts.length === 0 ? (
                    <div className="admin-products-empty">
                        <Package size={32} />

                        <p>
                            {searchTerm
                                ? "No matching products found."
                                : "No products have been added yet."}
                        </p>
                    </div>
                ) : (
                    <div className="admin-products-table-wrapper">

                        <table className="admin-products-table">

                            <thead>
                                <tr>
                                    <th>Product</th>
                                    <th>Category</th>
                                    <th>Price</th>
                                    <th>Stock</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>

                                {filteredProducts.map((product) => (
                                    <tr key={product.id}>

                                        <td>
                                            <div className="admin-product-name">

                                                {product.primaryImageUrl ? (
                                                    <img
                                                        src={product.primaryImageUrl}
                                                        alt={product.name}
                                                        className="admin-product-thumbnail"
                                                    />
                                                ) : (
                                                    <div className="admin-product-thumbnail-placeholder">
                                                        <Package size={18} />
                                                    </div>
                                                )}

                                                <div>
                                                    <strong>{product.name}</strong>
                                                    <span>ID: {product.id}</span>
                                                </div>

                                            </div>
                                        </td>

                                        <td>{product.categoryName}</td>

                                        <td>{formatPrice(product.price)}</td>

                                        <td>
                                            <span
                                                className={
                                                    product.stockQuantity === 0
                                                        ? "admin-stock-out"
                                                        : product.stockQuantity <= 5
                                                            ? "admin-stock-low"
                                                            : "admin-stock-available"
                                                }
                                            >
                                                {product.stockQuantity}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="admin-product-actions">

                                                <button
                                                    type="button"
                                                    className="admin-edit-button"
                                                    onClick={() =>
                                                        openEditForm(product)
                                                    }
                                                    title="Edit product, images and specifications"
                                                    aria-label={`Edit ${product.name}`}
                                                >
                                                    <Pencil size={17} />
                                                </button>

                                                <button
                                                    type="button"
                                                    className="admin-delete-button"
                                                    onClick={() =>
                                                        void handleDelete(product)
                                                    }
                                                    title="Delete product"
                                                    aria-label={`Delete ${product.name}`}
                                                >
                                                    <Trash2 size={17} />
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

        </main>
    );
}

export default AdminProductsPage;
