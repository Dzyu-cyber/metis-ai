from pydantic import BaseModel, Field


class ProductRecommendation(BaseModel):
    product_id: int
    reason: str
    strengths: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)


class CandidateSelection(BaseModel):
    recommendations: list[ProductRecommendation] = Field(
        default_factory=list
    )
    overall_note: str
