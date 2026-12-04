# Metis V1 Technical Documentation

This manual describes the repository as implemented. It distinguishes verified behavior from local-development assumptions and known release blockers. Configuration examples use placeholders only; never commit real environment files.

## 1. Purpose and scope

Metis is a retail storefront backed by a Spring Boot commerce API and a separate FastAPI shopping-recommendation service. The manual covers the application architecture, frontend workflows, HTTP APIs, data model, configuration, local operation, testing and release readiness.

The assistant's intended request path is the existing chat UI → FastAPI `/api/v1/assistant/recommend` → Spring catalogue API. Browser speech is an alternate input/output mode for that same chat path, not a separate recommendation implementation.

## 2. Product capabilities

| Area | Implemented behavior |
|---|---|
| Storefront | Home page, paginated/filterable product search, product details, specifications, images, ratings and reviews |
| Customer | Registration/login, profile/password management, saved addresses, cart, wishlist, checkout and order history |
| Administration | Product/category management, product images/specifications, inventory adjustments, low-stock view and order status changes |
| Metis | Multi-turn text chat, browser speech input/output, requirement clarification, catalogue-backed recommendations and closest-match disclosure |
| Payment | Cash on delivery and an online-checkout flow wired to a local development simulator; no live payment provider is configured |

Administrator access is granted through the stored `ADMIN` role; public registration creates `CUSTOMER` accounts.

## 3. System architecture

```mermaid
flowchart LR
    Browser[Browser: React app and Metis widget]
    Spring[Spring Boot REST API]
    Postgres[(PostgreSQL)]
    Cloudinary[Cloudinary]
    FastAPI[FastAPI recommendation API]
    Gemini[Gemini API]
    SQLite[(SQLite embedding cache)]

    Browser -->|Commerce calls, /api| Spring
    Browser -->|Assistant calls, /api/v1| FastAPI
    Spring --> Postgres
    Spring --> Cloudinary
    FastAPI -->|Catalogue reads and final validation| Spring
    FastAPI --> Gemini
    FastAPI --> SQLite
```

In development, Vite proxies `/api` requests to `http://localhost:8080`; Metis calls FastAPI directly at `http://127.0.0.1:8001/api/v1`. The AI service retrieves the catalogue from Spring and does not own product or stock records.

## 4. Repository layout and responsibility

| Path | Responsibility |
|---|---|
| `backend/` | Java/Spring Boot commerce API, persistence and authorization |
| `backend/src/main/java/com/metis/backend/config/` | Security and application configuration |
| `backend/src/main/java/com/metis/backend/controller/` | Spring REST controllers |
| `backend/src/main/java/com/metis/backend/dto/` | Validated request and response models |
| `backend/src/main/java/com/metis/backend/entity/` | JPA entities and domain enums |
| `backend/src/main/java/com/metis/backend/repository/` | Spring Data repositories and database queries |
| `backend/src/main/java/com/metis/backend/security/` | JWT request authentication filter |
| `backend/src/main/java/com/metis/backend/service/` | Commerce use cases, image, inventory and payment services |
| `backend/src/main/resources/application.properties` | Spring configuration and required environment-variable bindings |
| `backend/src/test/` | Spring application-context test |
| `ai-service/app/api/` | FastAPI routes for assistant, catalogue, retrieval, selection and embeddings |
| `ai-service/app/core/` | Environment-backed settings |
| `ai-service/app/schemas/` | Pydantic request, requirement, selection and response schemas |
| `ai-service/app/services/` | Gemini clients, catalogue documents, retrieval, cache and validation |
| `ai-service/data/` | Generated SQLite product-embedding cache; local runtime data, not a release artifact |
| `ai-service/tests/` | Unit tests for conversations and retrieval/fallback behavior |
| `frontend/src/api/` | Typed Axios clients for Spring and FastAPI |
| `frontend/src/components/` | Shared navigation, cards, buttons, footer and Metis widget |
| `frontend/src/context/` | Authentication, cart and wishlist state providers |
| `frontend/src/pages/` | Storefront, account, checkout, assistant and admin screens |
| `frontend/src/routes/` | Protected route boundary |
| `frontend/src/types/` | Shared frontend domain types |
| `frontend/public/metis/` | Character animation assets served as static files |
| `docs/` | Project technical documentation |

The frontend entry point is `frontend/src/main.tsx`; route composition and global providers are in `frontend/src/App.tsx`. The Spring entry point is `backend/src/main/java/com/metis/backend/BackendApplication.java`; the ASGI app is `ai-service/app/main.py`.

### Backend controller and service map

