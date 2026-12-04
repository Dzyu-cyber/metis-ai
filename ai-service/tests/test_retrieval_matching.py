import unittest
from unittest.mock import AsyncMock, patch

from app.api.assistant import (
    build_color_fallback_requirements,
    build_required_feature_fallback_requirements,
    build_budget_fallback_requirements,
    build_category_fallback_requirements,
    recommend_products,
)
from app.schemas.requirements import RequirementRequest, ShoppingRequirements
from app.schemas.selection import CandidateSelection, ProductRecommendation
from app.services.candidate_selection_service import add_closest_alternatives
from app.services import retrieval_service


class FootwearRetrievalTests(unittest.IsolatedAsyncioTestCase):
    async def test_shoes_match_catalogue_footwear_without_loosening_hard_filters(self):
        requirements = ShoppingRequirements(
            original_request=(
                "I need good shoes I can use casually, budget 10k "
                "and color preferably black."
            ),
            category="shoes",
            budget_max=10000,
            use_cases=["casual"],
            preferred_features=["black"],
        )
        products = [
            {
                "product_id": 29,
                "document": (
                    "Product: New Balance 574\n"
                    "Category: Fashion\n"
                    "Description: Heritage sneaker with suede-mesh upper.\n"
                    "Product Type: Footwear"
                ),
                "metadata": {
                    "name": "New Balance 574",
                    "category": "Fashion",
                    "price": 7700,
                    "stock_quantity": 8,
                },
                "embedding": [1.0, 0.0],
            },
            {
                "product_id": 19,
                "document": "Product Type: Footwear",
                "metadata": {
                    "name": "Skechers D'Lites 330",
                    "price": 10999,
                    "stock_quantity": 6,
                },
                "embedding": [1.0, 0.0],
            },
            {
                "product_id": 22,
                "document": "Product Type: Footwear",
                "metadata": {
                    "name": "Out of stock shoes",
                    "price": 8000,
                    "stock_quantity": 0,
                },
                "embedding": [1.0, 0.0],
            },
            {
                "product_id": 5,
                "document": "Product Type: Smartphone",
                "metadata": {
                    "name": "Phone",
                    "price": 5000,
                    "stock_quantity": 10,
                },
                "embedding": [1.0, 0.0],
            },
        ]

        with (
            patch.object(
                retrieval_service,
                "get_all_products",
                return_value=products,
            ),
            patch.object(
                retrieval_service,
                "generate_query_embedding",
                new_callable=AsyncMock,
                return_value=[1.0, 0.0],
            ) as embed_query,
        ):
            candidates = await retrieval_service.retrieve_products(
                requirements
            )

        self.assertEqual(
            [candidate["product_id"] for candidate in candidates],
            [29],
        )
        self.assertIn("Intended uses: casual", embed_query.await_args.args[0])
        self.assertIn(
            "Preferred features: black",
            embed_query.await_args.args[0],
        )

    def test_footwear_synonyms_match_canonical_product_type(self):
        for requested_type in (
            "footwear",
            "shoe",
            "shoes",
            "sneaker",
            "sneakers",
            "running shoes",
        ):
            with self.subTest(requested_type=requested_type):
                self.assertTrue(
                    retrieval_service.matches_product_type(
                        requested_type,
                        "Footwear",
                    )
                )

        self.assertFalse(
            retrieval_service.matches_product_type("shoes", "smartphone")
        )

    def test_color_feature_matching_uses_word_boundaries(self):
        self.assertFalse(
            retrieval_service.matches_required_features(
                "Lifestyle sneaker with layered mesh-suede panels.",
                ["red"],
            )
        )
        self.assertTrue(
            retrieval_service.matches_required_features(
                "Color: Red",
                ["red"],
            )
        )

    def test_closest_alternatives_include_three_real_candidates_when_available(self):
        selection = CandidateSelection(
            recommendations=[
                ProductRecommendation(
                    product_id=37,
                    reason="Closest match.",
                )
            ],
            overall_note="Best available option.",
        )
        requirements = ShoppingRequirements(
            original_request="Red running shoes",
            category="running shoes",
            preferred_features=["red"],
        )
        candidates = [
            {
                "product_id": product_id,
                "document": "Product Type: Footwear",
            }
            for product_id in (37, 22, 29)
        ]

        result = add_closest_alternatives(
            selection,
            requirements,
            candidates,
        )

        self.assertEqual(
            [item.product_id for item in result.recommendations],
            [37, 22, 29],
        )
        self.assertIn("red", result.recommendations[1].limitations[0])

    def test_only_color_requirements_are_softened_for_closest_alternatives(self):
        requirements = ShoppingRequirements(
            original_request="I want red running shoes that are waterproof.",
            category="running shoes",
            use_cases=["running"],
            required_features=["red", "waterproof"],
            preferred_features=["wide fit"],
        )

        fallback, relaxed_colors = build_color_fallback_requirements(
            requirements
        )

        self.assertEqual(relaxed_colors, ["red"])
        self.assertEqual(fallback.category, "running shoes")
        self.assertEqual(fallback.use_cases, ["running"])
        self.assertEqual(fallback.required_features, ["waterproof"])
        self.assertEqual(
            fallback.preferred_features,
            ["wide fit", "red"],
        )
        self.assertEqual(requirements.required_features, ["red", "waterproof"])
        self.assertTrue(retrieval_service.is_color_feature("red color"))
        self.assertFalse(retrieval_service.is_color_feature("red waterproof"))

    def test_feature_budget_and_category_fallbacks_are_progressive(self):
        requirements = ShoppingRequirements(
            original_request="Laptop for video editing with a wide screen.",
            category="laptop",
            budget_max=90000,
            currency="INR",
            use_cases=["video editing"],
            required_features=["wide screen"],
        )

        feature_fallback, features = (
            build_required_feature_fallback_requirements(requirements)
        )
        budget_fallback, budgets = build_budget_fallback_requirements(
            feature_fallback
        )
        category_fallback, categories = (
            build_category_fallback_requirements(budget_fallback)
        )

        self.assertEqual(features, ["wide screen"])
        self.assertEqual(feature_fallback.required_features, [])
        self.assertEqual(feature_fallback.preferred_features, ["wide screen"])
        self.assertEqual(feature_fallback.budget_max, 90000)
        self.assertEqual(budgets, ["maximum budget of INR 90,000"])
        self.assertIsNone(budget_fallback.budget_max)
        self.assertEqual(categories, ["product type laptop"])
        self.assertIsNone(category_fallback.category)
        self.assertIn("product type laptop", category_fallback.preferred_features)
        self.assertEqual(requirements.required_features, ["wide screen"])

    def test_closest_candidates_prioritize_type_budget_and_features(self):
        requirements = ShoppingRequirements(
            original_request="Laptop under 90k for video editing.",
            category="laptop",
            budget_max=90000,
            use_cases=["video editing"],
            required_features=["wide screen"],
        )
        candidates = [
            {
                "product_id": 1,
                "product_type": "Laptop",
                "price": 95000,
                "document": "Product Type: Laptop",
                "similarity_score": 0.99,
            },
            {
                "product_id": 2,
                "product_type": "Laptop",
                "price": 92000,
                "document": "Product Type: Laptop",
                "similarity_score": 0.5,
            },
            {
                "product_id": 3,
                "product_type": "Smartphone",
                "price": 70000,
                "document": "Product Type: Smartphone wide screen",
                "similarity_score": 1.0,
            },
        ]

        ranked = retrieval_service.rank_closest_candidates(
            candidates,
            requirements,
        )

        self.assertEqual(
            [candidate["product_id"] for candidate in ranked],
            [2, 1, 3],
        )

    async def test_empty_exact_search_retries_as_closest_color_alternatives(self):
        requirements = ShoppingRequirements(
            original_request="I want red running shoes.",
            category="running shoes",
            use_cases=["running"],
            required_features=["red"],
        )
        candidates = [
            {
                "product_id": 37,
                "name": "ASICS GT-2160",
                "document": "Product Type: Footwear",
                "metadata": {
                    "name": "ASICS GT-2160",
                    "price": 8800,
                    "stock_quantity": 7,
                },
                "embedding": [1.0, 0.0],
            }
        ]
        selection = CandidateSelection(
            recommendations=[
                ProductRecommendation(
                    product_id=37,
                    reason="Closest running shoe match from the catalogue.",
                )
            ],
            overall_note="ASICS GT-2160 is the closest available match.",
        )
        validation = {
            "validated_count": 1,
            "rejected_count": 0,
            "recommendations": [
                {"product_id": 37, "name": "ASICS GT-2160"}
            ],
            "rejected": [],
            "overall_note": selection.overall_note,
        }

        with (
            patch(
                "app.api.assistant.extract_requirements",
                new_callable=AsyncMock,
                return_value=requirements,
            ),
            patch(
                "app.api.assistant.retrieve_products",
                new_callable=AsyncMock,
                side_effect=[[], candidates],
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
                return_value=validation,
            ) as validate,
        ):
            response = await recommend_products(
                RequirementRequest(message="running shoes, unlimited budget")
            )

        fallback_requirements = select.await_args.args[0]
        self.assertEqual(retrieve.await_count, 2)
        select.assert_awaited_once_with(
            fallback_requirements,
            candidates,
            closest_alternatives=True,
            original_requirements=requirements,
        )
        self.assertEqual(fallback_requirements.required_features, [])
        self.assertEqual(fallback_requirements.preferred_features, ["red"])
        self.assertEqual(
            validate.call_args.args[0],
            fallback_requirements,
        )
        self.assertEqual(response["requirements"]["required_features"], ["red"])
        self.assertEqual(response["recommendations"][0]["product_id"], 37)
        self.assertIn("closest in-stock alternatives", response["overall_note"])

    async def test_wide_screen_requirement_falls_back_to_closest_laptops(self):
        requirements = ShoppingRequirements(
            original_request="Laptop under ₹90,000 for video editing.",
            category="laptop",
            budget_max=90000,
            currency="INR",
            use_cases=["video editing"],
            required_features=["wide screen"],
        )
        candidates = [
            {
                "product_id": 23,
                "name": "ASUS Vivobook S16",
                "product_type": "Laptop",
                "price": 76990,
                "stock_quantity": 5,
                "document": (
                    "Product Type: Laptop\n"
                    "Key Details: 16-inch WUXGA"
                ),
                "similarity_score": 0.82,
            }
        ]
        selection = CandidateSelection(
            recommendations=[
                ProductRecommendation(
                    product_id=23,
                    reason="A strong large-screen laptop for creative work.",
                )
            ],
            overall_note="ASUS Vivobook S16 is a close match.",
        )
        validation = {
            "validated_count": 1,
            "rejected_count": 0,
            "recommendations": [
                {"product_id": 23, "name": "ASUS Vivobook S16"}
            ],
            "rejected": [],
            "overall_note": selection.overall_note,
        }

        with (
            patch(
                "app.api.assistant.extract_requirements",
                new_callable=AsyncMock,
                return_value=requirements,
            ),
            patch(
                "app.api.assistant.retrieve_products",
                new_callable=AsyncMock,
                side_effect=[[], candidates],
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
                return_value=validation,
            ) as validate,
        ):
            response = await recommend_products(
                RequirementRequest(message="Wide-screen video editing laptop")
            )

        fallback_requirements = select.await_args.args[0]
        self.assertEqual(retrieve.await_count, 2)
        self.assertEqual(fallback_requirements.required_features, [])
        self.assertEqual(
            fallback_requirements.preferred_features,
            ["wide screen"],
        )
        self.assertEqual(
            select.await_args.kwargs["original_requirements"],
            requirements,
        )
        self.assertEqual(validate.call_args.args[0], fallback_requirements)
        self.assertEqual(response["requirements"]["required_features"], ["wide screen"])
        self.assertEqual(response["recommendations"][0]["product_id"], 23)
        self.assertIn("closest in-stock alternatives", response["overall_note"])
        self.assertIn("required feature wide screen", response["overall_note"])

    async def test_empty_selection_uses_ranked_catalogue_candidates(self):
        requirements = ShoppingRequirements(
            original_request="Laptop under 90k for editing.",
            category="laptop",
            budget_max=90000,
            use_cases=["editing"],
        )
        candidates = [
            {
                "product_id": 23,
                "name": "ASUS Vivobook S16",
                "product_type": "Laptop",
                "price": 76990,
                "stock_quantity": 5,
                "document": "Product Type: Laptop; 16-inch WUXGA",
                "similarity_score": 0.8,
            }
        ]
        selection = CandidateSelection(
            recommendations=[],
            overall_note="No exact selection was returned.",
        )
        empty_validation = {
            "validated_count": 0,
            "rejected_count": 0,
            "recommendations": [],
            "rejected": [],
            "overall_note": selection.overall_note,
        }
        successful_validation = {
            "validated_count": 1,
            "rejected_count": 0,
            "recommendations": [
                {"product_id": 23, "name": "ASUS Vivobook S16"}
            ],
            "rejected": [],
            "overall_note": "ASUS Vivobook S16 is the closest match.",
        }

        with (
            patch(
                "app.api.assistant.extract_requirements",
                new_callable=AsyncMock,
                return_value=requirements,
            ),
            patch(
                "app.api.assistant.retrieve_products",
                new_callable=AsyncMock,
                return_value=candidates,
            ),
            patch(
                "app.api.assistant.select_candidate_products",
                new_callable=AsyncMock,
                return_value=selection,
            ),
            patch(
                "app.api.assistant.spring_get",
                new_callable=AsyncMock,
                return_value={"products": []},
            ),
            patch(
                "app.api.assistant.validate_selection",
                side_effect=[empty_validation, successful_validation],
            ) as validate,
        ):
            response = await recommend_products(
                RequirementRequest(message="Laptop for editing")
            )

        self.assertEqual(validate.call_count, 2)
        self.assertEqual(response["validated_count"], 1)
        self.assertEqual(response["recommendations"][0]["product_id"], 23)
        self.assertIn("closest in-stock alternatives", response["overall_note"])

    async def test_budget_and_category_relax_only_after_feature_fallback(self):
        requirements = ShoppingRequirements(
            original_request="A laptop under INR 40,000.",
            category="laptop",
            budget_max=40000,
            currency="INR",
        )
        candidates = [
            {
                "product_id": 34,
                "name": "Acer Aspire 3",
                "product_type": "Laptop",
                "price": 42990,
                "stock_quantity": 4,
                "document": "Product Type: Laptop",
                "similarity_score": 0.7,
            }
        ]
        selection = CandidateSelection(
            recommendations=[
                ProductRecommendation(
                    product_id=34,
                    reason="Closest available laptop.",
                )
            ],
            overall_note="Acer Aspire 3 is close to your request.",
        )
        validation = {
            "validated_count": 1,
            "rejected_count": 0,
            "recommendations": [
                {"product_id": 34, "name": "Acer Aspire 3"}
            ],
            "rejected": [],
            "overall_note": selection.overall_note,
        }

        with (
            patch(
                "app.api.assistant.extract_requirements",
                new_callable=AsyncMock,
                return_value=requirements,
            ),
            patch(
                "app.api.assistant.retrieve_products",
                new_callable=AsyncMock,
                side_effect=[[], [], candidates],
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
                return_value=validation,
            ) as validate,
        ):
            response = await recommend_products(
                RequirementRequest(message="Laptop under INR 40,000")
            )

        self.assertEqual(retrieve.await_count, 3)
        fallback_requirements = select.await_args.args[0]
        self.assertIsNone(fallback_requirements.budget_max)
        self.assertIsNone(fallback_requirements.category)
        self.assertEqual(fallback_requirements.preferred_features, ["product type laptop"])
        self.assertEqual(validate.call_args.args[0], fallback_requirements)
        self.assertEqual(response["recommendations"][0]["product_id"], 34)
        self.assertIn("maximum budget of INR 40,000", response["overall_note"])
        self.assertIn("product type laptop", response["overall_note"])


if __name__ == "__main__":
    unittest.main()
