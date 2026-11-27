
import api from "./axios";
import type { Category } from "../types/Category";

export interface CategoryRequest {
    name: string;
}

export const getCategories = async (): Promise<Category[]> => {
    const response = await api.get<Category[]>("/categories");
    return response.data;
};

export const createCategory = async (
    data: CategoryRequest
): Promise<Category> => {
    const response = await api.post<Category>("/categories", data);
    return response.data;
};

export const deleteCategory = async (id: number): Promise<void> => {
    await api.delete(`/categories/${id}`);
};
