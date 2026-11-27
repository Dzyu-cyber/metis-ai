export interface AuthUser {
    id: number;
    fullName: string;
    email: string;
    role: "CUSTOMER" | "ADMIN";
    createdAt: string;
}

export interface RegisterRequest {
    fullName: string;
    email: string;
    password: string;
}

export interface LoginRequest {
    email: string;
    password: string;
}

export interface LoginResponse {
    accessToken: string;
    tokenType: string;
    expiresIn: number;
    user: AuthUser;
}