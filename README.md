# Metis

Metis is a full-stack commerce application with product discovery, customer accounts, cart and checkout flows, inventory administration, and an AI shopping assistant. The assistant carries a shopping conversation into one recommendation pipeline backed by the live Spring catalogue.

> **Release note:** online payment is currently a development simulator, not a live payment integration. Before publishing, rotate the database credential previously committed in Git history; see [Security and release readiness](docs/TECHNICAL_DOCUMENTATION.md#20-security-and-release-readiness).

## What it includes

- **Storefront:** searchable catalogue, product details, specifications, images, ratings and reviews.
- **Customer accounts:** JWT sign-in, profile, addresses, cart, wishlist and order history.
- **Operations:** product/category management, inventory adjustments, low-stock view and order status management.
- **Metis assistant:** multi-turn text chat and browser-based voice interaction, product recommendations, and explicit closest-in-stock alternatives when exact matches are unavailable.
- **Three services:** React + TypeScript frontend, Java/Spring Boot commerce API, and a Python/FastAPI recommendation service using Gemini.

## Architecture

```mermaid
flowchart LR
    U[Customer] --> FE[React storefront and Metis chat]
    FE -->|/api via Vite proxy| BE[Spring Boot commerce API]
    FE -->|/api/v1/assistant/recommend| AI[FastAPI AI service]
    AI -->|catalogue and current product data| BE
    BE --> DB[(PostgreSQL)]
    BE --> IMG[Cloudinary image storage]
    AI --> GEM[Gemini extraction, embeddings, selection]
    AI --> CACHE[(SQLite embedding cache)]
```

The normal chat calls `POST /api/v1/assistant/recommend`. It does not create a second voice recommendation system: speech recognition and speech synthesis run in the browser, and the transcript is submitted through the same chat request.

## Technology

| Area | Stack |
|---|---|
| Frontend | React 19, TypeScript 6, Vite 8, React Router 7, Axios |
| Commerce API | Java 21, Spring Boot 4.1.1, Spring Security, Spring Data JPA, PostgreSQL |
| AI service | Python, FastAPI, Pydantic Settings, Google GenAI SDK, SQLite cache |
| Media | Cloudinary for uploaded product images; WebM character animations are served from the frontend |

## Prerequisites

- Java 21 and PostgreSQL
- Node.js and npm versions compatible with Vite 8
- Python and pip
- A Gemini API key for the AI service
- Cloudinary credentials for product image uploads

## Run locally

The applications are started independently. Open one terminal per service.

### 1. Configure the Spring Boot API

Copy `backend/.env.example` to `backend/.env`, then set the PostgreSQL connection, a Base64-encoded JWT signing key, and Cloudinary credentials. The key must decode to at least 256 bits. The application reads `.env` relative to the `backend` working directory.

```powershell
cd backend
Copy-Item .env.example .env
.\mvnw.cmd spring-boot:run
```

The API listens on `http://localhost:8080`. `spring.jpa.hibernate.ddl-auto=update` updates the schema automatically; there are no versioned database migrations in the repository.

### 2. Configure and run the AI service

Copy `ai-service/.env.example` to `ai-service/.env` and set `GEMINI_API_KEY`. Keep the Spring URL pointed at the API from step 1.

```powershell
cd ai-service
Copy-Item .env.example .env
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

FastAPI health: `http://127.0.0.1:8001/api/v1/health`
Interactive API reference: `http://127.0.0.1:8001/docs`

The product embedding index is not built automatically. With both APIs running and a valid Gemini key, create or refresh it with:

```powershell
Invoke-RestMethod -Method Post http://127.0.0.1:8001/api/v1/catalog/index
```

Indexing sends changed catalogue documents to Gemini for embedding and stores vectors in the local SQLite cache. It may incur provider usage.

### 3. Run the frontend

Copy `frontend/.env.example` to `frontend/.env` if you need to change the defaults.

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). The default frontend API base `/api` is proxied to Spring Boot; the AI client defaults to `http://127.0.0.1:8001/api/v1`.

## How recommendations work

1. The assistant extracts accumulated requirements from the latest message, conversation turns and prior structured requirements.
2. If a material detail needs clarification, it asks in the same chat.
3. Otherwise, it embeds the query, filters cached products by known positive stock, budget, product type, mandatory features and exclusions, and ranks by semantic similarity.
4. Gemini selects and explains products only from the retrieved candidate set.
5. The service validates selected IDs and current prices, stock and product details against a fresh Spring catalogue response.
6. If exact retrieval is empty, the service progressively relaxes selected requirements and clearly labels the closest in-stock alternatives. Explicit exclusions and stock availability remain hard constraints.

Availability and fit depend on the catalogue data, its embedding index, Gemini and the browser. The service cannot guarantee a recommendation during upstream outages or when no eligible in-stock product exists.

## Voice interaction

Metis uses the browser's SpeechRecognition implementation and `window.speechSynthesis`; no paid speech provider or extra key is required. Microphone permission and browser support are required. Live/interim transcription appears in the widget, and the final transcript follows the same recommendation path as typed input. Voice history is held in frontend memory and is not persisted as a server-side conversation.

## Validation

Run the checks from each project directory:

```powershell
# frontend
npm run build
npm run lint

# backend
.\mvnw.cmd test

# AI service
python -m unittest discover -s tests -v
```

The technical manual records the validation results, endpoint inventory, configuration reference, data model, architecture and current limitations: [docs/TECHNICAL_DOCUMENTATION.md](docs/TECHNICAL_DOCUMENTATION.md).

## Security and deployment caveats

- The backend uses stateless Bearer JWT authentication, BCrypt password hashes and role checks. The browser stores its token in `localStorage`.
- FastAPI routes, including indexing and diagnostic routes, currently have no authentication or rate limiting; CORS is restricted to local development origins. Do not expose this service publicly without adding appropriate access controls, abuse limits, monitoring and production CORS configuration.
- The Spring `dev` profile exposes a local payment simulator. It is not a real gateway and keeps simulator state in memory.
- The AI embedding cache is generated local data and should not be committed.
- A database password in Git history matches the current local configuration. Treat it as compromised, rotate it, and invalidate the old value before any push or release. Do not publish until rotation is confirmed.

## Repository map

```text
backend/      Spring Boot commerce API
ai-service/   FastAPI recommendation service
frontend/     React storefront, assistant, and static assets
docs/         Technical manual
```
