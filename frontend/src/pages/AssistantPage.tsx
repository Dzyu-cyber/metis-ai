import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
    ArrowUp,
    Bot,
    CheckCircle2,
    Cpu,
    LoaderCircle,
    Package,
    Sparkles,
    User,
    X,
} from "lucide-react";

import {
    getRecommendations,
    type ConversationTurn,
    type RecommendationResponse,
    type RecommendedProduct,
} from "../api/aiAssistantApi";

import "./AssistantPage.css";

interface ChatMessage {
    id: number;
    role: "user" | "assistant";
    content: string;
    result?: RecommendationResponse;
}

const suggestions = [
    "Find me a laptop under ₹70,000 for programming.",
    "I need wireless headphones for daily use.",
    "Recommend comfortable shoes under ₹5,000.",
];

function formatPrice(price: number): string {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(price);
}

function ProductRecommendationCard({
    product,
}: {
    product: RecommendedProduct;
}) {
    return (
        <article className="ai-product-card">
            <div className="ai-product-image">
                {product.image_url ? (
                    <img
                        src={product.image_url}
                        alt={product.name}
                    />
                ) : (
                    <Package size={38} strokeWidth={1.4} />
                )}
            </div>

            <div className="ai-product-content">
                <span className="ai-product-category">
                    {product.category}
                </span>

                <h3>{product.name}</h3>

                <div className="ai-product-price">
                    {formatPrice(product.price)}
                </div>

                <span className="ai-stock">
                    {product.stock_quantity > 0
                        ? `${product.stock_quantity} in stock`
                        : "Currently unavailable"}
                </span>

                <p className="ai-product-reason">
                    {product.reason}
                </p>

                {product.strengths.length > 0 && (
                    <div className="ai-product-details">
                        <h4>
                            <CheckCircle2 size={15} />
                            Strengths
                        </h4>

                        <ul>
                            {product.strengths.map((item, index) => (
                                <li key={index}>{item}</li>
                            ))}
                        </ul>
                    </div>
                )}

                {product.limitations.length > 0 && (
                    <div className="ai-product-details limitations">
                        <h4>
                            <Cpu size={15} />
                            Considerations
                        </h4>

                        <ul>
                            {product.limitations.map((item, index) => (
                                <li key={index}>{item}</li>
                            ))}
                        </ul>
                    </div>
                )}

                <Link
                    to={`/products/${product.product_id}`}
                    className="ai-view-product"
                >
                    View product
                </Link>
            </div>
        </article>
    );
}

