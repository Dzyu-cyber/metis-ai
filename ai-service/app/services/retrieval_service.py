import math
import re

from app.schemas.requirements import ShoppingRequirements
from app.services.embedding_service import generate_query_embedding
from app.services.embedding_cache import get_all_products


PRODUCT_TYPE_ALIASES = {
    "laptop": {"laptop", "notebook"},
    "smartphone": {"smartphone", "phone", "mobile"},
    "headphones": {"headphones", "earphones", "earbuds"},
    "footwear": {
        "footwear",
        "shoe",
        "shoes",
        "sneaker",
        "sneakers",
        "running shoe",
        "running shoes",
        "running sneaker",
        "running sneakers",
        "casual shoe",
        "casual shoes",
        "formal shoe",
        "formal shoes",
    },
}

COLOR_TERMS = {
    "beige",
    "black",
    "blue",
    "brown",
    "cream",
    "gold",
    "green",
    "gray",
    "grey",
    "maroon",
    "navy",
    "orange",
    "pink",
    "purple",
    "red",
    "silver",
    "tan",
    "white",
    "yellow",
}
COLOR_QUALIFIERS = {
    "and",
    "color",
    "colored",
    "colour",
    "coloured",
    "or",
    "with",
}


def is_color_feature(feature: str) -> bool:
    tokens = set(re.findall(r"[a-z]+", feature.lower()))
    return bool(tokens) and tokens.issubset(
        COLOR_TERMS | COLOR_QUALIFIERS
    )


def contains_feature(document: str, feature: str) -> bool:
    document_tokens = re.findall(r"[a-z0-9]+", document.lower())
    feature_tokens = re.findall(r"[a-z0-9]+", feature.lower())

    if not feature_tokens:
        return True

    feature_length = len(feature_tokens)
    return any(
        document_tokens[index:index + feature_length] == feature_tokens
        for index in range(len(document_tokens) - feature_length + 1)
    )


def extract_product_type(document: str) -> str | None:
    match = re.search(
        r"^Product Type:\s*(.+)$",
        document,
        flags=re.IGNORECASE | re.MULTILINE
    )

    if not match:
        return None

    return match.group(1).strip().lower()


def matches_product_type(
    requested_category: str | None,
    actual_type: str | None
) -> bool:

    if not requested_category:
        return True

    requested = requested_category.strip().lower()

    # Broad catalogue categories should not be treated as product types.
    if requested in {"electronics", "fashion", "all"}:
        return True

    aliases = next(
        (
            product_type_aliases
            for product_type_aliases in PRODUCT_TYPE_ALIASES.values()
            if requested in product_type_aliases
        ),
        {requested},
    )

    if actual_type is None:
        return False

    return actual_type.lower() in aliases


def matches_required_features(
    document: str,
    required_features: list[str]
) -> bool:

    for feature in required_features:
        if not contains_feature(document, feature):
            return False

    return True


def matches_excluded_features(
    document: str,
    excluded_features: list[str]
) -> bool:

    for feature in excluded_features:
        if contains_feature(document, feature):
            return False

    return True


def build_search_query(
    requirements: ShoppingRequirements
) -> str:

    parts = []

    if requirements.category:
        parts.append(f"Product type: {requirements.category}")

    if requirements.use_cases:
        parts.append(
            "Intended uses: " + ", ".join(requirements.use_cases)
        )

    if requirements.required_features:
        parts.append(
            "Required features: "
            + ", ".join(requirements.required_features)
        )

    if requirements.preferred_features:
        parts.append(
            "Preferred features: "
            + ", ".join(requirements.preferred_features)
        )

    if requirements.excluded_features:
        parts.append(
            "Features to avoid: "
            + ", ".join(requirements.excluded_features)
        )

    if not parts:
        return requirements.original_request

    return ". ".join(parts)


