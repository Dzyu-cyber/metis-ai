import asyncio

from fastapi import APIRouter, HTTPException

from app.services.embedding_service import (
    generate_embeddings,
    generate_query_embedding
)

router = APIRouter()


@router.get("/test")
async def test_embeddings():

    documents = [
        "Dell laptop with Ryzen 5, 16GB RAM and 512GB SSD.",
        "Wireless headphones with active noise cancellation.",
        "Smartphone with excellent camera and long battery life."
    ]

    query = (
        "I need a laptop for programming and software development."
    )

    try:
        document_vectors = await generate_embeddings(documents)
        query_vector = await generate_query_embedding(query)

        return {
            "status": "success",
            "document_count": len(document_vectors),
            "query_dimensions": len(query_vector),
            "document_dimensions": [
                len(vector) for vector in document_vectors
            ],
            "query": query
        }

    except asyncio.TimeoutError:
        raise HTTPException(
            status_code=504,
            detail="Embedding request timed out."
        )

    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Failed to generate embeddings."
        )
