import json
import unittest
from collections import Counter
from pathlib import Path
import sys


HCIA_ROOT = Path(__file__).resolve().parents[1]
EXAMS_ROOT = HCIA_ROOT / "exams"
sys.path.insert(0, str(HCIA_ROOT / "tools"))

from grade_exam import grade


def load_json(path):
    with path.open("r", encoding="utf-8") as file:
        return json.load(file)


class MockExamDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exam = load_json(EXAMS_ROOT / "01-模拟考试-questions.json")
        cls.answer_key = load_json(EXAMS_ROOT / "01-模拟考试-answer-key.json")
        cls.paper = (EXAMS_ROOT / "01-模拟考试-试卷.md").read_text(encoding="utf-8")

    def test_exam_has_42_unique_questions_and_100_points(self):
        questions = self.exam["questions"]
        ids = [question["id"] for question in questions]
        self.assertEqual(len(questions), 42)
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(sum(question["points"] for question in questions), 100)
        self.assertEqual(
            Counter(question["type"] for question in questions),
            {"single": 20, "multi": 10, "boolean": 10, "numeric": 2},
        )

    def test_answer_key_covers_every_question_and_contains_explanations(self):
        question_ids = {question["id"] for question in self.exam["questions"]}
        answers = self.answer_key["answers"]
        self.assertEqual(self.exam["exam_id"], self.answer_key["exam_id"])
        self.assertEqual(set(answers), question_ids)
        for question in self.exam["questions"]:
            entry = answers[question["id"]]
            self.assertIn("answer", entry)
            self.assertTrue(entry.get("explanation", "").strip())

    def test_answer_key_choices_exist_in_each_question_option_set(self):
        for question in self.exam["questions"]:
            answer = self.answer_key["answers"][question["id"]]["answer"]
            options = set(question.get("options", {}))
            if question["type"] == "single":
                self.assertIn(answer, options)
            elif question["type"] == "multi":
                self.assertTrue(set(answer).issubset(options))

    def test_full_answer_key_scores_100_and_empty_submission_scores_zero(self):
        answers = {
            question_id: entry["answer"]
            for question_id, entry in self.answer_key["answers"].items()
        }
        full_report = grade(self.exam, self.answer_key, answers)
        self.assertEqual(full_report["earned_points"], 100)
        self.assertEqual(full_report["total_points"], 100)
        self.assertEqual(full_report["percentage"], 100.0)

        empty_report = grade(self.exam, self.answer_key, {})
        self.assertEqual(empty_report["earned_points"], 0)
        self.assertEqual(empty_report["unanswered_count"], 42)
        self.assertEqual(empty_report["percentage"], 0.0)

    def test_printable_paper_matches_question_prompts_and_options(self):
        for question in self.exam["questions"]:
            self.assertIn(question["id"], self.paper)
            self.assertIn(question["prompt"], self.paper)
            for option, text in question.get("options", {}).items():
                self.assertIn(f"- {option}. {text}", self.paper)
        self.assertNotIn("正确答案", self.paper)
        self.assertNotIn("## 答案解析", self.paper)
        self.assertNotIn("正确答案：", self.paper)


if __name__ == "__main__":
    unittest.main()