| Source file(s) | Responsibility |
|---|---|
| `AuthController`, `ProfileController` | Registration/login and current-user profile/password routes |
| `ProductController`, `CategoryController` | Catalogue, search, product/category CRUD and AI bulk catalogue response |
| `ProductSpecificationController`, `ProductImageController` | Product attribute and image endpoints |
| `ProductReviewController`, `ReviewController` | Product review listing/summary and owner-scoped review mutations |
| `CartController`, `WishlistController`, `AddressController` | Customer-owned shopping and address resources |
| `OrderController`, `OnlineCheckoutController` | COD checkout, online session creation, customer/admin order operations |
| `PaymentController`, `PaymentVerificationController`, `PaymentSimulatorController` | Payment session, verification and dev-only simulator actions |
| `InventoryController` | Admin stock movement, adjustments and low-stock queries |
| `AuthService`, `JwtService`, `CustomUserDetailsService` | Password authentication, token issuance/validation and user lookup |
| `ProductService`, `CategoryService`, `ProductSpecificationService`, `ProductSpecificationFilter` | Catalogue CRUD/search and product attributes |
| `ProductImageService`, `CloudinaryService` | Image upload, primary-image lifecycle and Cloudinary calls |
| `ProductReviewService`, `ProfileService`, `AddressService` | Review ownership and customer profile/address use cases |
| `CartService`, `WishlistService` | User-scoped cart and wishlist operations |
| `OrderService`, `InventoryService` | Transactional checkout, stock ledger, order lifecycle and stock reservation/release |
| `service/payment/PaymentService`, `service/payment/LocalPaymentGateway` | Idempotent payment attempts and local simulated payment provider |
| Repository classes | Database access for each corresponding entity; `ProductRepository` also contains product search/locking queries |

`dto/` contains the corresponding request/response records and classes: authentication/profile, product/category/specification/image, cart/wishlist/address, review, order/checkout/payment, and inventory DTOs. `entity/` contains the persisted domain types listed in Chapter 18. The configuration package defines `SecurityConfig`; the security package provides `JwtAuthenticationFilter`; `exception/` contains API exception handling.

### Frontend source map

| Source files | Responsibility |
|---|---|
| `App.tsx`, `main.tsx`, `App.css`, `index.css` | React bootstrap, providers, route tree and global styles |
| `components/Navbar.tsx`, `Footer.tsx` | Shared storefront frame |
| `components/ProductCard.tsx`, `WishlistButton.tsx` | Reusable catalogue card and wishlist action |
| `components/MetisSalesperson.tsx`, `MetisSalesperson.css` | Global assistant panel, messages, product cards, browser voice lifecycle and animations |
| `pages/HomePage.tsx` | Store landing page |
| `pages/ProductsPage.tsx`, `ProductDetailsPage.tsx` | Search results and product details/reviews |
| `pages/LoginPage.tsx`, `RegisterPage.tsx`, `AuthPages.css` | Account entry screens |
| `pages/AssistantPage.tsx`, `AssistantPage.css` | Dedicated assistant page reusing the assistant client |
| `pages/CartPage.tsx`, `CheckoutPage.tsx`, `WishlistPage.tsx` | Customer shopping and checkout flow |
| `pages/OrderHistoryPage.tsx`, `OrderDetailsPage.tsx`, `OrderConfirmationPage.tsx` | Customer order list and order outcomes |
| `pages/MyAccountPage.tsx` | Customer profile, addresses and account settings |
| `pages/PaymentSimulatorPage.tsx` | Development-only simulated payment UX |
| `pages/AdminDashboardPage.tsx`, `AdminProductsPage.tsx`, `AdminCategoriesPage.tsx`, `AdminOrdersPage.tsx`, `AdminInventoryPage.tsx` | Admin dashboard and management screens |
| `api/axios.ts`, `api/aiAssistantApi.ts` | Shared authenticated commerce client and separate FastAPI assistant client |
| `api/authApi.ts`, `profileApi.ts`, `addressApi.ts` | Authenticated account/profile/address operations |
| `api/productApi.ts`, `productDetailApi.ts`, `categoryApi.ts`, `productImageApi.ts`, `productSpecificationApi.ts` | Catalogue, details, reviews and product metadata |
| `api/cartApi.ts`, `wishlistApi.ts`, `orderApi.ts`, `paymentApi.ts`, `inventoryApi.ts` | Customer cart/wishlist/order/payment and admin inventory calls |
| `context/AuthContext.tsx`, `CartContext.tsx`, `WishlistContext.tsx` | Shared client-side user, cart and wishlist state |
| `routes/ProtectedRoute.tsx` | Authenticated and role-required route guard |
| `types/` | TypeScript models corresponding to the commerce API payloads |

Each screen's colocated CSS file controls page-specific styling. Static storefront imagery and icons are under `frontend/public/` and `frontend/src/assets/`; Metis animation files are under `frontend/public/metis/`.

### AI-service source map

