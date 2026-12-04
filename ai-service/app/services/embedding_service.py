import asyncio

from google import genai
from google.genai import types

from app.core.config import settings


client = genai.Client(
    api_key=settings.gemini_api_key
)


async def generate_embeddings(
    texts: list[str]
) -> list[list[float]]:
    """Generate embeddings for product documents."""

    if not texts:
        return []

    response = await asyncio.wait_for(
        client.aio.models.embed_content(
            model=settings.embedding_model,
            contents=texts,
            config=types.EmbedContentConfig(
                task_type="RETRIEVAL_DOCUMENT",
                output_dimensionality=768
            )
        ),
        timeout=30
    )

    if not response.embeddings:
        raise RuntimeError("Gemini returned no document embeddings.")

    return [
        embedding.values
        for embedding in response.embeddings
    ]


async def generate_query_embedding(
    query: str
) -> list[float]:
    """Generate an embedding for a customer's requirements."""

    if not query.strip():
        raise ValueError("Query cannot be empty.")

    response = await asyncio.wait_for(
        client.aio.models.embed_content(
            model=settings.embedding_model,
            contents=query,
            config=types.EmbedContentConfig(
                task_type="RETRIEVAL_QUERY",
                output_dimensionality=768
            )
        ),
        timeout=30
    )

    if not response.embeddings:
        raise RuntimeError("Gemini returned no query embedding.")

    return response.embeddings[0].values
