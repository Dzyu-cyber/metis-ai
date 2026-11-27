import api from "./axios";

import type {
    InventoryMovement,
    InventoryStock,
    InventoryAdjustmentRequest,
} from "../types/Inventory";

export async function getInventoryMovements(): Promise<InventoryMovement[]> {
    const response = await api.get<InventoryMovement[]>(
        "/admin/inventory/movements"
    );

    return response.data;
}

export async function getProductInventoryMovements(
    productId: number
): Promise<InventoryMovement[]> {
    const response = await api.get<InventoryMovement[]>(
        `/admin/inventory/products/${productId}/movements`
    );

    return response.data;
}

export async function getLowStockProducts(
    threshold?: number
): Promise<InventoryStock[]> {
    const response = await api.get<InventoryStock[]>(
        "/admin/inventory/low-stock",
        {
            params: threshold !== undefined ? { threshold } : {},
        }
    );

    return response.data;
}

export async function adjustProductStock(
    productId: number,
    request: InventoryAdjustmentRequest
): Promise<InventoryMovement> {
    const response = await api.post<InventoryMovement>(
        `/admin/inventory/products/${productId}/adjustments`,
        request
    );

    return response.data;
}
