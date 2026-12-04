import asyncio
import logging

from fastapi import APIRouter, HTTPException

from app.schemas.requirements import ShoppingRequirements
from app.services.retrieval_service import retrieve_products
from app.services.candidate_selection_service import (
    select_candidate_products
)
from app.services.validation_service import validate_selection
from app.api.catalog import spring_get


router = APIRouter()


@router.post("/test")
async def test_candidate_selection(
    requirements: ShoppingRequirements
):

    try:
        # Stage 1: Retrieve relevant candidates.
        candidates = await retrieve_products(
            requirements=requirements,
            top_k=12
        )

        if not candidates:
            return {
                "status": "success",
                "retrieved_candidates": 0,
                "validated_count": 0,
                "recommendations": [],
                "message": "No products matched the requirements."
            }

        # Stage 2: Gemini evaluates candidates.
        selection = await select_candidate_products(
            requirements=requirements,
            candidates=candidates
        )

        # Stage 3: Fetch current catalogue data.
        latest_catalogue = await spring_get(
            "/api/products/catalogue-with-specifications"
        )

        # Stage 4: Validate Gemini's selections.
        validation = validate_selection(
            requirements=requirements,
            selection=selection,
            retrieved_candidates=candidates,
            latest_catalogue=latest_catalogue
        )

        return {
            "status": "success",
            "retrieved_candidates": len(candidates),
            "validated_count": validation["validated_count"],
            "rejected_count": validation["rejected_count"],
            "recommendations": validation["recommendations"],
            "rejected": validation["rejected"],
            "overall_note": validation["overall_note"]
        }

    except asyncio.TimeoutError:
        raise HTTPException(
            status_code=504,
            detail="AI recommendation request timed out."
        )

    except HTTPException:
        raise

    except Exception:
        logging.exception("Candidate selection and validation failed.")

        raise HTTPException(
            status_code=502,
            detail="Candidate selection failed. Check FastAPI logs."
        )
