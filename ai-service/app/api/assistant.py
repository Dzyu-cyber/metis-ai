import asyncio
import logging

from fastapi import APIRouter, HTTPException

from app.schemas.requirements import (
    RequirementRequest,
    ShoppingRequirements,
)
from app.schemas.selection import CandidateSelection
from app.services.gemini_service import extract_requirements
from app.services.retrieval_service import (
    is_color_feature,
    rank_closest_candidates,
    retrieve_products,
)
from app.services.candidate_selection_service import (
    add_closest_alternatives,
    select_candidate_products,
)
from app.services.validation_service import validate_selection
from app.api.catalog import spring_get


router = APIRouter(prefix="/assistant", tags=["AI Assistant"])

logger = logging.getLogger(__name__)


def build_color_fallback_requirements(
    requirements: ShoppingRequirements,
) -> tuple[ShoppingRequirements, list[str]]:
    color_features = [
        feature
        for feature in requirements.required_features
        if is_color_feature(feature)
    ]

    if not color_features:
        return requirements, []

    retained_features = [
        feature
        for feature in requirements.required_features
        if not is_color_feature(feature)
    ]
    preferred_features = list(
        dict.fromkeys(
            [*requirements.preferred_features, *color_features]
        )
    )

    return (
        requirements.model_copy(
            update={
                "required_features": retained_features,
                "preferred_features": preferred_features,
            }
        ),
        color_features,
    )


def build_required_feature_fallback_requirements(
    requirements: ShoppingRequirements,
) -> tuple[ShoppingRequirements, list[str]]:
    features = requirements.required_features
    if not features:
        return requirements, []

    return (
        requirements.model_copy(
            update={
                "required_features": [],
                "preferred_features": list(
                    dict.fromkeys(
                        [*requirements.preferred_features, *features]
                    )
                ),
            }
        ),
        features,
    )


def build_budget_fallback_requirements(
    requirements: ShoppingRequirements,
) -> tuple[ShoppingRequirements, list[str]]:
    labels = []
    currency = requirements.currency or ""

    if requirements.budget_min is not None:
        labels.append(
            f"minimum budget of {currency} {requirements.budget_min:,.0f}"
        )
    if requirements.budget_max is not None:
        labels.append(
            f"maximum budget of {currency} {requirements.budget_max:,.0f}"
        )

    if not labels:
        return requirements, []

    return (
        requirements.model_copy(
            update={"budget_min": None, "budget_max": None}
        ),
        labels,
    )


def build_category_fallback_requirements(
    requirements: ShoppingRequirements,
) -> tuple[ShoppingRequirements, list[str]]:
    category = requirements.category
    if not category:
        return requirements, []

    return (
        requirements.model_copy(
            update={
                "category": None,
                "preferred_features": list(
                    dict.fromkeys(
                        [
                            *requirements.preferred_features,
                            f"product type {category}",
                        ]
                    )
                ),
            }
        ),
        [f"product type {category}"],
    )


def build_closest_alternatives_note(
    existing_note: str,
    relaxed_constraints: list[str],
) -> str:
    if relaxed_constraints:
        relaxed = ", ".join(relaxed_constraints)
        prefix = (
            "I couldn't find an exact match. These are the closest "
            f"in-stock alternatives; I relaxed: {relaxed}."
        )
    else:
        prefix = (
            "I couldn't confirm an exact recommendation, so these are the "
            "closest in-stock alternatives."
        )

    return f"{prefix} {existing_note}".strip()


@router.post("/requirements", response_model=ShoppingRequirements)
async def analyze_requirements(request: RequirementRequest):
    """Extract structured shopping requirements from a message."""

    try:
        return await extract_requirements(
            request.message,
            request.conversation_history,
            request.previous_requirements,
        )

    except TimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc))

    except Exception as exc:
        logger.exception("Gemini requirement extraction failed")
        raise HTTPException(
            status_code=502,
            detail=f"Gemini request failed: {type(exc).__name__}: {str(exc)}",
        )


