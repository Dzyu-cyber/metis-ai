import api from "./axios";

import type { AuthUser } from "../types/Auth";

export interface ProfileUpdateRequest {
    fullName: string;
}

export interface PasswordChangeRequest {
    currentPassword: string;
    newPassword: string;
}

export const getProfile = async (): Promise<AuthUser> => {
    const response = await api.get<AuthUser>("/users/me");
    return response.data;
};

export const updateProfile = async (
    data: ProfileUpdateRequest
): Promise<AuthUser> => {
    const response = await api.put<AuthUser>("/users/me", data);
    return response.data;
};

export const changePassword = async (
    data: PasswordChangeRequest
): Promise<void> => {
    await api.put("/users/me/password", data);
};