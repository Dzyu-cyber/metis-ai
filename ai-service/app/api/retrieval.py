from fastapi import APIRouter, HTTPException, Query

from app.schemas.requirements import ShoppingRequirements
from app.services.retrieval_service import retrieve_products

router = APIRouter()


@router.post("/test")
async def test_retrieval(
    requirements: ShoppingRequirements,
    top_k: int = Query(default=12, ge=1, le=50)
):
    try:
        products = await retrieve_products(
            requirements=requirements,
            top_k=top_k
        )

        return {
            "status": "success",
            "total_retrieved": len(products),
            "requirements": requirements.model_dump(),
            "products": products
        }

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )

    except Exception:
        import logging

        logging.exception("Product retrieval failed.")

        raise HTTPException(
            status_code=502,
            detail="Product retrieval failed. Check FastAPI logs."
        )
