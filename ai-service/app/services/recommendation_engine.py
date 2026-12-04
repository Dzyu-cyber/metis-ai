import re

from app.schemas.requirements import ShoppingRequirements
from app.schemas.recommendations import (
    RecommendedProduct,
    RecommendationResponse,
)


CATEGORY_ALIASES = {
    "laptop": ["laptop", "notebook"],
    "smartphone": ["smartphone", "mobile phone", "phone"],
    "headphones": ["headphone", "headset", "earbuds", "earphone"],
    "footwear": ["footwear", "shoes", "shoe", "sneakers"],
}


def normalize(value: str) -> str:
    value = value.lower()

    # Normalize common storage and hardware units.
    value = re.sub(
        r"(\d+)\s*(gb|tb|mah|hz|w)\b",
        r"\1\2",
        value
    )

    value = re.sub(r"[^a-z0-9]+", " ", value)
    return " ".join(value.split())


def feature_tokens(feature: str) -> set[str]:
    ignored = {
        "at", "least", "minimum", "of", "with",
        "and", "preferably", "must", "have"
    }

    return {
        token
        for token in normalize(feature).split()
        if token not in ignored
    }


def product_text(product: dict, specifications: list[dict]) -> str:
    parts = [
        str(product.get("name") or ""),
        str(product.get("description") or ""),
        str(product.get("categoryName") or ""),
    ]

    for spec in specifications:
        parts.append(str(spec.get("specName") or ""))
        parts.append(str(spec.get("specValue") or ""))

    return normalize(" ".join(parts))


def category_matches(category: str | None, text: str) -> bool:
    if not category:
        return True

    normalized_category = normalize(category)

    aliases = CATEGORY_ALIASES.get(
        normalized_category,
        [normalized_category]
    )

    return any(
        normalize(alias) in text
        for alias in aliases
    )


def feature_matches(feature: str, text: str) -> bool:
    tokens = feature_tokens(feature)

    if not tokens:
        return True

    product_tokens = set(text.split())

    # All meaningful feature terms must be present.
    return tokens.issubset(product_tokens)


def score_product(
    requirements: ShoppingRequirements,
    product: dict,
    specifications: list[dict],
) -> RecommendedProduct | None:

    try:
        price = float(product["price"])
        stock = int(product.get("stockQuantity") or 0)
        product_id = int(product["id"])
    except (KeyError, TypeError, ValueError):
        return None

    # Hard constraint: product must be in stock.
    if stock <= 0:
        return None

    # Hard constraint: budget.
    if requirements.budget_min is not None:
        if price < requirements.budget_min:
            return None

    if requirements.budget_max is not None:
        if price > requirements.budget_max:
            return None

    text = product_text(product, specifications)

    # Hard constraint: category.
    if not category_matches(requirements.category, text):
        return None

    # Hard constraint: required features.
    for feature in requirements.required_features:
        if not feature_matches(feature, text):
            return None

    matched_preferences = [
        feature
        for feature in requirements.preferred_features
        if feature_matches(feature, text)
    ]

    matched_use_cases = [
        use_case
        for use_case in requirements.use_cases
        if feature_matches(use_case, text)
    ]

    # Ranking: preferences and use-case relevance.
    score = 50.0

    score += min(len(matched_preferences) * 15, 30)
    score += min(len(matched_use_cases) * 10, 20)

    score = min(score, 100.0)

    reasons = [
        f"Within your budget of {requirements.currency or ''} "
        f"{requirements.budget_max:,.0f}"
        if requirements.budget_max is not None
        else "Meets your budget constraints"
    ]

    reasons.extend(
        f"Matches your preference: {feature}"
        for feature in matched_preferences
    )

    reasons.extend(
        f"Relevant to your intended use: {use_case}"
        for use_case in matched_use_cases
    )

    return RecommendedProduct(
        product_id=product_id,
        name=product.get("name", "Unknown product"),
        description=product.get("description"),
        price=price,
        stock_quantity=stock,
        category=product.get("categoryName"),
        image_url=product.get("primaryImageUrl"),
        match_score=round(score, 2),
        matched_preferences=matched_preferences,
        matched_use_cases=matched_use_cases,
        reasons=reasons,
    )


def recommend_products(
    requirements: ShoppingRequirements,
    catalogue: list[dict],
    specifications_by_product: dict[int, list[dict]],
    limit: int = 5,
) -> RecommendationResponse:

    recommendations = []

    for product in catalogue:
        try:
            product_id = int(product["id"])
        except (KeyError, TypeError, ValueError):
            continue

        specifications = specifications_by_product.get(
            product_id, []
        )

        result = score_product(
            requirements,
            product,
            specifications
        )

        if result:
            recommendations.append(result)

    recommendations.sort(
        key=lambda item: (
            -item.match_score,
            item.price,
            item.product_id
        )
    )

    total_eligible = len(recommendations)

    if total_eligible == 0:
        message = (
            "No products currently satisfy all your mandatory "
            "requirements. Try relaxing a constraint."
        )
    else:
        message = (
            f"Found {total_eligible} eligible products. "
            f"Showing the top {min(limit, total_eligible)}."
        )

    return RecommendationResponse(
        total_candidates=len(catalogue),
        eligible_products=total_eligible,
        recommendations=recommendations[:limit],
        message=message,
    )