function AssistantPage() {
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            id: 1,
            role: "assistant",
            content:
                "Hi! I'm Metis AI. Tell me what you're looking for, your budget, and how you plan to use it. I'll help you find suitable products from our catalogue.",
        },
    ]);

    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const messageEndRef = useRef<HTMLDivElement>(null);
    const nextId = useRef(2);
    const submittingRef = useRef(false);

    useEffect(() => {
        messageEndRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "end",
        });
    }, [messages, loading]);

    const sendMessage = async (
        event?: FormEvent<HTMLFormElement>,
        suggestedMessage?: string
    ) => {
        event?.preventDefault();

        const message = (suggestedMessage ?? input).trim();

        if (!message || loading || submittingRef.current) {
            return;
        }

        submittingRef.current = true;
        setError("");
        setInput("");

        const userMessage: ChatMessage = {
            id: nextId.current++,
            role: "user",
            content: message,
        };

        setMessages((previous) => [...previous, userMessage]);
        setLoading(true);

        try {
            const conversationHistory: ConversationTurn[] = messages.map(
                ({ role, content }) => ({ role, content })
            );
            const previousRequirements =
                [...messages]
                    .reverse()
                    .find((item) => item.result?.requirements)
                    ?.result?.requirements ?? null;

            const result = await getRecommendations(
                message,
                conversationHistory,
                previousRequirements
            );

            const assistantMessage: ChatMessage = {
                id: nextId.current++,
                role: "assistant",
                content:
                    result.status === "needs_clarification"
                        ? result.message
                        : result.overall_note ||
                          result.message ||
                          "Here are the products I found.",
                result,
            };

            setMessages((previous) => [
                ...previous,
                assistantMessage,
            ]);
        } catch (err: unknown) {
            let errorMessage =
                "Something went wrong while contacting Metis AI. Please try again.";

            if (typeof err === "object" && err !== null && "response" in err) {
                const response = (
                    err as {
                        response?: {
                            data?: { detail?: string };
                        };
                    }
                ).response;

                if (response?.data?.detail) {
                    errorMessage = response.data.detail;
                }
            }

            setError(errorMessage);
        } finally {
            submittingRef.current = false;
            setLoading(false);
        }
    };

    const handleSuggestion = (suggestion: string) => {
        void sendMessage(undefined, suggestion);
    };

    return (
        <main className="assistant-page">
            <div className="assistant-layout">
                <header className="assistant-page-header">
                    <div className="assistant-heading-icon">
                        <Sparkles size={22} />
                    </div>

                    <div>
                        <span className="assistant-eyebrow">
                            METIS INTELLIGENCE
                        </span>
                        <h1>Your personal shopping assistant</h1>
                        <p>
                            Describe what you need. Metis finds products
                            that match your requirements.
                        </p>
                    </div>

                    <div className="assistant-online">
                        <span />
                        AI assistant
                    </div>
                </header>

                <section
                    className="assistant-chat"
                    aria-label="Metis AI conversation"
                >
                    <div className="assistant-chat-messages">
                        {messages.map((message) => (
                            <div
                                key={message.id}
                                className={`assistant-message ${
                                    message.role === "user"
                                        ? "user-message"
                                        : "bot-message"
                                }`}
                            >
                                <div className="assistant-avatar">
                                    {message.role === "user" ? (
                                        <User size={17} />
                                    ) : (
                                        <Bot size={18} />
                                    )}
                                </div>

                                <div className="assistant-message-body">
                                    <span className="assistant-sender">
                                        {message.role === "user"
                                            ? "You"
                                            : "Metis AI"}
                                    </span>

                                    <div className="assistant-bubble">
                                        {message.content}
                                    </div>

                                    {message.result?.requirements && (
                                        <div className="ai-requirement-tags">
                                            {message.result.requirements.category && (
                                                <span>
                                                    {message.result.requirements.category}
                                                </span>
                                            )}

                                            {message.result.requirements.budget_max !== null && (
                                                <span>
                                                    Up to{" "}
                                                    {formatPrice(
                                                        message.result.requirements.budget_max
                                                    )}
                                                </span>
                                            )}

                                            {message.result.requirements.use_cases.map(
                                                (useCase) => (
                                                    <span key={useCase}>
                                                        {useCase}
                                                    </span>
                                                )
                                            )}
                                        </div>
                                    )}

                                    {message.result?.recommendations?.map(
                                        (product) => (
                                            <ProductRecommendationCard
                                                key={product.product_id}
                                                product={product}
                                            />
                                        )
                                    )}

                                    {message.result?.status === "success" &&
                                        message.result.validated_count === 0 && (
                                            <div className="ai-empty-result">
                                                <Package size={22} />
                                                <span>
                                                    No matching products were
                                                    found in the current catalogue.
                                                </span>
                                            </div>
                                        )}
                                </div>
                            </div>
                        ))}

                        {loading && (
                            <div className="assistant-message bot-message">
                                <div className="assistant-avatar">
                                    <Bot size={18} />
                                </div>

                                <div className="assistant-message-body">
                                    <span className="assistant-sender">
                                        Metis AI
                                    </span>

                                    <div className="assistant-loading">
                                        <LoaderCircle
                                            size={17}
                                            className="ai-spinner"
                                        />
                                        <span>
                                            Analysing your requirements and
                                            searching the catalogue...
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div ref={messageEndRef} />
                    </div>

                    {messages.length === 1 && (
                        <div className="assistant-suggestions">
                            <span>Try asking</span>

                            <div>
                                {suggestions.map((suggestion) => (
                                    <button
                                        key={suggestion}
                                        type="button"
                                        disabled={loading}
                                        onClick={() =>
                                            handleSuggestion(suggestion)
                                        }
                                    >
                                        {suggestion}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {error && (
                        <div className="assistant-error">
                            <X size={16} />
                            <span>{error}</span>
                        </div>
                    )}

                    <form
                        className="assistant-composer"
                        onSubmit={(event) => void sendMessage(event)}
                    >
                        <textarea
                            value={input}
                            onChange={(event) =>
                                setInput(event.target.value)
                            }
                            placeholder="Tell Metis what you're looking for..."
                            rows={2}
                            maxLength={2000}
                            disabled={loading}
                            onKeyDown={(event) => {
                                if (
                                    event.key === "Enter" &&
                                    !event.shiftKey
                                ) {
                                    event.preventDefault();
                                    void sendMessage();
                                }
                            }}
                        />

                        <div className="assistant-composer-bottom">
                            <span>
                                Metis AI can make mistakes. Verify important
                                product specifications.
                            </span>

                            <button
                                type="submit"
                                disabled={!input.trim() || loading}
                                aria-label="Send message"
                            >
                                {loading ? (
                                    <LoaderCircle
                                        size={19}
                                        className="ai-spinner"
                                    />
                                ) : (
                                    <ArrowUp size={20} />
                                )}
                            </button>
                        </div>
                    </form>
                </section>
            </div>
        </main>
    );
}

export default AssistantPage;