@router.post("/recommend")
async def recommend_products(request: RequirementRequest):
    """
    Complete Metis recommendation pipeline:
    requirement extraction -> retrieval -> candidate selection -> validation.
    """

    try:
        # 1. Extract shopping requirements.
        requirements = await extract_requirements(
            request.message,
            request.conversation_history,
            request.previous_requirements,
        )

        # 2. Return early if clarification is required.
        if requirements.clarification_needed:
            return {
                "status": "needs_clarification",
                "message": requirements.clarification_question,
                "requirements": requirements.model_dump(),
                "retrieved_candidates": 0,
                "validated_count": 0,
                "recommendations": [],
            }

        # 3. Retrieve relevant products using semantic search and filters.
        selection_requirements = requirements
        relaxed_constraints: list[str] = []
        candidates = await retrieve_products(requirements, top_k=12)

        if not candidates:
            fallback_requirements, color_features = (
                build_color_fallback_requirements(selection_requirements)
            )
            if color_features:
                selection_requirements = fallback_requirements
                relaxed_constraints.extend(
                    f"color {feature}" for feature in color_features
                )
                candidates = await retrieve_products(
                    selection_requirements,
                    top_k=50,
                )

        if not candidates:
            fallback_requirements, required_features = (
                build_required_feature_fallback_requirements(
                    selection_requirements
                )
            )
            if required_features:
                selection_requirements = fallback_requirements
                relaxed_constraints.extend(
                    f"required feature {feature}"
                    for feature in required_features
                )
                candidates = await retrieve_products(
                    selection_requirements,
                    top_k=50,
                )

        if not candidates:
            fallback_requirements, budget_constraints = (
                build_budget_fallback_requirements(selection_requirements)
            )
            if budget_constraints:
                selection_requirements = fallback_requirements
                relaxed_constraints.extend(budget_constraints)
                candidates = await retrieve_products(
                    selection_requirements,
                    top_k=50,
                )

        if not candidates:
            fallback_requirements, category_constraints = (
                build_category_fallback_requirements(
                    selection_requirements
                )
            )
            if category_constraints:
                selection_requirements = fallback_requirements
                relaxed_constraints.extend(category_constraints)
                candidates = await retrieve_products(
                    selection_requirements,
                    top_k=50,
                )

        if relaxed_constraints and candidates:
            candidates = rank_closest_candidates(
                candidates,
                requirements,
            )

        if not candidates:
            return {
                "status": "success",
                "message": "No products matched your requirements.",
                "requirements": requirements.model_dump(),
                "retrieved_candidates": 0,
                "validated_count": 0,
                "rejected_count": 0,
                "recommendations": [],
                "rejected": [],
                "overall_note": (
                    "No available products matched the supplied requirements."
                ),
            }

        # 4. Ask Gemini to select and explain suitable candidates.
        if relaxed_constraints:
            selection = await select_candidate_products(
                selection_requirements,
                candidates,
                closest_alternatives=True,
                original_requirements=requirements,
            )
        else:
            selection = await select_candidate_products(
                selection_requirements,
                candidates,
                closest_alternatives=False,
            )

        # 5. Fetch the latest catalogue for final validation.
        latest_catalogue = await spring_get(
            "/api/products/catalogue-with-specifications"
        )

        # 6. Validate recommendations against current catalogue data.
        validation = validate_selection(
            selection_requirements,
            selection,
            candidates,
            latest_catalogue,
        )
        overall_note = validation["overall_note"]
        used_ranked_fallback = False

        if validation["validated_count"] == 0 and candidates:
            fallback_selection = add_closest_alternatives(
                CandidateSelection(
                    recommendations=[],
                    overall_note="Closest available catalogue alternatives.",
                ),
                selection_requirements,
                candidates,
            )
            validation = validate_selection(
                selection_requirements,
                fallback_selection,
                candidates,
                latest_catalogue,
            )
            overall_note = validation["overall_note"]
            used_ranked_fallback = validation["validated_count"] > 0

        if relaxed_constraints or used_ranked_fallback:
            overall_note = build_closest_alternatives_note(
                overall_note,
                relaxed_constraints,
            )

        # 7. Return the unified response.
        return {
            "status": "success",
            "message": "Product recommendations generated successfully.",
            "requirements": requirements.model_dump(),
            "retrieved_candidates": len(candidates),
            "validated_count": validation["validated_count"],
            "rejected_count": validation["rejected_count"],
            "recommendations": validation["recommendations"],
            "rejected": validation["rejected"],
            "overall_note": overall_note,
        }

    except TimeoutError as exc:
        logger.warning("Recommendation pipeline timed out: %s", exc)
        raise HTTPException(
            status_code=504,
            detail=str(exc),
        )

    except asyncio.TimeoutError:
        logger.warning("Recommendation pipeline timed out")
        raise HTTPException(
            status_code=504,
            detail="The recommendation pipeline timed out.",
        )

    except HTTPException:
        raise

    except Exception as exc:
        logger.exception("Product recommendation pipeline failed")
        raise HTTPException(
            status_code=502,
            detail=(
                f"Recommendation pipeline failed: "
                f"{type(exc).__name__}: {str(exc)}"
            ),
        )