| Source file(s) | Responsibility |
|---|---|
| `app/main.py` | FastAPI app, development CORS policy and router mounting |
| `app/core/config.py` | Pydantic Settings and required Gemini configuration |
| `app/api/assistant.py` | Conversation-aware requirement, recommendation and closest-match orchestration |
| `app/api/catalog.py` | Spring catalogue proxy, document test, indexing and index status |
| `app/api/recommendations.py` | Separate deterministic recommendation endpoint |
| `app/api/retrieval.py`, `selection.py`, `embeddings.py`, `health.py` | Diagnostic retrieval, selection, embedding and health routes |
| `app/schemas/requirements.py` | Conversation input and structured shopping requirements |
| `app/schemas/selection.py`, `recommendations.py` | AI candidate selection and deterministic response schemas |
| `app/services/gemini_service.py` | Context-aware Gemini requirement extraction |
| `app/services/embedding_service.py` | Gemini document and query embedding calls |
| `app/services/product_document_service.py` | Product/specification text and metadata normalization |
| `app/services/embedding_cache.py` | SQLite schema and embedding/cache reads and writes |
| `app/services/retrieval_service.py` | Query construction, hard filters, type aliases, cosine similarity and closest ranking |
| `app/services/candidate_selection_service.py` | Candidate-only Gemini selection and catalogue alternative completion |
| `app/services/validation_service.py` | Current Spring catalogue validation and response construction |
| `app/services/recommendation_engine.py` | Deterministic path used by `/api/v1/recommendations` |
| `tests/test_assistant_conversation.py` | Conversation carry-forward and recommendation request contract tests |
| `tests/test_retrieval_matching.py` | Type/filter, progressive fallback and closest-candidate behavior tests |

## 5. Technology and version baseline

| Component | Declared baseline |
|---|---|
| Frontend | React 19, TypeScript `~6.0.2`, Vite 8, React Router 7, Axios |
| Backend | Java 21, Spring Boot 4.1.1, Spring Security, Spring Data JPA, PostgreSQL JDBC |
| AI service | FastAPI, Pydantic Settings, `google-genai`, HTTPX, SQLite from Python's standard library |
| Media | Cloudinary Java SDK; static WebM and image assets under `frontend/public/` |

The AI `requirements.txt` does not pin package versions and there is no Python lockfile. Use a controlled dependency update process before relying on reproducible Python builds.

## 6. Frontend routes, components and state

`BrowserRouter` mounts the route tree and the global `MetisSalesperson` widget. Public pages include `/`, `/products`, `/products/:id`, `/assistant`, `/login` and `/register`. Customer pages (`/account`, `/cart`, `/wishlist`, `/checkout`, `/orders`, `/orders/:orderNumber`, `/account/orders/:orderNumber`, and payment simulator routes) are wrapped by `ProtectedRoute`. Admin pages under `/admin` require the `ADMIN` role. Unknown paths show a coming-soon fallback.

The `AuthProvider`, `CartProvider` and `WishlistProvider` wrap the application. Commerce requests use `frontend/src/api/axios.ts`; its request interceptor reads `metis_access_token` from browser `localStorage` and attaches a Bearer token. Feature-specific clients map to Spring endpoints. The separate `aiAssistantApi.ts` client calls `/assistant/recommend`, uses a 90-second timeout and reports endpoint/network errors to the chat.

Frontend state is client-side. Cart/wishlist are synchronized through their API clients; Metis messages and conversation requirements are held in the widget's React state and do not have a server-side conversation ID or persistence layer.

## 7. Metis chat and voice experience

`MetisSalesperson.tsx` owns both text and voice interactions and uses the same message list, product cards, input and recommendation client for either mode.

- Text is submitted through the normal chat handler. A new message cancels active speech and supersedes any previous interaction.
- A small set of casual greetings is answered locally with a short scripted Metis reply; shopping requests use the FastAPI recommendation endpoint.
- Voice uses browser `SpeechRecognition` or `webkitSpeechRecognition`, requests microphone permission through the browser, sets `en-IN`, displays interim/final transcription, and submits the final transcript through that same handler.
- Browser `speechSynthesis` reads the assistant's reply, preferring an Indian-English voice and falling back to other English voices. It reads the response summary and selected product names, prices, reasons and concise strengths/limitations, not raw JSON.
- Clarification replies are shown and spoken in the chat without fabricated product cards. Customer speech or typing can answer the clarification.
- Character states use the shipped greeting, idle, listening, thinking, speaking and presenting videos. Listening and presentation animations pause at their end; voice synthesis is independent of the presentation video.
- Speech is cancelled when a new message starts, the widget is dismissed or the component unmounts. Unsupported speech APIs or microphone failures are shown as recoverable chat messages.

Voice recognition and synthesis are browser-dependent. The widget does not upload audio to a speech provider, implement lip synchronization or persist transcripts on the server. Animation playback should be checked in the target browsers because video codec/autoplay support differs.

## 8. Backend modules and responsibilities

Spring controllers expose the REST API and delegate business behavior to services. Services coordinate repositories and related domain operations; DTOs isolate API payloads from JPA entities. JPA uses PostgreSQL. There are no Flyway/Liquibase migration files; Hibernate is configured with `ddl-auto=update`.

