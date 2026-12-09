import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))

from grade_exam import grade


EXAM = {
    "exam_id": "hcia-mock-01",
    "title": "HCIA Mock Test",
    "questions": [
        {"id": "S1", "type": "single", "domain": "Layer 2", "points": 2},
        {"id": "M1", "type": "multi", "domain": "Layer 2", "points": 3},
        {"id": "B1", "type": "boolean", "domain": "Routing", "points": 2},
        {"id": "N1", "type": "numeric", "domain": "IPv4", "points": 5},
        {"id": "S2", "type": "single", "domain": "Routing", "points": 2},
    ],
}

KEY = {
    "exam_id": "hcia-mock-01",
    "answers": {
        "S1": {"answer": "B", "explanation": "Single-choice explanation."},
        "M1": {"answer": ["A", "C"], "explanation": "Multi-choice explanation."},
        "B1": {"answer": False, "explanation": "Boolean explanation."},
        "N1": {"answer": 64, "explanation": "Numeric explanation."},
        "S2": {"answer": "A", "explanation": "Routing explanation."},
    },
}


class GradeExamTests(unittest.TestCase):
    def test_all_question_types_score_and_multi_choice_is_order_independent(self):
        answers = {
            "S1": "b",
            "M1": ["C", "A"],
            "B1": False,
            "N1": 64,
            "S2": "A",
        }
        report = grade(EXAM, KEY, answers)
        self.assertEqual(report["earned_points"], 14)
        self.assertEqual(report["total_points"], 14)
        self.assertEqual(report["percentage"], 100.0)
        self.assertTrue(report["passed"])
        self.assertEqual(report["correct_count"], 5)

    def test_wrong_and_missing_answers_receive_zero_and_unknown_ids_are_reported(self):
        answers = {
            "S1": "A",
            "M1": ["A"],
            "B1": True,
            "UNKNOWN": "B",
        }
        report = grade(EXAM, KEY, answers)
        self.assertEqual(report["earned_points"], 0)
        self.assertEqual(report["incorrect_count"], 3)
        self.assertEqual(report["unanswered_count"], 2)
        self.assertEqual(report["unknown_question_ids"], ["UNKNOWN"])
        self.assertEqual(
            {item["id"] for item in report["wrong_questions"]},
            {"S1", "M1", "B1", "N1", "S2"},
        )

    def test_domain_analysis_counts_unanswered_questions_as_lost_points(self):
        answers = {"S1": "B", "B1": False, "S2": "A"}
        report = grade(EXAM, KEY, answers)
        domains = report["domain_analysis"]
        self.assertEqual(domains["Layer 2"]["earned_points"], 2)
        self.assertEqual(domains["Layer 2"]["total_points"], 5)
        self.assertEqual(domains["Layer 2"]["percentage"], 40.0)
        self.assertEqual(domains["IPv4"]["earned_points"], 0)
        self.assertIn("Layer 2", report["review_domains"])

    def test_exam_and_answer_key_ids_must_match(self):
        bad_key = dict(KEY)
        bad_key["exam_id"] = "another-exam"
        with self.assertRaises(ValueError):
            grade(EXAM, bad_key, {})

    def test_duplicate_question_ids_are_rejected(self):
        bad_exam = dict(EXAM)
        bad_exam["questions"] = EXAM["questions"] + [EXAM["questions"][0]]
        with self.assertRaises(ValueError):
            grade(bad_exam, KEY, {})

    def test_answer_key_must_cover_every_question_exactly(self):
        bad_key = {
            "exam_id": "hcia-mock-01",
            "answers": {"S1": {"answer": "B", "explanation": "only one"}},
        }
        with self.assertRaises(ValueError):
            grade(EXAM, bad_key, {})

    def test_duplicate_multi_select_options_are_not_accepted(self):
        report = grade(EXAM, KEY, {"M1": ["A", "A", "C"]})
        multi_result = next(x for x in report["question_results"] if x["id"] == "M1")
        self.assertFalse(multi_result["correct"])

    def test_boolean_is_not_accepted_as_a_numeric_answer(self):
        answers = {"N1": True}
        report = grade(EXAM, KEY, answers)
        self.assertEqual(report["earned_points"], 0)
        numeric_result = next(x for x in report["question_results"] if x["id"] == "N1")
        self.assertFalse(numeric_result["correct"])


if __name__ == "__main__":
    unittest.main()
