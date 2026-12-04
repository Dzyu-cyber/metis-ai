import hashlib
import logging

import httpx
from fastapi import APIRouter, HTTPException

from app.core.config import settings

from app.services.product_document_service import (
    build_product_document,
)

from app.services.embedding_service import (
    generate_embeddings,
)

from app.services.embedding_cache import (
    get_product_hashes,
    save_product,
    get_index_status,
)


router = APIRouter(prefix="/catalog", tags=["Catalogue"])


async def spring_get(path: str):
    url = f"{settings.spring_boot_base_url.rstrip('/')}{path}"

    try:
        async with httpx.AsyncClient(
            timeout=settings.spring_boot_timeout
        ) as client:
            response = await client.get(url)
            response.raise_for_status()
            return response.json()

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Spring Boot catalogue request timed out"
        )

    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Spring Boot returned HTTP {exc.response.status_code}"
        )

    except httpx.RequestError:
        raise HTTPException(
            status_code=503,
            detail="Cannot connect to the Spring Boot backend"
        )


@router.get("/products")
async def get_products():
    return await spring_get("/api/products")


@router.get("/products/{product_id}")
async def get_product(product_id: int):

    product = await spring_get(f"/api/products/{product_id}")

    specifications = await spring_get(
        f"/api/products/{product_id}/specifications"
    )

    return {
        "product": product,
        "specifications": specifications
    }


@router.get("/documents/test")
async def test_product_documents():

    try:
        catalogue = await spring_get(
            "/api/products/catalogue-with-specifications"
        )

        products = catalogue.get("products", [])

        if not isinstance(products, list):
            raise ValueError("Invalid products list")

        documents = []

        for entry in products:

            product = entry.get("product")
            specifications = entry.get("specifications", [])

            if not isinstance(product, dict):
                raise ValueError("Invalid product entry")

            if not isinstance(specifications, list):
                raise ValueError("Invalid specifications list")

            document = build_product_document(
                product,
                specifications
            )

            documents.append(document)

        return {
            "status": "success",
            "total_products": catalogue.get(
                "totalProducts",
                len(products)
            ),
            "total_documents": len(documents),
            "documents": documents
        }

    except HTTPException:
        raise

    except (ValueError, KeyError, TypeError):
        raise HTTPException(
            status_code=502,
            detail="Invalid bulk catalogue response."
        )


@router.post("/index")
async def index_catalogue():

    try:
        # Fetch the entire catalogue in one request.
        catalogue = await spring_get(
            "/api/products/catalogue-with-specifications"
        )

        products = catalogue.get("products", [])

        if not isinstance(products, list):
            raise ValueError("Invalid catalogue response")

        # Build searchable documents and content hashes.
        product_documents = []

        for entry in products:

            product_document = build_product_document(
                entry["product"],
                entry.get("specifications", [])
            )

            document = product_document["document"]

            content_hash = hashlib.sha256(
                document.encode("utf-8")
            ).hexdigest()

            product_documents.append({
                **product_document,
                "content_hash": content_hash
            })

        # Compare against previously indexed products.
        existing_hashes = get_product_hashes()

        changed_products = [
            item
            for item in product_documents
            if existing_hashes.get(item["product_id"])
            != item["content_hash"]
        ]

        # Generate embeddings only for changed documents.
        embeddings_by_id = {}

        batch_size = 50

        for start in range(0, len(changed_products), batch_size):

            batch = changed_products[start:start + batch_size]

            batch_embeddings = await generate_embeddings([
                item["document"] for item in batch
            ])

            if len(batch_embeddings) != len(batch):
                raise RuntimeError(
                    "Embedding count does not match product count."
                )

            for item, embedding in zip(batch, batch_embeddings):
                embeddings_by_id[item["product_id"]] = embedding

        # Save all products. Unchanged products retain their vectors.
        for item in product_documents:

            product_id = item["product_id"]

            save_product(
                product_id=product_id,
                document=item["document"],
                content_hash=item["content_hash"],
                metadata=item["metadata"],
                embedding=embeddings_by_id.get(product_id)
            )

        return {
            "status": "success",
            "catalogue_products": len(product_documents),
            "new_embeddings": len(changed_products),
            "unchanged_embeddings": (
                len(product_documents) - len(changed_products)
            ),
            "index": get_index_status()
        }

    except HTTPException:
        raise

    except Exception:
        logging.exception("Catalogue indexing failed.")

        raise HTTPException(
            status_code=502,
            detail="Catalogue indexing failed. Check FastAPI logs."
        )


@router.get("/index/status")
async def catalogue_index_status():
    return get_index_status()
