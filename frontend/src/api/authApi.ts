import api from "./axios";

import type {
    AuthUser,
    LoginRequest,
    LoginResponse,
    RegisterRequest,
} from "../types/Auth";

export const registerUser = async (
    data: RegisterRequest
): Promise<AuthUser> => {
    const response = await api.post<AuthUser>("/auth/register", data);

    return response.data;
};

export const loginUser = async (
    data: LoginRequest
): Promise<LoginResponse> => {
    const response = await api.post<LoginResponse>("/auth/login", data);

    return response.data;
};