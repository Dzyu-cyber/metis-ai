from app.schemas.requirements import ShoppingRequirements
from app.schemas.selection import CandidateSelection
from app.services.product_document_service import build_product_document
from app.services.retrieval_service import (
    extract_product_type,
    matches_product_type,
    matches_required_features,
    matches_excluded_features,
)


def validate_selection(
    requirements: ShoppingRequirements,
    selection: CandidateSelection,
    retrieved_candidates: list[dict],
    latest_catalogue: dict
) -> dict:

    candidate_ids = {
        item["product_id"]
        for item in retrieved_candidates
    }

    # Build a fresh catalogue lookup using current product data.
    current_products = {}

    for entry in latest_catalogue.get("products", []):

        product = entry.get("product")
        specifications = entry.get("specifications", [])

        if not isinstance(product, dict):
            continue

        product_id = product.get("id")

        if product_id is None:
            continue

        document_data = build_product_document(
            product,
            specifications
        )

        current_products[product_id] = {
            "product": product,
            "document": document_data["document"],
            "metadata": document_data["metadata"]
        }

    validated = []
    rejected = []
    seen_ids = set()

    recommendations = selection.recommendations

    if len(recommendations) > 5:
        recommendations = recommendations[:5]

    for recommendation in recommendations:

        product_id = recommendation.product_id

        # Reject duplicates.
        if product_id in seen_ids:
            rejected.append({
                "product_id": product_id,
                "reason": "Duplicate product selection."
            })
            continue

        seen_ids.add(product_id)

        # Only retrieved candidates may be selected.
        if product_id not in candidate_ids:
            rejected.append({
                "product_id": product_id,
                "reason": "Product was not in the retrieved candidates."
            })
            continue

        current = current_products.get(product_id)

        if current is None:
            rejected.append({
                "product_id": product_id,
                "reason": "Product no longer exists in the catalogue."
            })
            continue

        product = current["product"]
        document = current["document"]

        price = product.get("price")
        stock = product.get("stockQuantity")

        # Current stock validation.
        if stock is None or stock <= 0:
            rejected.append({
                "product_id": product_id,
                "reason": "Product is currently out of stock."
            })
            continue

        # Current price validation.
        if price is None:
            rejected.append({
                "product_id": product_id,
                "reason": "Current product price is unavailable."
            })
            continue

        if (
            requirements.budget_max is not None
            and price > requirements.budget_max
        ):
            rejected.append({
                "product_id": product_id,
                "reason": "Product exceeds the customer's maximum budget."
            })
            continue

        if (
            requirements.budget_min is not None
            and price < requirements.budget_min
        ):
            rejected.append({
                "product_id": product_id,
                "reason": "Product is below the customer's minimum budget."
            })
            continue

        actual_type = extract_product_type(document)

        if not matches_product_type(
            requirements.category,
            actual_type
        ):
            rejected.append({
                "product_id": product_id,
                "reason": "Product does not match the requested product type."
            })
            continue

        if not matches_required_features(
            document,
            requirements.required_features
        ):
            rejected.append({
                "product_id": product_id,
                "reason": "Product does not satisfy all mandatory features."
            })
            continue

        if not matches_excluded_features(
            document,
            requirements.excluded_features
        ):
            rejected.append({
                "product_id": product_id,
                "reason": "Product contains an excluded feature."
            })
            continue

        # Use actual catalogue data for product details.
        validated.append({
            "product_id": product_id,
            "name": product.get("name"),
            "description": product.get("description"),
            "price": price,
            "stock_quantity": stock,
            "category": product.get("categoryName"),
            "image_url": product.get("primaryImageUrl"),
            "reason": recommendation.reason,
            "strengths": recommendation.strengths,
            "limitations": recommendation.limitations
        })

    return {
        "validated_count": len(validated),
        "rejected_count": len(rejected),
        "recommendations": validated,
        "rejected": rejected,
        "overall_note": selection.overall_note
    }
