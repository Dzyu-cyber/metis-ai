import { useState } from "react";
import { Heart } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { useWishlist } from "../context/WishlistContext";

interface WishlistButtonProps {
    productId: number;
    productName: string;
    className?: string;
    showLabel?: boolean;
}

function WishlistButton({
    productId,
    productName,
    className = "",
    showLabel = false,
}: WishlistButtonProps) {
    const { isAuthenticated } = useAuth();
    const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();

    const navigate = useNavigate();
    const location = useLocation();

    const [updating, setUpdating] = useState(false);
    const [error, setError] = useState("");

    const saved = isInWishlist(productId);

    const handleClick = async () => {
        if (!isAuthenticated) {
            navigate("/login", {
                state: { from: location },
            });
            return;
        }

        if (updating) return;

        try {
            setUpdating(true);
            setError("");

            if (saved) {
                await removeFromWishlist(productId);
            } else {
                await addToWishlist(productId);
            }
        } catch (err) {
            console.error("Failed to update wishlist:", err);
            setError("Unable to update wishlist. Please try again.");
        } finally {
            setUpdating(false);
        }
    };

    return (
        <div className={`wishlist-button-wrapper ${className}`}>
            <button
                type="button"
                className={`wishlist-toggle-button ${saved ? "saved" : ""}`}
                onClick={handleClick}
                disabled={updating}
                aria-label={
                    saved
                        ? `Remove ${productName} from wishlist`
                        : `Add ${productName} to wishlist`
                }
                aria-pressed={saved}
                title={
                    error ||
                    (saved ? "Remove from wishlist" : "Add to wishlist")
                }
            >
                <Heart
                    size={19}
                    fill={saved ? "currentColor" : "none"}
                />

                {showLabel && (
                    <span>
                        {updating
                            ? "Updating..."
                            : saved
                                ? "Saved"
                                : "Add to wishlist"}
                    </span>
                )}
            </button>

            {error && (
                <span className="wishlist-button-error" role="alert">
                    {error}
                </span>
            )}
        </div>
    );
}

export default WishlistButton;
