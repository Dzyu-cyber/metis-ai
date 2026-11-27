import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
    CheckCircle2,
    Clock3,
    CreditCard,
    LockKeyhole,
    ShieldCheck,
    XCircle,
} from "lucide-react";
import axios from "axios";

import {
    simulatePaymentFailure,
    simulatePaymentSuccess,
    verifyPayment,
    type PaymentVerification,
} from "../api/paymentApi";

import "./PaymentSimulatorPage.css";

function PaymentSimulatorPage() {
    const { reference = "" } = useParams();
    const [searchParams] = useSearchParams();
    const orderNumber = searchParams.get("orderNumber") || "";

    const [processing, setProcessing] = useState(false);
    const [result, setResult] = useState<PaymentVerification | null>(null);
    const [error, setError] = useState("");

    const processPayment = async (successful: boolean) => {
        if (!reference || !orderNumber) {
            setError("The payment session is missing required information.");
            return;
        }

        setProcessing(true);
        setError("");
        setResult(null);

        try {
            if (successful) {
                await simulatePaymentSuccess(reference);
            } else {
                await simulatePaymentFailure(reference);
            }

            const verification = await verifyPayment(orderNumber);
            setResult(verification);
        } catch (err) {
            console.error("Payment simulation failed:", err);

            if (axios.isAxiosError(err)) {
                setError(
                    err.response?.data?.message ||
                        "Unable to process this payment. Please try again."
                );
            } else {
                setError("Something went wrong while processing payment.");
            }
        } finally {
            setProcessing(false);
        }
    };

    const paymentSucceeded = result?.paymentStatus === "PAID";
    const paymentFailed =
        result?.paymentStatus === "FAILED" ||
        result?.attemptStatus === "EXPIRED";

    return (
        <main className="payment-simulator-page container">
            <div className="payment-simulator-card">
                <div className="payment-simulator-brand">
                    <div className="payment-simulator-logo">
                        <CreditCard size={23} />
                    </div>
                    <div>
                        <strong>METIS PAY</strong>
                        <span>Local payment simulator</span>
                    </div>
                </div>

                {!result ? (
                    <>
                        <div className="payment-simulator-heading">
                            <span className="eyebrow">SECURE CHECKOUT</span>
                            <h1>Complete your payment</h1>
                            <p>
                                This is a development payment simulator.
                                No real money will be charged.
                            </p>
                        </div>

                        <div className="payment-simulator-order">
                            <span>Order reference</span>
                            <strong>{orderNumber || "Unavailable"}</strong>
                            <span>Payment reference</span>
                            <strong>{reference || "Unavailable"}</strong>
                        </div>

                        <div className="payment-simulator-notice">
                            <ShieldCheck size={19} />
                            <p>
                                Test the checkout flow using either simulated
                                payment outcome below.
                            </p>
                        </div>

                        {error && (
                            <div className="payment-simulator-error" role="alert">
                                {error}
                            </div>
                        )}

                        <div className="payment-simulator-actions">
                            <button
                                type="button"
                                className="payment-success-button"
                                disabled={processing || !orderNumber}
                                onClick={() => processPayment(true)}
                            >
                                <CheckCircle2 size={18} />
                                {processing
                                    ? "Processing..."
                                    : "Simulate success"}
                            </button>

                            <button
                                type="button"
                                className="payment-failure-button"
                                disabled={processing || !orderNumber}
                                onClick={() => processPayment(false)}
                            >
                                <XCircle size={18} />
                                Simulate failure
                            </button>
                        </div>

                        <div className="payment-simulator-secure">
                            <LockKeyhole size={14} />
                            Development environment — no real transaction
                        </div>
                    </>
                ) : (
                    <div className="payment-result">
                        {paymentSucceeded ? (
                            <CheckCircle2
                                className="payment-result-success"
                                size={54}
                            />
                        ) : paymentFailed ? (
                            <XCircle
                                className="payment-result-failure"
                                size={54}
                            />
                        ) : (
                            <Clock3 size={54} />
                        )}

                        <h1>
                            {paymentSucceeded
                                ? "Payment successful"
                                : paymentFailed
                                  ? "Payment unsuccessful"
                                  : "Payment pending"}
                        </h1>

                        <p>{result.message}</p>

                        <div className="payment-result-details">
                            <div>
                                <span>Order</span>
                                <strong>{result.orderNumber}</strong>
                            </div>
                            <div>
                                <span>Payment status</span>
                                <strong>{result.paymentStatus}</strong>
                            </div>
                            <div>
                                <span>Order status</span>
                                <strong>{result.orderStatus}</strong>
                            </div>
                        </div>

                        <Link
                            to={
                                paymentSucceeded
                                    ? `/orders/${encodeURIComponent(orderNumber)}`
                                    : "/orders"
                            }
                            className="primary-button payment-result-link"
                        >
                            {paymentSucceeded
                                ? "View your order"
                                : "View my orders"}
                        </Link>
                    </div>
                )}
            </div>
        </main>
    );
}

export default PaymentSimulatorPage;
