from pydantic import BaseModel, Field


class RecommendedProduct(BaseModel):
    product_id: int
    name: str
    description: str | None = None
    price: float
    stock_quantity: int
    category: str | None = None
    image_url: str | None = None

    match_score: float
    matched_preferences: list[str] = Field(default_factory=list)
    matched_use_cases: list[str] = Field(default_factory=list)
    reasons: list[str] = Field(default_factory=list)


class RecommendationResponse(BaseModel):
    total_candidates: int
    eligible_products: int
    recommendations: list[RecommendedProduct]
    message: str
