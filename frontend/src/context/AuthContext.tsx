import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";

import type { ReactNode } from "react";

import { loginUser, registerUser } from "../api/authApi";

import type { AuthUser, LoginRequest, RegisterRequest } from "../types/Auth";

interface AuthContextType {
    user: AuthUser | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    login: (data: LoginRequest) => Promise<void>;
    register: (data: RegisterRequest) => Promise<void>;
    updateUser: (user: AuthUser) => void;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = "metis_access_token";
const USER_KEY = "metis_user";

interface AuthProviderProps {
    children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        try {
            const savedUser = localStorage.getItem(USER_KEY);
            const savedToken = localStorage.getItem(TOKEN_KEY);

            if (savedUser && savedToken) {
                setUser(JSON.parse(savedUser) as AuthUser);
            } else {
                localStorage.removeItem(USER_KEY);
                localStorage.removeItem(TOKEN_KEY);
            }
        } catch {
            localStorage.removeItem(USER_KEY);
            localStorage.removeItem(TOKEN_KEY);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const login = async (data: LoginRequest): Promise<void> => {
        const response = await loginUser(data);

        localStorage.setItem(TOKEN_KEY, response.accessToken);
        localStorage.setItem(USER_KEY, JSON.stringify(response.user));

        setUser(response.user);
    };

    const register = async (data: RegisterRequest): Promise<void> => {
        await registerUser(data);

        await login({
            email: data.email,
            password: data.password,
        });
    };

    const updateUser = (updatedUser: AuthUser): void => {
        localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
        setUser(updatedUser);
    };

    const logout = (): void => {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);

        setUser(null);
    };

    const value = useMemo(
        () => ({
            user,
            isAuthenticated: user !== null,
            isLoading,
            login,
            register,
            updateUser,
            logout,
        }),
        [user, isLoading]
    );

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth(): AuthContextType {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used inside an AuthProvider");
    }

    return context;
}