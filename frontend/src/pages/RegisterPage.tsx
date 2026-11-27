import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { UserRound, Mail, LockKeyhole } from "lucide-react";

import { useAuth } from "../context/AuthContext";

import "./AuthPages.css";

function RegisterPage() {
    const navigate = useNavigate();
    const location = useLocation();

    const { register } = useAuth();

    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        setError("");

        if (password.length < 8) {
            setError("Password must contain at least 8 characters.");
            return;
        }

        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);

        try {
            await register({
                fullName: fullName.trim(),
                email: email.trim(),
                password,
            });

            const destination =
                location.state?.from?.pathname || "/";

            navigate(destination, { replace: true });
        } catch (err) {
            if (axios.isAxiosError(err)) {
                if (err.response?.status === 409) {
                    setError(
                        "An account with this email already exists."
                    );
                } else {
                    setError(
                        err.response?.data?.message ||
                        "Unable to create your account. Please try again."
                    );
                }
            } else {
                setError("Something went wrong. Please try again.");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="auth-page container">
            <div className="auth-card">
                <div className="auth-heading">
                    <span className="eyebrow">JOIN METIS</span>
                    <h1>Create your account</h1>
                    <p>
                        Get started with a more informed shopping experience.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="auth-form">
                    <div className="form-group">
                        <label htmlFor="fullName">Full name</label>

                        <div className="input-wrapper">
                            <UserRound size={18} />

                            <input
                                id="fullName"
                                type="text"
                                placeholder="Your full name"
                                value={fullName}
                                onChange={(event) =>
                                    setFullName(event.target.value)
                                }
                                autoComplete="name"
                                minLength={2}
                                maxLength={100}
                                required
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label htmlFor="registerEmail">
                            Email address
                        </label>

                        <div className="input-wrapper">
                            <Mail size={18} />

                            <input
                                id="registerEmail"
                                type="email"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(event) =>
                                    setEmail(event.target.value)
                                }
                                autoComplete="email"
                                required
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label htmlFor="registerPassword">Password</label>

                        <div className="input-wrapper">
                            <LockKeyhole size={18} />

                            <input
                                id="registerPassword"
                                type="password"
                                placeholder="At least 8 characters"
                                value={password}
                                onChange={(event) =>
                                    setPassword(event.target.value)
                                }
                                autoComplete="new-password"
                                minLength={8}
                                required
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label htmlFor="confirmPassword">
                            Confirm password
                        </label>

                        <div className="input-wrapper">
                            <LockKeyhole size={18} />

                            <input
                                id="confirmPassword"
                                type="password"
                                placeholder="Re-enter your password"
                                value={confirmPassword}
                                onChange={(event) =>
                                    setConfirmPassword(event.target.value)
                                }
                                autoComplete="new-password"
                                minLength={8}
                                required
                            />
                        </div>
                    </div>

                    {error && (
                        <div className="auth-error" role="alert">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="primary-button auth-submit"
                        disabled={loading}
                    >
                        {loading ? "Creating account..." : "Create account"}
                    </button>
                </form>

                <p className="auth-switch">
                    Already have an account?{" "}
                    <Link to="/login" state={location.state}>
                        Sign in
                    </Link>
                </p>
            </div>
        </main>
    );
}

export default RegisterPage;