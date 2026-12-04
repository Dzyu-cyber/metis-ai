import { Link, Route, Routes } from "react-router-dom";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import MetisSalesperson from "./components/MetisSalesperson";

import HomePage from "./pages/HomePage";
import ProductsPage from "./pages/ProductsPage";
import ProductDetailsPage from "./pages/ProductDetailsPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import CartPage from "./pages/CartPage";
import WishlistPage from "./pages/WishlistPage";
import CheckoutPage from "./pages/CheckoutPage";
import PaymentSimulatorPage from "./pages/PaymentSimulatorPage";
import OrderConfirmationPage from "./pages/OrderConfirmationPage";
import OrderHistoryPage from "./pages/OrderHistoryPage";
import OrderDetailsPage from "./pages/OrderDetailsPage";
import MyAccountPage from "./pages/MyAccountPage";
import AssistantPage from "./pages/AssistantPage";

import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminProductsPage from "./pages/AdminProductsPage";
import AdminOrdersPage from "./pages/AdminOrdersPage";
import AdminCategoriesPage from "./pages/AdminCategoriesPage";
import AdminInventoryPage from "./pages/AdminInventoryPage";

import ProtectedRoute from "./routes/ProtectedRoute";

import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { WishlistProvider } from "./context/WishlistContext";

function ComingSoon() {
    return (
        <main className="coming-soon container">
            <span className="eyebrow">METIS</span>
            <h1>We're working on this page.</h1>
            <p>This part of the store is coming soon.</p>

            <Link to="/" className="primary-button">
                Back to home
            </Link>
        </main>
    );
}

function App() {
    return (
        <AuthProvider>
            <CartProvider>
                <WishlistProvider>
                    <Navbar />

                    <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/products" element={<ProductsPage />} />

                        <Route
                            path="/products/:id"
                            element={<ProductDetailsPage />}
                        />

                        <Route
                            path="/assistant"
                            element={<AssistantPage />}
                        />

                        <Route path="/login" element={<LoginPage />} />
                        <Route path="/register" element={<RegisterPage />} />

                        <Route element={<ProtectedRoute />}>
                            <Route path="/account" element={<MyAccountPage />} />
                            <Route path="/cart" element={<CartPage />} />
                            <Route path="/wishlist" element={<WishlistPage />} />
                            <Route path="/checkout" element={<CheckoutPage />} />

                            <Route
                                path="/payment-simulator/:reference"
                                element={<PaymentSimulatorPage />}
                            />

                            <Route
                                path="/orders"
                                element={<OrderHistoryPage />}
                            />

                            <Route
                                path="/orders/:orderNumber"
                                element={<OrderConfirmationPage />}
                            />

                            <Route
                                path="/account/orders/:orderNumber"
                                element={<OrderDetailsPage />}
                            />
                        </Route>

                        <Route element={<ProtectedRoute requiredRole="ADMIN" />}>
                            <Route path="/admin" element={<AdminDashboardPage />} />
                            <Route
                                path="/admin/products"
                                element={<AdminProductsPage />}
                            />
                            <Route
                                path="/admin/orders"
                                element={<AdminOrdersPage />}
                            />
                            <Route
                                path="/admin/categories"
                                element={<AdminCategoriesPage />}
                            />
                            <Route
                                path="/admin/inventory"
                                element={<AdminInventoryPage />}
                            />
                        </Route>

                        <Route path="*" element={<ComingSoon />} />
                    </Routes>

                    <MetisSalesperson />

                    <Footer />
                </WishlistProvider>
            </CartProvider>
        </AuthProvider>
    );
}

export default App;
