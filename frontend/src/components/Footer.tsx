import { Link } from "react-router-dom";

function Footer() {
    return (
        <footer className="footer">
            <div className="container">

                <div className="footer-content">

                    <div className="footer-brand">
                        <Link to="/" className="brand">
                            metis<span>.</span>
                        </Link>

                        <p>
                            Making online shopping more thoughtful,
                            personal and confident.
                        </p>
                    </div>

                    <div className="footer-links">

                        <div>
                            <h4>Explore</h4>
                            <Link to="/">Home</Link>
                            <Link to="/products">Products</Link>
                            <a href="/#categories">Categories</a>
                        </div>

                        <div>
                            <h4>Account</h4>
                            <Link to="/login">Login</Link>
                            <Link to="/register">Create account</Link>
                            <Link to="/orders">My orders</Link>
                        </div>

                    </div>

                </div>

                <div className="footer-bottom">
                    <span>© 2026 Metis. All rights reserved.</span>
                </div>

            </div>
        </footer>
    );
}

export default Footer;