Major service areas are authentication/JWT, product and category catalogue, product specifications/images, cart, wishlist, profile and addresses, reviews, orders/checkout, payments and inventory movements. `ProductService` also exposes the combined catalogue-and-specifications response consumed by the AI service. Image uploads are handled by the product-image service and Cloudinary integration.

## 9. Authentication and authorization

`POST /api/auth/register` and `POST /api/auth/login` are public. Registration hashes passwords with BCrypt and assigns `CUSTOMER`. Login returns a signed Bearer JWT. Tokens are stateless and configured to expire after 86,400,000 ms (24 hours); the HMAC signing secret is Base64-decoded from `JWT_SECRET`.

Unauthenticated public access is explicitly allowed for `GET /api/products/**` and `GET /api/categories/**`, as well as registration/login. All other Spring requests require authentication. Product/category writes, product images/specifications, inventory, admin order listing and order status changes also require the `ADMIN` role through method security. Customer-specific services scope reads/writes to the authenticated user.

The React app stores its access token in `localStorage`. This is convenient for the current client but exposes tokens to successful same-origin script injection; production deployments should pair robust XSS prevention with an explicit token-storage/session strategy.

## 10. Catalogue, product details and media

Products reference a category and expose name, description, price, stock quantity, image URLs and specifications. Product search supports a keyword, category ID, minimum/maximum price, pagination and sorting. The combined catalogue endpoint returns:

```json
{
  "totalProducts": 1,
  "products": [
    {
      "product": { "id": 101, "name": "Example product" },
      "specifications": [
        { "specName": "Product Type", "specValue": "Laptop" }
      ]
    }
  ]
}
```

The abbreviated example only illustrates the wrapper; actual product records contain additional response fields. Product images can be listed publicly and are managed by admins. Product specifications are publicly readable and admin-managed. The AI document builder combines product name, category, description and specification lines to create searchable text; the current product price, stock and image are also stored as retrieval metadata.

## 11. Customer account, cart, wishlist and address flows

- Registration/login establish an authenticated account; profile and password endpoints operate on the current user.
- Each authenticated customer can manage saved addresses and designate a default address.
- Cart item create/update operations require a product ID and quantity of at least one; cart contents are scoped by the signed-in user.
- Wishlist operations add/remove catalogue product IDs for the current user.
- Product reviews have a 1–5 rating and a comment of at most 2,000 characters. Review changes/deletion are checked against the owner in the service layer.

The frontend's contexts provide UI state, while Spring remains authoritative for account-owned cart and wishlist data.

## 12. Checkout, order lifecycle and payments

Cash-on-delivery checkout creates an order from the server-side cart, locks products while checking stock, snapshots item names/prices and deducts stock through an inventory movement. The online checkout path reserves stock and requires an `Idempotency-Key`; it creates a `PaymentAttempt` and returns a checkout URL.

The configured `PaymentGateway` implementation is `LocalPaymentGateway`. It generates `SIM-...` references, stores pending results in process memory, and exposes a development-only simulator UI/API. The simulator is not Cashfree, Razorpay or another live payment provider. Its state is lost on backend restart. Payment verification marks successful simulator payments paid/confirmed; failed or expired attempts release reserved stock. Do not treat this implementation as suitable for production payments.

Order statuses follow guarded transitions: `PLACED → CONFIRMED → PROCESSING → SHIPPED → DELIVERED`, with eligible cancellation from earlier stages. Cancellation returns stock through inventory movements. Customer order queries are limited to the owning account; admin order queries require `ADMIN`.

## 13. Inventory and administration

Stock changes are recorded as `InventoryMovement` entries containing product ID/name snapshot, movement type, quantity delta, before/after stock, optional order reference/notes and timestamp. Inventory updates are transactional and reject negative resulting stock. Admin adjustment accepts `RESTOCK` or `ADMIN_ADJUSTMENT` with the applicable sign rules.

The low-stock endpoint accepts an optional threshold (default 5 from configuration, valid range 0–10,000). Admin screens expose movement history, per-product movement history, low-stock products, product/category CRUD, image/specification management and order transitions.

## 14. AI service architecture

The ASGI application in `ai-service/app/main.py` mounts the API routers under `/api/v1`. Pydantic models define shopping requirements, conversation turns and candidate selections. `gemini_service.py` extracts accumulated requirements; `embedding_service.py` requests query/product vectors; `embedding_cache.py` stores vectors and product documents in `data/metis_embeddings.sqlite3`.

The main assistant pipeline is:

