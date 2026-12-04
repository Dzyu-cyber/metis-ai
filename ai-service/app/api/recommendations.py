import asyncio

import httpx
from fastapi import APIRouter, HTTPException

from app.core.config import settings
from app.schemas.requirements import ShoppingRequirements
from app.schemas.recommendations import RecommendationResponse
from app.services.recommendation_engine import recommend_products

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])


@router.post("", response_model=RecommendationResponse)
async def get_recommendations(requirements: ShoppingRequirements):

    if requirements.clarification_needed:
        raise HTTPException(
            status_code=400,
            detail="Customer requirements need clarification first."
        )

    if not requirements.category:
        raise HTTPException(
            status_code=400,
            detail="A product category is required."
        )

    base_url = settings.spring_boot_base_url.rstrip("/")
    timeout = settings.spring_boot_timeout

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:

            response = await client.get(
                f"{base_url}/api/products"
            )
            response.raise_for_status()

            catalogue = response.json()

            semaphore = asyncio.Semaphore(8)

            async def fetch_specifications(product_id: int):
                async with semaphore:
                    result = await client.get(
                        f"{base_url}/api/products/"
                        f"{product_id}/specifications"
                    )
                    result.raise_for_status()
                    return product_id, result.json()

            tasks = [
                fetch_specifications(int(product["id"]))
                for product in catalogue
                if product.get("id") is not None
            ]

            results = await asyncio.gather(*tasks)

            specifications_by_product = dict(results)

    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail=(
                "Spring Boot catalogue returned HTTP "
                f"{exc.response.status_code}"
            )
        )

    except httpx.RequestError:
        raise HTTPException(
            status_code=503,
            detail="Unable to retrieve the product catalogue."
        )

    except (ValueError, TypeError, KeyError):
        raise HTTPException(
            status_code=502,
            detail="Invalid product catalogue response."
        )

    return recommend_products(
        requirements=requirements,
        catalogue=catalogue,
        specifications_by_product=specifications_by_product,
        limit=5,
    )
