def build_product_document(
    product: dict,
    specifications: list[dict]
) -> dict:
    """
    Convert a catalogue product into a searchable document
    with metadata for retrieval and validation.
    """

    product_id = product["id"]

    name = product.get("name", "Unknown Product")
    description = product.get("description") or ""
    category = product.get("categoryName") or "Uncategorized"

    price = product.get("price")
    stock = product.get("stockQuantity")
    image_url = product.get("primaryImageUrl")

    specification_lines = []

    for spec in specifications:
        spec_name = spec.get("specName")
        spec_value = spec.get("specValue")

        if spec_name and spec_value:
            specification_lines.append(
                f"{spec_name}: {spec_value}"
            )

    specification_text = "\n".join(specification_lines)

    document = f"""
Product: {name}
Category: {category}

Description:
{description}

Specifications:
{specification_text}
""".strip()

    return {
        "product_id": product_id,
        "document": document,
        "metadata": {
            "name": name,
            "category": category,
            "price": price,
            "stock_quantity": stock,
            "image_url": image_url
        }
    }


def extract_products(payload) -> list[dict]:
    """
    Support common Spring Boot catalogue response formats.
    """

    if isinstance(payload, list):
        return payload

    if isinstance(payload, dict):
        for key in ("content", "products", "items", "data"):
            value = payload.get(key)

            if isinstance(value, list):
                return value

    raise ValueError(
        "Unexpected product catalogue response format."
    )


def extract_specifications(payload) -> list[dict]:
    """
    Extract specifications from a list or common wrapper.
    """

    if isinstance(payload, list):
        return payload

    if isinstance(payload, dict):
        for key in ("content", "specifications", "items", "data"):
            value = payload.get(key)

            if isinstance(value, list):
                return value

    raise ValueError(
        "Unexpected product specifications response format."
    )
