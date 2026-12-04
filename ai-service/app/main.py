from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.health import router as health_router
from app.api.catalog import router as catalog_router
from app.api.assistant import router as assistant_router
from app.api.recommendations import router as recommendations_router
from app.api.retrieval import router as retrieval_router
from app.api.selection import router as selection_router
from app.api import embeddings

from app.core.config import settings


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="AI shopping assistant service for Metis"
)


# Allow the React development frontend to communicate with FastAPI.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(health_router, prefix="/api/v1")
app.include_router(catalog_router, prefix="/api/v1")
app.include_router(assistant_router, prefix="/api/v1")
app.include_router(recommendations_router, prefix="/api/v1")

app.include_router(
    retrieval_router,
    prefix="/api/v1/retrieval",
    tags=["Product Retrieval"]
)

app.include_router(
    selection_router,
    prefix="/api/v1/selection",
    tags=["Candidate Selection"]
)

app.include_router(
    embeddings.router,
    prefix="/api/v1/embeddings",
    tags=["Embeddings"]
)


@app.get("/")
async def root():
    return {
        "message": "Welcome to Metis AI Service",
        "status": "running"
    }