```mermaid
sequenceDiagram
    participant UI as Metis chat
    participant AI as FastAPI assistant
    participant G as Gemini
    participant R as Retrieval/cache
    participant API as Spring catalogue

    UI->>AI: POST /api/v1/assistant/recommend
    AI->>G: Extract cumulative requirements
    G-->>AI: Structured requirements or clarification
    alt Clarification needed
        AI-->>UI: needs_clarification + message
    else Search can proceed
        AI->>G: Embed query
        AI->>R: Filter and rank indexed products
        R-->>AI: Candidate list
        AI->>G: Select and explain candidate IDs
        AI->>API: Fetch current catalogue for validation
        API-->>AI: Latest products/specifications
        AI-->>UI: Validated products + reasons/trade-offs
    end
```

`/api/v1/recommendations` is a separate deterministic recommendation-engine route. The frontend does not use it; it uses the conversation-aware `/assistant/recommend` route.

## 15. Requirement extraction, retrieval and fallback

The assistant request contains the latest message, optional prior `conversation_history`, and optional `previous_requirements`. The request message length is constrained to 3–2,000 characters. Gemini returns structured fields: original request, product category, optional minimum/maximum budget and currency, use cases, required/preferred/excluded features, plus optional clarification state/question.

Retrieval constructs a query from these fields and embeds it. It hard-filters products with unknown/nonpositive stock; unknown price when a budget is specified; prices outside a specified range; product-type mismatches; missing mandatory features; or explicitly excluded features. It then sorts remaining products by cosine similarity and returns up to 12 initially (up to 50 during fallback).

When exact retrieval returns no candidates, the assistant progressively:

1. Moves recognized color constraints from required to preferred.
2. Moves remaining required features to preferred.
3. Removes budget bounds.
4. Relaxes the hard product-type category into a search preference.

The results are ranked using the original customer requirements, and the response discloses which constraints were relaxed. Stock and explicit exclusions remain hard filters. Gemini may select only retrieved candidate IDs and is instructed not to invent specifications. The final validator checks selected IDs against retrieved candidates, then checks current product existence, positive stock, current price, product type, required features and exclusions using a freshly fetched Spring catalogue. If selection yields no valid items but candidates remain, the service uses ranked candidates and validates them.

The index is refreshed manually through `POST /api/v1/catalog/index`; changed documents are identified by SHA-256 content hashes and embedded in batches of 50. Indexing does not automatically remove rows for products deleted from Spring. Current-catalogue validation prevents recommending a missing or out-of-stock item, but stale cache rows can persist and should be removed/rebuilt as an operational maintenance task.

## 16. FastAPI API reference

Base path: `http://127.0.0.1:8001/api/v1`. The root `GET /` is outside that prefix.

### Customer-facing assistant and catalogue routes

| Method and path | Request | Behavior |
|---|---|---|
| `POST /assistant/recommend` | `RequirementRequest` | Main multi-turn extraction → retrieval → selection → validation pipeline |
| `POST /assistant/requirements` | `RequirementRequest` | Extract requirements only; does not recommend |
| `GET /catalog/products` | None | Proxy the Spring product list |
| `GET /catalog/products/{product_id}` | Integer path ID | Proxy one product and its specifications |
| `GET /catalog/index/status` | None | Return cache counts and last indexed timestamp |
| `POST /catalog/index` | None | Fetch catalogue, hash changed documents, generate/save embeddings |
| `GET /health` | None | Return service health, app name and configured environment |

Example assistant request:

```json
{
  "message": "I want a laptop for editing under 90000",
  "conversation_history": [],
  "previous_requirements": null
}
```

Successful responses include `status`, `message`, extracted `requirements`, candidate/validation counts, product `recommendations`, rejected selections and `overall_note`. A clarification response uses `status: "needs_clarification"`, includes the assistant question in `message`, and has an empty recommendation list.

Each returned product includes current catalogue fields (ID, name, description, price, stock, category and image URL) with AI reason, strengths and limitations. The UI links each product ID to `/products/{id}`.

### Diagnostic and alternate routes

| Method and path | Request/options | Behavior |
|---|---|---|
| `GET /` | None | Basic service-running response |
| `GET /catalog/documents/test` | None | Build and return searchable product documents from Spring catalogue |
| `POST /recommendations` | `ShoppingRequirements` | Separate deterministic recommendation engine; rejects missing category or clarification-needed requirements |
| `POST /retrieval/test` | `ShoppingRequirements`; `top_k` 1–50, default 12 | Return filtered/ordered cached candidates |
| `POST /selection/test` | `ShoppingRequirements` | Run retrieval, Gemini candidate selection and current-catalogue validation |
| `GET /embeddings/test` | None | Generate sample document/query embeddings and return dimensions |

FastAPI's generated OpenAPI documents are available at `/docs` and `/openapi.json`. The listed routes are currently unauthenticated; diagnostic and indexing endpoints must not be exposed publicly without protection.

## 17. Spring Boot REST API reference

Base URL: `http://localhost:8080`. All routes below are rooted at `/api`. Unless stated public, requests require a valid `Authorization: Bearer <token>` header. Request DTO validation failures are returned by Spring validation.

