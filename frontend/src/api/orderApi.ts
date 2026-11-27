import api from "./axios";

import type { CheckoutRequest, Order } from "../types/Order";

export type OrderStatus =
    | "PLACED"
    | "CONFIRMED"
    | "PROCESSING"
    | "SHIPPED"
    | "DELIVERED"
    | "CANCELLED";

export type PaymentSession = {
    paymentAttemptId: number;
    orderNumber: string;
    provider: "LOCAL_SIMULATOR" | "CASHFREE" | "RAZORPAY";
    status: "PENDING" | "SUCCEEDED" | "FAILED" | "EXPIRED";
    amount: number;
    currency: string;
    checkoutUrl: string;
    expiresAt: string;
};

export const checkout = async (
    data: CheckoutRequest
): Promise<Order> => {
    const response = await api.post<Order>("/orders/checkout", data);
    return response.data;
};

export const checkoutOnline = async (
    data: CheckoutRequest,
    idempotencyKey: string
): Promise<PaymentSession> => {
    const response = await api.post<PaymentSession>(
        "/orders/checkout/online",
        data,
        {
            headers: {
                "Idempotency-Key": idempotencyKey,
            },
        }
    );

    return response.data;
};

export const getOrderByNumber = async (
    orderNumber: string
): Promise<Order> => {
    const response = await api.get<Order>(
        `/orders/${encodeURIComponent(orderNumber)}`
    );

    return response.data;
};

export const getOrders = async (): Promise<Order[]> => {
    const response = await api.get<Order[]>("/orders");
    return response.data;
};

export const getAdminOrders = async (): Promise<Order[]> => {
    const response = await api.get<Order[]>("/orders/admin");
    return response.data;
};

export const updateOrderStatus = async (
    orderNumber: string,
    status: OrderStatus
): Promise<Order> => {
    const response = await api.patch<Order>(
        `/orders/admin/${encodeURIComponent(orderNumber)}/status`,
        { status }
    );

    return response.data;
};
