from typing import Literal

from pydantic import BaseModel, Field


class ShoppingRequirements(BaseModel):
    original_request: str

    category: str | None = None

    budget_min: float | None = None
    budget_max: float | None = None
    currency: str | None = None

    use_cases: list[str] = Field(default_factory=list)
    required_features: list[str] = Field(default_factory=list)
    preferred_features: list[str] = Field(default_factory=list)
    excluded_features: list[str] = Field(default_factory=list)

    clarification_needed: bool = False
    clarification_question: str | None = None


class ConversationTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class RequirementRequest(BaseModel):
    message: str = Field(min_length=3, max_length=2000)
    conversation_history: list[ConversationTurn] = Field(default_factory=list)
    previous_requirements: ShoppingRequirements | None = None
