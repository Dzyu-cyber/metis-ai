
import {
    Search,
    ShoppingBag,
    UserRound,
    LogOut,
    Heart,
} from "lucide-react";

import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useWishlist } from "../context/WishlistContext";

function Navbar() {
    const { user, isAuthenticated, logout } = useAuth();
    const { totalItems } = useCart();
    const { totalItems: wishlistCount } = useWishlist();

    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/");
    };

    return (
        <header className="navbar">
            <div className="container navbar-content">
                <Link to="/" className="brand">
                    metis<span>.</span>
                </Link>

                <nav className="nav-links">
                    <Link to="/">Home</Link>
                    <Link to="/products">Products</Link>
                    <Link to="/#categories">Categories</Link>

                    {isAuthenticated && (
                        <>
                            <Link to="/account">My Account</Link>

                            <Link to="/wishlist">
                                Wishlist
                                {wishlistCount > 0 && (
                                    <span className="nav-wishlist-count">
                                        {wishlistCount > 99
                                            ? "99+"
                                            : wishlistCount}
                                    </span>
                                )}
                            </Link>

                            <Link to="/orders">My Orders</Link>
                        </>
                    )}

                    {isAuthenticated && user?.role === "ADMIN" && (
                        <>
                            <Link to="/admin">Admin</Link>
                            <Link to="/admin/products">Manage Products</Link>
                            <Link to="/admin/orders">Manage Orders</Link>
                            <Link to="/admin/categories">Manage Categories</Link>
                            <Link to="/admin/inventory">Inventory</Link>
                        </>
                    )}
                </nav>

                <div className="nav-actions">
                    <button
                        className="nav-icon"
                        aria-label="Search"
                        type="button"
                    >
                        <Search size={20} />
                    </button>

                    {isAuthenticated && (
                        <>
                            <Link
                                to="/account"
                                className="nav-icon"
                                aria-label="My account"
                                title="My account"
                            >
                                <UserRound size={20} />
                            </Link>

                            <Link
                                to="/wishlist"
                                className="nav-icon"
                                aria-label={`Wishlist, ${wishlistCount} saved products`}
                            >
                                <Heart size={20} />

                                {wishlistCount > 0 && (
                                    <span className="cart-count">
                                        {wishlistCount > 99
                                            ? "99+"
                                            : wishlistCount}
                                    </span>
                                )}
                            </Link>
                        </>
                    )}

                    <Link
                        to="/cart"
                        className="nav-icon cart-nav-link"
                        aria-label={`Shopping cart, ${totalItems} items`}
                    >
                        <ShoppingBag size={20} />

                        {isAuthenticated && totalItems > 0 && (
                            <span className="cart-count">
                                {totalItems > 99 ? "99+" : totalItems}
                            </span>
                        )}
                    </Link>

                    {isAuthenticated && user ? (
                        <>
                            <span className="nav-user-name">
                                Hi, {user.fullName.split(" ")[0]}
                            </span>

                            <button
                                className="nav-icon nav-logout"
                                onClick={handleLogout}
                                aria-label="Log out"
                                title="Log out"
                                type="button"
                            >
                                <LogOut size={20} />
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                to="/login"
                                className="nav-icon"
                                aria-label="Sign in"
                                title="Sign in"
                            >
                                <UserRound size={20} />
                            </Link>

                            <Link
                                to="/register"
                                className="nav-register-link"
                            >
                                Register
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
}

export default Navbar;