def rank_closest_candidates(
    candidates: list[dict],
    requirements: ShoppingRequirements,
) -> list[dict]:
    def candidate_rank(candidate: dict) -> tuple:
        category = requirements.category
        category_mismatch = (
            category is not None
            and category.strip().lower() not in {"electronics", "fashion", "all"}
            and not matches_product_type(
                category,
                candidate.get("product_type"),
            )
        )

        price = candidate.get("price")
        budget_distance = 0.0
        if price is None and (
            requirements.budget_min is not None
            or requirements.budget_max is not None
        ):
            budget_distance = float("inf")
        elif price is not None:
            if (
                requirements.budget_max is not None
                and price > requirements.budget_max
            ):
                budget_distance = (
                    price - requirements.budget_max
                ) / max(requirements.budget_max, 1)
            elif (
                requirements.budget_min is not None
                and price < requirements.budget_min
            ):
                budget_distance = (
                    requirements.budget_min - price
                ) / max(requirements.budget_min, 1)

        document = candidate.get("document", "")
        missing_required_features = sum(
            not contains_feature(document, feature)
            for feature in requirements.required_features
        )

        return (
            category_mismatch,
            budget_distance,
            missing_required_features,
            -candidate.get("similarity_score", 0.0),
        )

    return sorted(candidates, key=candidate_rank)


def cosine_similarity(
    vector_a: list[float],
    vector_b: list[float]
) -> float:

    if len(vector_a) != len(vector_b):
        raise ValueError("Embedding dimensions do not match.")

    dot_product = sum(
        a * b for a, b in zip(vector_a, vector_b)
    )

    magnitude_a = math.sqrt(sum(a * a for a in vector_a))
    magnitude_b = math.sqrt(sum(b * b for b in vector_b))

    if magnitude_a == 0 or magnitude_b == 0:
        return 0.0

    return dot_product / (magnitude_a * magnitude_b)


async def retrieve_products(
    requirements: ShoppingRequirements,
    top_k: int = 12
) -> list[dict]:

    if top_k < 1 or top_k > 50:
        raise ValueError("top_k must be between 1 and 50.")

    products = get_all_products()

    if not products:
        return []

    search_query = build_search_query(requirements)

    if not search_query.strip():
        raise ValueError("No meaningful search requirements provided.")

    # Generate one embedding for the customer's request.
    query_embedding = await generate_query_embedding(search_query)

    candidates = []

    for product in products:

        metadata = product["metadata"]
        document = product["document"]

        price = metadata.get("price")
        stock = metadata.get("stock_quantity")

        # Hard filter: stock must be known and positive.
        if stock is None or stock <= 0:
            continue

        # Hard filter: price must be known when a budget is specified.
        if (
            requirements.budget_max is not None
            or requirements.budget_min is not None
        ) and price is None:
            continue

        if (
            requirements.budget_max is not None
            and price > requirements.budget_max
        ):
            continue

        if (
            requirements.budget_min is not None
            and price < requirements.budget_min
        ):
            continue

        # Hard filter: requested product type.
        actual_type = extract_product_type(document)

        if not matches_product_type(
            requirements.category,
            actual_type
        ):
            continue

        # Hard filter: mandatory features.
        if not matches_required_features(
            document,
            requirements.required_features
        ):
            continue

        # Hard filter: explicitly excluded features.
        if not matches_excluded_features(
            document,
            requirements.excluded_features
        ):
            continue

        similarity = cosine_similarity(
            query_embedding,
            product["embedding"]
        )

        candidates.append({
            "product_id": product["product_id"],
            "name": metadata.get("name"),
            "price": price,
            "stock_quantity": stock,
            "category": metadata.get("category"),
            "product_type": actual_type,
            "image_url": metadata.get("image_url"),
            "document": document,
            "similarity_score": round(similarity, 4)
        })

    candidates.sort(
        key=lambda item: item["similarity_score"],
        reverse=True
    )

    return candidates[:top_k]
