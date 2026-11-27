import api from "./axios";

export type PaymentVerification = {
    orderNumber: string;
    attemptStatus: "PENDING" | "SUCCEEDED" | "FAILED" | "EXPIRED";
    paymentStatus: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
    orderStatus:
        | "PLACED"
        | "CONFIRMED"
        | "PROCESSING"
        | "SHIPPED"
        | "DELIVERED"
        | "CANCELLED";
    message: string;
};

export const simulatePaymentSuccess = async (
    reference: string
): Promise<void> => {
    await api.post(
        `/payment-simulator/${encodeURIComponent(reference)}/success`
    );
};

export const simulatePaymentFailure = async (
    reference: string
): Promise<void> => {
    await api.post(
        `/payment-simulator/${encodeURIComponent(reference)}/failure`
    );
};

export const verifyPayment = async (
    orderNumber: string
): Promise<PaymentVerification> => {
    const response = await api.post<PaymentVerification>(
        `/payments/orders/${encodeURIComponent(orderNumber)}/verify`
    );

    return response.data;
};
