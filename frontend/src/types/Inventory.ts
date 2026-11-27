export type InventoryMovementType =
    | "ORDER_PLACED"
    | "ORDER_CANCELLED"
    | "ADMIN_ADJUSTMENT"
    | "RESTOCK";

export interface InventoryMovement {
    id: number;
    productId: number;
    productName: string;
    movementType: InventoryMovementType;
    quantityChanged: number;
    stockBefore: number;
    stockAfter: number;
    orderNumber: string | null;
    notes: string | null;
    createdAt: string;
}

export interface InventoryStock {
    productId: number;
    productName: string;
    categoryName: string;
    stockQuantity: number;
    lowStockThreshold: number;
    outOfStock: boolean;
}

export interface InventoryAdjustmentRequest {
    quantityChanged: number;
    movementType: "RESTOCK" | "ADMIN_ADJUSTMENT";
    notes: string;
}
