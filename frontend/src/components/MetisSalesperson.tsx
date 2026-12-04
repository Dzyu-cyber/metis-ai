
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
    ArrowUp,
    CheckCircle2,
    Mic,
    Package,
    RotateCcw,
    Sparkles,
    X,
} from "lucide-react";

import {
    AssistantApiError,
    getRecommendations,
    type ConversationTurn,
    type RecommendationResponse,
    type RecommendedProduct,
} from "../api/aiAssistantApi";

import "./MetisSalesperson.css";

type Animation =
    | "greeting"
    | "idle"
    | "thinking"
    | "listening"
    | "speaking"
    | "presenting";

type Mode = "greeting" | "chat" | "listening" | "thinking" | "presenting";

interface ChatMessage {
    id: number;
    role: "user" | "assistant";
    content: string;
    result?: RecommendationResponse;
}

interface SpeechRecognitionResult {
    readonly isFinal: boolean;
    readonly [index: number]: {
        readonly transcript: string;
    };
}

interface SpeechRecognitionEvent {
    readonly results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionErrorEvent {
    readonly error: string;
}

interface SpeechRecognitionInstance {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((event: SpeechRecognitionEvent) => void) | null;
    onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
    onend: (() => void) | null;
    start(): void;
    stop(): void;
    abort(): void;
}

interface SpeechRecognitionConstructor {
    new (): SpeechRecognitionInstance;
}

interface SpeechWindow extends Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

const ANIMATIONS: Record<Animation, string> = {
    greeting: "/metis/greeting.webm",
    idle: "/metis/idle.webm",
    thinking: "/metis/thinking.webm",
    listening: "/metis/listening.webm",
    speaking: "/metis/speaking.webm",
    presenting: "/metis/presenting.webm",
};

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

function getSpokenResponse(message: ChatMessage): string {
    const parts = [message.content];

    if (message.result?.status === "success") {
        message.result.recommendations.slice(0, 3).forEach((product) => {
            parts.push(`${product.name}. ${formatPrice(product.price)}.`);
            if (product.reason) parts.push(product.reason);
            if (product.strengths.length > 0) {
                parts.push(`Strengths: ${product.strengths.slice(0, 2).join(". ")}.`);
            }
            if (product.limitations.length > 0) {
                parts.push(`Consider: ${product.limitations.slice(0, 2).join(". ")}.`);
            }
        });
    }

    return parts.join(" ");
}

function getCasualGreetingResponse(message: string): string | null {
    const normalized = message.trim().toLowerCase().replace(/[.!?,]+$/, "");
    if (
        /^(hi|hello|hey|hiya|good morning|good afternoon|good evening|how are you)( there)?$/.test(
            normalized
        )
    ) {
        return "Hi! I'm Metis. What are you shopping for today? Tell me what you need, your budget, or how you'll use it, and I'll help you find the best options in store.";
    }

    return null;
}

function ProductCard({ product }: { product: RecommendedProduct }) {
    return (
        <article className="metis-product-card">
            <div className="metis-product-image">
                {product.image_url ? (
                    <img src={product.image_url} alt={product.name} />
                ) : (
                    <Package size={32} />
                )}
            </div>

            <div className="metis-product-info">
                <span className="metis-product-category">
                    {product.category}
                </span>

                <h4>{product.name}</h4>

                <strong className="metis-product-price">
                    {formatPrice(product.price)}
                </strong>

                <span className="metis-product-stock">
                    {product.stock_quantity > 0
                        ? `${product.stock_quantity} in stock`
                        : "Currently unavailable"}
                </span>

                {product.description && (
                    <p className="metis-product-description">
                        {product.description}
                    </p>
                )}

                {product.reason && (
                    <p className="metis-product-reason">
                        Why it fits: {product.reason}
                    </p>
                )}

                {product.strengths.length > 0 && (
                    <div className="metis-product-details">
                        <strong>
                            <CheckCircle2 size={14} />
                            Strengths
                        </strong>
                        <ul>
                            {product.strengths.map((item, index) => (
                                <li key={index}>{item}</li>
                            ))}
                        </ul>
                    </div>
                )}

                {product.limitations.length > 0 && (
                    <div className="metis-product-details">
                        <strong>Considerations</strong>
                        <ul>
                            {product.limitations.map((item, index) => (
                                <li key={index}>{item}</li>
                            ))}
                        </ul>
                    </div>
                )}

                <Link
                    to={`/products/${product.product_id}`}
                    className="metis-view-product"
                >
                    View product
                </Link>
            </div>
        </article>
    );
}

function MetisSalesperson() {
    const videoRef = useRef<HTMLVideoElement>(null);
    const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
    const voiceRequestId = useRef(0);
    const interactionId = useRef(0);
    const submittingRef = useRef(false);
    const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
    const nextId = useRef(2);
    const messageEndRef = useRef<HTMLDivElement>(null);

    const [mode, setMode] = useState<Mode>("greeting");
    const [animation, setAnimation] = useState<Animation>("greeting");
    const [dismissed, setDismissed] = useState(false);
    const [chatOpen, setChatOpen] = useState(false);
    const [voiceMode, setVoiceMode] = useState(false);

    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            id: 1,
            role: "assistant",
            content:
                "Hi! I'm Metis. Tell me what you're looking for and I'll help you find suitable products.",
        },
    ]);

    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [voiceMessage, setVoiceMessage] = useState(
        "You may speak now."
    );
    const [speechTranscript, setSpeechTranscript] = useState("");

    const stopRecognition = () => {
        voiceRequestId.current += 1;
        recognitionRef.current?.abort();
        recognitionRef.current = null;
    };

    const stopSpeech = () => {
        if (typeof window !== "undefined" && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
        utteranceRef.current = null;
    };

    const speakMessage = (message: ChatMessage) => {
        stopSpeech();
        if (!window.speechSynthesis) {
            setError(
                "Spoken responses aren't available in this browser. You can read Metis's reply in the chat."
            );
            return;
        }

        const utterance = new SpeechSynthesisUtterance(
            getSpokenResponse(message)
        );
        const voices = window.speechSynthesis.getVoices();
        const voice =
            voices.find((item) => /en[-_]IN/i.test(item.lang)) ||
            voices.find((item) => /india/i.test(item.name) && /^en/i.test(item.lang)) ||
            voices.find((item) => /en[-_]GB/i.test(item.lang)) ||
            voices.find((item) => /en[-_]US/i.test(item.lang)) ||
            voices.find((item) => /^en/i.test(item.lang));

        if (voice) {
            utterance.voice = voice;
            utterance.lang = voice.lang;
        } else {
            utterance.lang = "en-IN";
        }

        utterance.onend = () => {
            if (utteranceRef.current === utterance) {
                utteranceRef.current = null;
            }
        };
        utterance.onerror = (event) => {
            if (utteranceRef.current === utterance) {
                utteranceRef.current = null;
                setError(
                    event.error === "canceled" || event.error === "interrupted"
                        ? ""
                        : "Metis couldn't play the spoken response. You can read the reply in the chat."
                );
            }
        };

        utteranceRef.current = utterance;
        window.speechSynthesis.speak(utterance);
    };

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        video.load();

        void video.play().catch(() => {
            // Playback can be blocked by browser autoplay restrictions.
        });
    }, [animation]);

    useEffect(() => {
        messageEndRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "end",
        });
    }, [messages, loading, mode]);

    useEffect(() => {
        return () => {
            voiceRequestId.current += 1;
            recognitionRef.current?.abort();
            window.speechSynthesis?.cancel();
        };
    }, []);

    const changeAnimation = (next: Animation) => {
        setAnimation(next);
    };

    const handleAnimationEnd = () => {
        if (animation === "greeting") {
            changeAnimation("idle");
        }

        if (animation === "listening" || animation === "presenting") {
            videoRef.current?.pause();
        }
    };

    const openChat = () => {
        stopRecognition();
        stopSpeech();
        setChatOpen(true);
        setVoiceMode(false);
        setMode("chat");
        changeAnimation("idle");
    };

    const closeAssistant = () => {
        interactionId.current += 1;
        stopRecognition();
        stopSpeech();
        setVoiceMode(false);
        setDismissed(true);
    };

    const startListening = () => {
        stopRecognition();
        stopSpeech();
        const requestId = voiceRequestId.current;
        const SpeechRecognition =
            (window as SpeechWindow).SpeechRecognition ||
            (window as SpeechWindow).webkitSpeechRecognition;

        setVoiceMode(true);
        setError("");
        setVoiceMessage("You may speak now.");
        setSpeechTranscript("");
        setMode("listening");
        changeAnimation("listening");

        if (!SpeechRecognition) {
            setVoiceMessage(
                "Voice recognition is not supported in this browser. Please use Chrome or type your request instead."
            );
            return;
        }

        try {
            if (requestId !== voiceRequestId.current) return;

            const recognition = new SpeechRecognition();
            let receivedTranscript = false;
            let recognitionFailed = false;

            recognition.lang = "en-IN";
            recognition.continuous = false;
            recognition.interimResults = true;

            recognition.onresult = (event) => {
                if (recognitionRef.current !== recognition) return;

                const results = Array.from(event.results);
                const transcript = results
                    .filter((result) => result.isFinal)
                    .map((result) => result[0].transcript)
                    .join(" ")
                    .trim();
                const interimTranscript = results
                    .filter((result) => !result.isFinal)
                    .map((result) => result[0].transcript)
                    .join(" ")
                    .trim();
                const visibleTranscript = [transcript, interimTranscript]
                    .filter(Boolean)
                    .join(" ");

                setSpeechTranscript(visibleTranscript);
                if (chatOpen) setInput(visibleTranscript);

                if (transcript) {
                    receivedTranscript = true;
                    stopRecognition();
                    void sendMessage(undefined, transcript, true);
                }
            };

            recognition.onerror = (event) => {
                if (recognitionRef.current !== recognition) return;
                recognitionFailed = true;
                setVoiceMessage(
                    event.error === "not-allowed" ||
                        event.error === "service-not-allowed"
                        ? "Microphone access was denied. Please allow microphone access and try again."
                        : event.error === "no-speech"
                          ? "I didn't hear anything. Please try again or type your request."
                          : event.error === "audio-capture"
                            ? "No microphone was found. Connect a microphone or type your request."
                            : "I couldn't hear that clearly. Please try again."
                );
            };

            recognition.onend = () => {
                if (recognitionRef.current !== recognition) return;
                recognitionRef.current = null;
                if (!receivedTranscript && !recognitionFailed) {
                    setVoiceMessage(
                        "I didn't hear anything. Please try again or type your request."
                    );
                }
            };

            recognitionRef.current = recognition;
            recognition.start();
        } catch (err: unknown) {
            if (requestId !== voiceRequestId.current) return;
            const denied =
                err instanceof DOMException &&
                (err.name === "NotAllowedError" ||
                    err.name === "PermissionDeniedError");
            setVoiceMessage(
                denied
                    ? "Microphone access was denied. Please allow microphone access and try again."
                    : "Couldn't start the microphone. Please try again."
            );
        }
    };

    const sendMessage = async (
        event?: FormEvent<HTMLFormElement>,
        suggestedMessage?: string,
        fromVoice = false
    ) => {
        event?.preventDefault();

        const message = (suggestedMessage ?? input).trim();

        if (!message || loading || submittingRef.current) return;

        submittingRef.current = true;
        const requestId = ++interactionId.current;
        stopRecognition();
        stopSpeech();
        setChatOpen(true);
        if (!fromVoice) setVoiceMode(false);
        setError("");
        setInput("");
        setMode("thinking");
        changeAnimation("thinking");
        setLoading(true);

        const userMessage: ChatMessage = {
            id: nextId.current++,
            role: "user",
            content: message,
        };

        setMessages((previous) => [...previous, userMessage]);

        try {
            const conversationHistory: ConversationTurn[] = messages.map(
                ({ role, content }) => ({ role, content })
            );
            const previousRequirements =
                [...messages]
                    .reverse()
                    .find((item) => item.result?.requirements)
                    ?.result?.requirements ?? null;

            const greetingResponse = getCasualGreetingResponse(message);
            const result = greetingResponse
                ? null
                : await getRecommendations(
                      message,
                      conversationHistory,
                      previousRequirements
                  );
            if (requestId !== interactionId.current) return;

            const assistantMessage: ChatMessage = {
                id: nextId.current++,
                role: "assistant",
                content: greetingResponse
                    ? greetingResponse
                    : result?.status === "needs_clarification"
                      ? result.message
                      : result?.overall_note ||
                        result?.message ||
                        "Here are the products I found.",
                ...(result ? { result } : {}),
            };

            setMessages((previous) => [
                ...previous,
                assistantMessage,
            ]);

            setMode("presenting");
            changeAnimation("presenting");
            if (fromVoice) speakMessage(assistantMessage);
        } catch (err: unknown) {
            if (requestId !== interactionId.current) return;
            if (!(err instanceof AssistantApiError)) {
                console.error(
                    "[Metis AI] Unexpected error while submitting a message",
                    err
                );
            }

            setError(
                err instanceof AssistantApiError
                    ? err.message
                    : "An unexpected error occurred while sending your message. Check the browser console for details."
            );
            setMode("chat");
            changeAnimation("idle");
        } finally {
            submittingRef.current = false;
            setLoading(false);
        }
    };

    const returnToGreeting = () => {
        interactionId.current += 1;
        stopRecognition();
        stopSpeech();
        setChatOpen(false);
        setVoiceMode(false);
        setMode("greeting");
        changeAnimation("idle");
    };

    const handleInputChange = (value: string) => {
        if (value) {
            stopSpeech();
            stopRecognition();
            setVoiceMode(false);
            if (mode === "listening" || mode === "presenting") {
                setMode("chat");
                changeAnimation("idle");
            }
        }
        setInput(value);
    };

    if (dismissed) {
        return (
            <button
                className="metis-reopen"
                onClick={() => {
                    setDismissed(false);
                    setChatOpen(false);
                    setVoiceMode(false);
                    setMode("greeting");
                    changeAnimation("greeting");
                }}
                aria-label="Reopen Metis assistant"
                title="Talk to Metis"
            >
                <Sparkles size={22} />
            </button>
        );
    }

    return (
        <div
            className={`metis-salesperson metis-mode-${mode}${
                voiceMode ? " metis-voice-mode" : ""
            }${chatOpen ? " metis-chat-open" : ""}`}
        >
            {(mode === "greeting" || voiceMode) && (
                <div
                    className={`metis-character ${
                        chatOpen && voiceMode && mode !== "greeting"
                            ? "metis-character-voice"
                            : ""
                    }`}
                >
                    <video
                        ref={videoRef}
                        className="metis-character-video"
                        src={ANIMATIONS[animation]}
                        autoPlay
                        muted
                        playsInline
                        loop={
                            animation === "idle" ||
                            animation === "thinking" ||
                            animation === "speaking"
                        }
                        preload="auto"
                        onEnded={handleAnimationEnd}
                    />
                </div>
            )}

            {mode === "greeting" && (
                <div className="metis-greeting-card">
                    <button
                        className="metis-close-button"
                        onClick={closeAssistant}
                        aria-label="Close Metis assistant"
                        title="Close"
                    >
                        <X size={17} />
                    </button>

                    <div className="metis-card-eyebrow">
                        <span className="metis-status-dot" />
                        METIS SHOPPING ASSISTANT
                    </div>

                    <h3>Hey there! I'm Metis.</h3>

                    <p>
                        Looking for something? I can help you find
                        the right product. Want to chat or speak
                        with Metis?
                    </p>

                    <div className="metis-action-buttons">
                        <button
                            className="metis-chat-button"
                            onClick={openChat}
                        >
                            Chat
                        </button>

                        <button
                            className="metis-speak-button"
                            onClick={() => void startListening()}
                        >
                            <Mic size={17} />
                            Speak
                        </button>
                    </div>
                </div>
            )}

            {mode === "listening" && !chatOpen && (
                <div className="metis-state-card">
                    <button
                        className="metis-close-button"
                        onClick={closeAssistant}
                        aria-label="Close Metis assistant"
                    >
                        <X size={17} />
                    </button>

                    <div className="metis-card-eyebrow">
                        <span className="metis-status-dot" />
                        METIS IS LISTENING
                    </div>

                    <h3>You may speak now.</h3>
                    <p>{voiceMessage}</p>
                    <div
                        className={`metis-live-transcript${
                            speechTranscript ? "" : " is-empty"
                        }`}
                        aria-live="polite"
                        aria-atomic="true"
                    >
                        <strong>Live transcription</strong>
                        <span>
                            {speechTranscript ||
                                "Your words will appear here as you speak."}
                        </span>
                    </div>

                    <div className="metis-state-actions">
                        <button
                            className="metis-chat-button"
                            onClick={openChat}
                        >
                            Type instead
                        </button>
                        <button
                            className="metis-speak-button"
                            onClick={() => void startListening()}
                        >
                            <RotateCcw size={15} />
                            Try again
                        </button>
                    </div>
                </div>
            )}

            {chatOpen && (
                <section className="metis-chat-panel">
                    <header className="metis-chat-header">
                        <div className="metis-chat-brand">
                            <div className="metis-chat-avatar">
                                <img src="/metis/metis-avatar.png" alt="" />
                            </div>

                            <div>
                                <strong>Metis</strong>
                                <span>
                                    {mode === "thinking"
                                        ? "Thinking..."
                                        : mode === "listening"
                                          ? "Listening..."
                                          : mode === "presenting"
                                            ? "Recommendations ready"
                                            : "Your personal shopping assistant"}
                                </span>
                            </div>
                        </div>

                        <button
                            className="metis-panel-close"
                            onClick={returnToGreeting}
                            aria-label="Close chat"
                        >
                            <X size={19} />
                        </button>
                    </header>

                    <div className="metis-chat-messages">
                        {messages.map((message) => (
                            <div
                                key={message.id}
                                className={`metis-message ${
                                    message.role === "user"
                                        ? "metis-user-message"
                                        : "metis-assistant-message"
                                }`}
                            >
                                <div className="metis-message-bubble">
                                    {message.content}
                                </div>

                                {message.result?.requirements && (
                                    <div className="metis-requirement-tags">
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
                                            (item) => (
                                                <span key={item}>{item}</span>
                                            )
                                        )}
                                    </div>
                                )}

                                {message.result?.status === "success" &&
                                    message.result.recommendations.map(
                                        (product) => (
                                            <ProductCard
                                                key={product.product_id}
                                                product={product}
                                            />
                                        )
                                    )}

                                {message.result?.status === "success" &&
                                    message.result.validated_count === 0 && (
                                        <div className="metis-empty-result">
                                            <Package size={20} />
                                            No matching products were found.
                                        </div>
                                    )}
                            </div>
                        ))}

                        {loading && (
                            <div className="metis-thinking-message">
                                <span className="metis-thinking-dots" />
                                <span>Let me think...</span>
                            </div>
                        )}

                        <div ref={messageEndRef} />
                    </div>

                    {messages.length === 1 && mode === "chat" && (
                        <div className="metis-suggestions">
                            <span>Try asking</span>
                            {suggestions.map((suggestion) => (
                                <button
                                    key={suggestion}
                                    type="button"
                                    onClick={() =>
                                        void sendMessage(undefined, suggestion)
                                    }
                                    disabled={loading}
                                >
                                    {suggestion}
                                </button>
                            ))}
                        </div>
                    )}

                    {error && (
                        <div className="metis-chat-error">
                            {error}
                        </div>
                    )}

                    <form
                        className="metis-chat-composer"
                        onSubmit={(event) => void sendMessage(event)}
                    >
                        <textarea
                            value={input}
                            onChange={(event) =>
                                handleInputChange(event.target.value)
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

                        <div className="metis-composer-actions">
                            <button
                                type="button"
                                className={`metis-microphone-button${
                                    mode === "listening" ? " is-listening" : ""
                                }`}
                                onClick={() => void startListening()}
                                disabled={loading}
                                aria-label="Use voice input"
                                title="Speak"
                            >
                                <Mic size={19} />
                            </button>

                            <button
                                type="submit"
                                className="metis-send-button"
                                disabled={!input.trim() || loading}
                                aria-label="Send message"
                            >
                                <ArrowUp size={20} />
                            </button>
                        </div>
                    </form>
                </section>
            )}
        </div>
    );
}

export default MetisSalesperson;
