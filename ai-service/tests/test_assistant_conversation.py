import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from app.api.assistant import recommend_products
from app.schemas.requirements import (
    ConversationTurn,
    RequirementRequest,
    ShoppingRequirements,
)
from app.schemas.selection import CandidateSelection, ProductRecommendation
from app.services import gemini_service


class AssistantConversationTests(unittest.IsolatedAsyncioTestCase):
    async def test_follow_up_context_reaches_gemini(self):
        initial_requirements = ShoppingRequirements(
            original_request="Find me a laptop under ₹70,000 for programming.",
            category="laptop",
            budget_max=70000,
            currency="INR",
            use_cases=["programming"],
            clarification_needed=True,
            clarification_question="Any preference for RAM and storage?",
        )
        completed_requirements = ShoppingRequirements(
            original_request=initial_requirements.original_request,
            category="laptop",
            budget_max=70000,
            currency="INR",
            use_cases=["programming"],
            required_features=["16GB RAM", "1TB storage"],
        )
        history = [
            ConversationTurn(
                role="user",
                content=initial_requirements.original_request,
            ),
            ConversationTurn(
                role="assistant",
                content=initial_requirements.clarification_question,
            ),
        ]
        gemini_response = AsyncMock(
            side_effect=[
                SimpleNamespace(text=initial_requirements.model_dump_json()),
                SimpleNamespace(text=completed_requirements.model_dump_json()),
            ]
        )

        with patch.object(
            gemini_service.client.aio.models,
            "generate_content",
            gemini_response,
        ):
            first_turn = await gemini_service.extract_requirements(
                initial_requirements.original_request
            )
            second_turn = await gemini_service.extract_requirements(
                "16GB RAM, 1TB storage, any OS.",
                history,
                first_turn,
            )

        self.assertTrue(first_turn.clarification_needed)
        self.assertFalse(second_turn.clarification_needed)
        self.assertEqual(second_turn.category, "laptop")
        self.assertEqual(second_turn.budget_max, 70000)
        self.assertEqual(second_turn.use_cases, ["programming"])
        self.assertEqual(
            second_turn.required_features,
            ["16GB RAM", "1TB storage"],
        )

        follow_up_prompt = gemini_response.await_args_list[1].kwargs["contents"]
        self.assertIn(initial_requirements.original_request, follow_up_prompt)
        self.assertIn("Any preference for RAM and storage?", follow_up_prompt)
        self.assertIn("Previously extracted accumulated requirements", follow_up_prompt)
        self.assertIn("16GB RAM, 1TB storage, any OS.", follow_up_prompt)

    async def test_recommend_endpoint_passes_history_and_prior_requirements(self):
        prior_requirements = ShoppingRequirements(
            original_request="Find me a laptop under ₹70,000 for programming.",
            category="laptop",
            budget_max=70000,
            currency="INR",
            use_cases=["programming"],
            clarification_needed=True,
            clarification_question="Any preference for RAM and storage?",
        )
        history = [
            ConversationTurn(role="user", content=prior_requirements.original_request),
            ConversationTurn(
                role="assistant",
                content=prior_requirements.clarification_question,
            ),
        ]
        request = RequirementRequest(
            message="16GB RAM, 1TB storage, any OS.",
            conversation_history=history,
            previous_requirements=prior_requirements,
        )
        candidates = [{"product_id": 42, "name": "Catalogue laptop"}]
        extracted = prior_requirements.model_copy(
            update={
                "required_features": ["16GB RAM", "1TB storage"],
                "clarification_needed": False,
                "clarification_question": None,
            }
        )
        selection = CandidateSelection(
            recommendations=[
                ProductRecommendation(
                    product_id=42,
                    reason="Matches the accumulated laptop requirements.",
                )
            ],
            overall_note="Catalogue laptop is the best overall choice.",
        )

        with (
            patch(
                "app.api.assistant.extract_requirements",
                new_callable=AsyncMock,
                return_value=extracted,
            ) as extract,
            patch(
                "app.api.assistant.retrieve_products",
                new_callable=AsyncMock,
                return_value=candidates,
            ) as retrieve,
            patch(
                "app.api.assistant.select_candidate_products",
                new_callable=AsyncMock,
                return_value=selection,
            ) as select,
            patch(
                "app.api.assistant.spring_get",
                new_callable=AsyncMock,
                return_value={"products": []},
            ),
            patch(
                "app.api.assistant.validate_selection",
                return_value={
                    "validated_count": 1,
                    "rejected_count": 0,
                    "recommendations": [
                        {"product_id": 42, "name": "Catalogue laptop"}
                    ],
                    "rejected": [],
                    "overall_note": selection.overall_note,
                },
            ),
        ):
            response = await recommend_products(request)

        extract.assert_awaited_once_with(
            request.message,
            history,
            prior_requirements,
        )
        retrieve.assert_awaited_once_with(extracted, top_k=12)
        select.assert_awaited_once_with(
            extracted,
            candidates,
            closest_alternatives=False,
        )
        self.assertEqual(response["status"], "success")
        self.assertEqual(
            response["recommendations"][0]["product_id"],
            42,
        )
        self.assertFalse(response["requirements"]["clarification_needed"])
        self.assertIn("best overall", response["overall_note"])


if __name__ == "__main__":
    unittest.main()