### Authentication and public catalogue

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/auth/register` | Public | Create a customer (`fullName`, `email`, `password`) |
| `POST` | `/auth/login` | Public | Authenticate with email/password; return JWT and user |
| `GET` | `/products` | Public | List product response records |
| `GET` | `/products/catalogue-with-specifications` | Public | Bulk product/specification wrapper for AI index/validation |
| `GET` | `/products/{id}` | Public | Read one product |
| `GET` | `/products/search` | Public | Search/filter/paginate products |
| `GET` | `/categories` | Public | List categories |
| `GET` | `/categories/{id}` | Public | Read one category |

Product search accepts optional `keyword`, `categoryId`, `minPrice`, `maxPrice`, `page` (default 0), `size` (default 10), `sortBy` (default `id`) and `direction` (default `asc`).

### Product/category administration and reviews

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` / `PUT` / `DELETE` | `/products` / `/products/{id}` | Admin | Create, update or delete products |
| `POST` / `DELETE` | `/categories` / `/categories/{id}` | Admin | Create/delete categories |
| `GET` | `/products/{productId}/specifications` | Public | List specifications |
| `POST` / `PUT` / `DELETE` | `/products/{productId}/specifications[/{id}]` | Admin | Create/update/delete specifications |
| `GET` | `/products/{productId}/images` | Public | List product images |
| `POST` / `PATCH` / `DELETE` | `/products/{productId}/images[/{imageId}[/primary]]` | Admin | Upload image (multipart `file`), set primary or delete |
| `GET` | `/products/{productId}/reviews` | Public | List reviews |
| `GET` | `/products/{productId}/reviews/summary` | Public | Read aggregate review summary |
| `POST` | `/products/{productId}/reviews` | Authenticated | Create a rating/comment review |
| `PUT` / `DELETE` | `/reviews/{reviewId}` | Authenticated | Update or delete the current user's review |

Product/category writes and product asset/specification mutations are admin-role guarded. Review mutations require a user account and are ownership-checked.

### Customer account and shopping

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` / `PUT` | `/users/me` | Authenticated | Read/update current profile |
| `PUT` | `/users/me/password` | Authenticated | Change current password |
| `GET` / `POST` | `/addresses` | Authenticated | List/create current user's addresses |
| `PUT` / `DELETE` | `/addresses/{addressId}` | Authenticated | Update/delete an owned address |
| `PATCH` | `/addresses/{addressId}/default` | Authenticated | Make an owned address the default |
| `GET` | `/cart` | Authenticated | Read current user's cart |
| `POST` | `/cart/items` | Authenticated | Add item using `productId` and positive `quantity` |
| `PUT` / `DELETE` | `/cart/items/{itemId}` | Authenticated | Update/remove an owned cart item |
| `DELETE` | `/cart` | Authenticated | Clear current cart |
| `GET` / `POST` | `/wishlist` / `/wishlist/{productId}` | Authenticated | Read/add current user's wishlist |
| `DELETE` | `/wishlist/{productId}` | Authenticated | Remove a wishlist item |

### Orders, payments and inventory

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/orders/checkout` | Authenticated | Place a cash-on-delivery order from current cart |
| `POST` | `/orders/checkout/online` | Authenticated | Create an online-payment order/session; requires `Idempotency-Key` |
| `GET` | `/orders` | Authenticated | List current user's orders |
| `GET` | `/orders/{orderNumber}` | Authenticated | Read an owned order |
| `GET` | `/orders/admin` | Admin | List all orders |
| `PATCH` | `/orders/admin/{orderNumber}/status` | Admin | Apply a permitted order-state transition |
| `POST` | `/payments/orders/{orderNumber}/session` | Authenticated | Create/reuse a payment session for an owned order |
| `POST` | `/payments/orders/{orderNumber}/verify` | Authenticated | Verify simulator payment and settle/release stock |
| `POST` | `/payment-simulator/{reference}/success` | Authenticated; `dev` profile only | Simulate payment success |
| `POST` | `/payment-simulator/{reference}/failure` | Authenticated; `dev` profile only | Simulate payment failure |
| `GET` | `/admin/inventory/movements` | Admin | List stock movement ledger |
| `GET` | `/admin/inventory/products/{productId}/movements` | Admin | List one product's movements |
| `POST` | `/admin/inventory/products/{productId}/adjustments` | Admin | Apply restock/admin adjustment |
| `GET` | `/admin/inventory/low-stock` | Admin | List products at/below optional threshold |

Online checkout accepts the shipping fields in `CheckoutRequest` and an idempotency header. It is still backed by the local simulator described in Chapter 12.

## 18. Data model and persistence

The primary relational store is PostgreSQL. Hibernate updates the schema at application startup (`ddl-auto=update`); there are no checked-in versioned migrations. Core persisted concepts are:

