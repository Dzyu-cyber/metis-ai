import axios from "axios";

const AI_API_TIMEOUT_MS = 90000;
const recommendationPath = "/assistant/recommend";

const aiApi = axios.create({
    baseURL:
        import.meta.env.VITE_AI_API_BASE_URL ||
        "http://127.0.0.1:8001/api/v1",
    headers: {
        "Content-Type": "application/json",
    },
    timeout: AI_API_TIMEOUT_MS,
});

export class AssistantApiError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "AssistantApiError";
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getResponseDetail(data: unknown): string | undefined {
    if (typeof data === "string") {
        return data;
    }

    if (!isRecord(data)) {
        return undefined;
    }

    const detail = data.detail ?? data.message;

    if (typeof detail === "string") {
        return detail;
    }

    if (Array.isArray(detail)) {
        const messages = detail
            .map((item) => {
                if (
                    isRecord(item) &&
                    typeof item.msg === "string"
                ) {
                    return item.msg;
                }
                return undefined;
            })
            .filter((message): message is string => Boolean(message));

        return messages.length > 0 ? messages.join("; ") : undefined;
    }

    return undefined;
}

function createHttpErrorMessage(
    status: number,
    detail: string | undefined,
    url: string
): string {
    const suffix = detail ? ` ${detail}` : "";

    if (status === 400) {
        return `Metis AI rejected the request (HTTP 400).${suffix}`;
    }
    if (status === 401 || status === 403) {
        return `Metis AI denied access (HTTP ${status}). Check the service credentials and permissions.${suffix}`;
    }
    if (status === 404) {
        return `Metis AI endpoint was not found (HTTP 404): ${url}. Check the service route and base URL.${suffix}`;
    }
    if (status === 422) {
        return `Metis AI could not validate the request (HTTP 422). Check that the message is valid.${suffix}`;
    }
    if (status >= 500) {
        return `Metis AI service failed (HTTP ${status}). Check the AI service logs.${suffix}`;
    }

    return `Metis AI returned HTTP ${status}.${suffix}`;
}

export interface AssistantRequest {
    message: string;
    conversation_history?: ConversationTurn[];
    previous_requirements?: ShoppingRequirements | null;
}

export interface ConversationTurn {
    role: "user" | "assistant";
    content: string;
}

export interface ShoppingRequirements {
    original_request: string;
    category: string | null;
    budget_min: number | null;
    budget_max: number | null;
    currency: string | null;
    use_cases: string[];
    required_features: string[];
    preferred_features: string[];
    excluded_features: string[];
    clarification_needed: boolean;
    clarification_question: string | null;
}

export interface RecommendedProduct {
    product_id: number;
    name: string;
    description: string;
    price: number;
    stock_quantity: number;
    category: string;
    image_url: string | null;
    reason: string;
    strengths: string[];
    limitations: string[];
}

export interface RecommendationResponse {
    status: "success" | "needs_clarification";
    message: string;
    requirements: ShoppingRequirements;
    retrieved_candidates: number;
    validated_count: number;
    rejected_count?: number;
    recommendations: RecommendedProduct[];
    rejected?: Array<Record<string, unknown>>;
    overall_note?: string;
}

export const getRecommendations = async (
    message: string,
    conversationHistory: ConversationTurn[] = [],
    previousRequirements: ShoppingRequirements | null = null
): Promise<RecommendationResponse> => {
    const requestUrl = aiApi.getUri({ url: recommendationPath });

    try {
        const response = await aiApi.post<RecommendationResponse>(
            recommendationPath,
            {
                message,
                conversation_history: conversationHistory,
                previous_requirements: previousRequirements,
            }
        );

        return response.data;
    } catch (error: unknown) {
        const axiosError = axios.isAxiosError(error) ? error : undefined;
        const url = axiosError?.config
            ? aiApi.getUri(axiosError.config)
            : requestUrl;
        const status = axiosError?.response?.status;
        const responseBody = axiosError?.response?.data;
        const detail = getResponseDetail(responseBody);

        console.error("[Metis AI] Recommendation request failed", {
            method: "POST",
            url,
            httpStatus: status ?? null,
            errorCode: axiosError?.code ?? null,
            errorMessage:
                axiosError?.message ??
                (error instanceof Error ? error.message : String(error)),
            responseBody: responseBody ?? null,
        });

        if (!axiosError) {
            throw new AssistantApiError(
                "An unexpected error occurred while sending your message. Check the browser console for details."
            );
        }

        if (
            axiosError.code === "ECONNABORTED" ||
            axiosError.code === "ETIMEDOUT"
        ) {
            throw new AssistantApiError(
                `The request to Metis AI timed out after ${AI_API_TIMEOUT_MS / 1000} seconds. Check the service and Gemini logs, then try again.`
            );
        }

        if (status !== undefined) {
            throw new AssistantApiError(
                createHttpErrorMessage(status, detail, url)
            );
        }

        if (
            axiosError.code === "ERR_NETWORK" ||
            axiosError.request !== undefined
        ) {
            throw new AssistantApiError(
                `Cannot reach Metis AI at ${url}. Check that the FastAPI service is running. If it is running, check whether the browser blocked the request because of CORS; the browser does not expose enough detail to distinguish that from a refused connection.`
            );
        }

        throw new AssistantApiError(
            "The Metis AI request failed before a response was received. Check the browser console for details."
        );
    }
};

export default aiApi;