| Entity | Purpose and relationships |
|---|---|
| `AppUser` | Customer/admin identity, BCrypt password hash, role |
| `Address` | Saved customer address and default flag |
| `Cart`, `CartItem` | Per-user cart and product/quantity rows |
| `Category`, `Product` | Catalogue taxonomy and purchasable product/price/stock |
| `ProductSpecification`, `ProductImage` | Product attributes and Cloudinary-backed image metadata |
| `ProductReview` | Customer rating/comment tied to a product |
| `CustomerOrder`, `OrderItem` | Order state, address snapshot, total, and immutable item name/price/quantity snapshots |
| `PaymentAttempt` | Online payment provider/reference/idempotency/status record |
| `InventoryMovement` | Stock-change ledger with before/after quantities and optional order reference |

```mermaid
erDiagram
    APP_USER ||--o| CART : owns
    APP_USER ||--o{ ADDRESS : saves
    APP_USER ||--o{ WISHLIST_ITEM : owns
    APP_USER ||--o{ CUSTOMER_ORDER : places
    APP_USER ||--o{ PRODUCT_REVIEW : writes
    CATEGORY ||--o{ PRODUCT : classifies
    PRODUCT ||--o{ PRODUCT_SPECIFICATION : describes
    PRODUCT ||--o{ PRODUCT_IMAGE : displays
    PRODUCT ||--o{ PRODUCT_REVIEW : receives
    CART ||--o{ CART_ITEM : contains
    PRODUCT ||--o{ CART_ITEM : selected
    CUSTOMER_ORDER ||--|{ ORDER_ITEM : snapshots
    CUSTOMER_ORDER ||--o{ PAYMENT_ATTEMPT : paid_by
```

`OrderItem` and inventory movement history retain product identifiers and snapshots so order/ledger history is not dependent on live product rows. The AI service's SQLite cache is derived index data, not the source of truth; the Spring catalogue is authoritative during final recommendation validation.

## 19. Configuration and secrets

| Variable/property | Service | Required/default | Notes |
|---|---|---|---|
| `DB_URL` | Spring | Required | PostgreSQL JDBC URL |
| `DB_USERNAME`, `DB_PASSWORD` | Spring | Required | Database identity; local `.env` only |
| `JWT_SECRET` | Spring | Required | Base64 HMAC key; use at least 32 random bytes |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Spring | Required by configured properties | Product image storage credentials |
| `inventory.low-stock-threshold` | Spring | `5` | Default threshold; can be overridden by configuration |
| `GEMINI_API_KEY` | FastAPI | Required | Gemini access key; never put in frontend variables |
| `GEMINI_MODEL` | FastAPI | `gemini-3.8-flash` | Requirement extraction and candidate selection |
| `GEMINI_EMBEDDING_MODEL` | FastAPI | `gemini-embedding-001` | Product/query embedding model |
| `SPRING_BOOT_BASE_URL` | FastAPI | `http://localhost:8080` | Source of current catalogue data |
| `SPRING_BOOT_TIMEOUT` | FastAPI | `15.0` seconds | HTTP timeout for Spring requests |
| `VITE_API_BASE_URL` | Frontend | `/api` | Commerce API base; Vite proxies `/api` to port 8080 |
| `VITE_AI_API_BASE_URL` | Frontend | `http://127.0.0.1:8001/api/v1` | FastAPI base URL |

Templates are provided as `backend/.env.example`, `ai-service/.env.example` and `frontend/.env.example`. Copy a template to `.env`, replace placeholders locally, and keep the real file ignored. Spring imports `.env` relative to the backend working directory. FastAPI reads its `.env` relative to its working directory. Frontend variables prefixed `VITE_` are public build-time values and must never contain secrets.

## 20. Security and release readiness

### Controls observed

- BCrypt for stored passwords; stateless signed JWTs and role guards for Spring API authorization.
- Bean validation on important user/product/checkout inputs.
- Current product identity, stock and price validation before assistant recommendations are returned.
- Spring product assets, cart, addresses and orders use service-level ownership or admin checks.
- `.env` files are ignored; generated Python caches and the embedding database are excluded from source control.

### Findings and release blockers

1. **Credential in reachable Git history — critical release blocker.** A database password appears in earlier reachable `application.properties` history, and the current ignored local backend configuration contains a matching value. Treat the credential as compromised and likely active: rotate it at the database, update local/deployment configuration and invalidate the old value. Do not push/tag until the owner confirms rotation. This manual intentionally does not repeat the credential.
2. **FastAPI routes lack authentication and rate/cost limiting.** This includes the Gemini-backed assistant, embedding index, and diagnostic routes. The configured CORS allowlist is local-development only and is not an authentication boundary. Keep the service private until production access control, abuse protection, request limits, monitoring and environment-appropriate CORS are implemented.
3. **Development payment simulator.** The active payment provider is `LOCAL_SIMULATOR`, with in-memory payment results and dev-only simulator routes. No real payment provider or production-grade webhook verification is configured.
4. **Database schema lifecycle.** `ddl-auto=update` is convenient locally but is not a reviewed migration/rollback strategy. Introduce versioned migrations before production releases.
5. **Development logging/profile.** The active profile is `dev`, and `spring.jpa.show-sql=true` is configured. Review profile activation and SQL logging before production.
6. **Session and browser storage.** JWTs are kept in `localStorage`; Metis chat history is in memory only. Evaluate an XSS-resistant session strategy and privacy/retention requirements before production use.
7. **Observability/resilience.** The repository has no production deployment manifests, CI workflow, rate limiter, or verified backup/restore procedure. AI behavior depends on Gemini availability and an up-to-date cache; there is no local extraction fallback during provider outages.

Do not silently rewrite shared Git history to remove the credential. Coordinate credential invalidation first, then decide separately whether repository-history remediation is appropriate. Remote push and release tagging are intentionally withheld while credential rotation remains unconfirmed.

## 21. Local operation, validation and troubleshooting

### Setup and run

Use the three-terminal setup in the [README quick start](../README.md#run-locally). Start PostgreSQL, then Spring Boot, then FastAPI, then Vite. First-time AI setup requires a Gemini API key and a manual catalogue embedding index.

### Validation commands

| Project | Command (run from component directory) | Coverage |
|---|---|---|
| Frontend | `npm ci` | Install exact lockfile dependencies |
| Frontend | `npm run build` | TypeScript project build and Vite production bundle |
| Frontend | `npm run lint` | ESLint across the frontend |
| Backend | `.\mvnw.cmd test` | Maven test suite and Spring context test |
| AI service | `python -m unittest discover -s tests -v` | Conversation context, retrieval, filtering and closest-match fallback tests |

### Results from this worktree

| Check | Result |
|---|---|
| `npm run build` | Passed |
| ESLint on `MetisSalesperson.tsx` and `AssistantPage.tsx` | Passed |
| `npm run lint` | Fails on 11 errors and 2 warnings in unchanged context/admin/cart/product-detail files; see `AuthContext.tsx`, `CartContext.tsx`, `WishlistContext.tsx`, `AdminCategoriesPage.tsx`, `AdminInventoryPage.tsx`, `AdminProductsPage.tsx`, `CartPage.tsx`, `MyAccountPage.tsx` and `ProductDetailsPage.tsx` |
| `.\mvnw.cmd test` | Passed: 1 test, 0 failures/errors. The context test used an unreachable local PostgreSQL URL and disabled Hibernate schema updates, so it did not test a real database connection or modify the configured database. |
| `python -m unittest discover -s tests -v` | Passed: 13 tests |
| Manual chapter count/local Markdown links | Passed: 21 numbered chapters and local link targets resolved |
| FastAPI `/api/v1/health` | Passed after restart on `127.0.0.1:8001` |

No live end-to-end recommendation was confirmed in this validation. Recent logs from the previously running service show Gemini returning HTTP 503 for candidate selection, which the API surfaced as HTTP 502; provider-dependent recommendation success therefore remains unverified. The unit tests mock Gemini and do not establish provider availability.

The repository does not currently include frontend unit/E2E tests or a live integration test covering browser microphone, actual WebM playback, Gemini, Spring and PostgreSQL together. A local health check proves only that FastAPI is responding; it does not prove a complete recommendation transaction.

### Useful diagnostics

| Symptom | Check |
|---|---|
| Frontend cannot reach commerce API | Confirm Spring is listening on 8080; use the default Vite `/api` proxy or verify `VITE_API_BASE_URL` |
| Frontend cannot reach Metis | Confirm FastAPI is listening on 8001 and `VITE_AI_API_BASE_URL` includes `/api/v1`; check browser CORS/network console |
| FastAPI exits during startup | Confirm `GEMINI_API_KEY` exists in `ai-service/.env`; inspect config and traceback without logging secrets |
| No candidates or stale items in search | Check `GET /catalog/index/status`, run `POST /catalog/index`, inspect catalogue specifications and stock; remember deleted cache rows are not automatically purged |
| AI recommendation errors | Inspect FastAPI logs, Gemini quota/key/model configuration, Spring reachability and the latest catalogue endpoint |
| No spoken input/output | Use a browser implementing Web Speech APIs, allow microphone access, and check device permissions; text chat remains available |
| Backend startup/database errors | Verify PostgreSQL availability and `DB_URL`/credentials; run the backend from its directory so `.env` is resolved |
| Payment does not persist after restart | Expected for `LocalPaymentGateway`; it stores simulated outcomes in memory |

### Verified assets and release hygiene

The repository contains Metis WebM animation assets but no verified application screenshots. The standalone `frontend/public/test-greeting.html` character playback test page is not part of the production route tree and is removed as temporary debug material. The generated `ai-service/data/metis_embeddings.sqlite3` file is local cache data and must remain untracked.
