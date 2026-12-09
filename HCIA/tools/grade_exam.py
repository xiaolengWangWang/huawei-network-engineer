#!/usr/bin/env python3
"""Grade an HCIA practice exam using only the Python standard library."""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any


REVIEW_SUGGESTIONS = {
    "网络基础与IP地址规划": "复习 OSI/TCP-IP 封装、ARP、子网划分、掩码和默认网关，再完成地址计算练习。",
    "二层交换": "复习 MAC 学习、VLAN、Access/Trunk、STP 根桥选举和 Eth-Trunk 成员状态。",
    "路由与OSPF": "复习最长前缀匹配、静态路由回程、OSPF 邻居条件、LSDB 与路由安装。",
    "网络服务与安全": "复习 DHCP DORA/Relay、DNS、ACL 匹配顺序、NAT 转换条件及安全边界。",
    "WLAN、WAN与IPv6": "复习 CAPWAP/AP 上线流程、PPPoE 阶段、IPv6 NDP 和 IPv6 路由。",
    "网络运维与自动化": "复习 AAA、SNMP、Syslog、NTP、配置备份、自动化灰度和回退。",
    "综合故障场景": "按物理、二层、三层、服务、安全、应用顺序还原报文路径并保留验证证据。",
}


def _require_mapping(value: Any, name: str) -> dict:
    if not isinstance(value, dict):
        raise ValueError(f"{name} must be a JSON object")
    return value


def _normalize_single(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    normalized = value.strip().upper()
    return normalized or None


def _normalize_multi(value: Any) -> set[str] | None:
    if not isinstance(value, list) or not value:
        return None
    if any(not isinstance(item, str) or not item.strip() for item in value):
        return None
    normalized = [item.strip().upper() for item in value]
    if len(normalized) != len(set(normalized)):
        return None
    return set(normalized)


def _is_valid_key_answer(question_type: str, answer: Any) -> bool:
    if question_type == "single":
        return _normalize_single(answer) is not None
    if question_type == "multi":
        return _normalize_multi(answer) is not None
    if question_type == "boolean":
        return isinstance(answer, bool)
    if question_type == "numeric":
        return isinstance(answer, (int, float)) and not isinstance(answer, bool) and math.isfinite(answer)
    return False


def _is_correct(question_type: str, submitted: Any, expected: Any) -> bool:
    if question_type == "single":
        return _normalize_single(submitted) == _normalize_single(expected)
    if question_type == "multi":
        submitted_set = _normalize_multi(submitted)
        expected_set = _normalize_multi(expected)
        return submitted_set is not None and expected_set is not None and submitted_set == expected_set
    if question_type == "boolean":
        return isinstance(submitted, bool) and submitted is expected
    if question_type == "numeric":
        if not isinstance(submitted, (int, float)) or isinstance(submitted, bool):
            return False
        if not math.isfinite(submitted):
            return False
        return math.isclose(float(submitted), float(expected), rel_tol=0.0, abs_tol=1e-9)
    return False


def _validate_exam(exam: dict, answer_key: dict) -> tuple[list[dict], dict]:
    exam_id = exam.get("exam_id")
    if not isinstance(exam_id, str) or not exam_id.strip():
        raise ValueError("exam.exam_id must be a non-empty string")
    if answer_key.get("exam_id") != exam_id:
        raise ValueError("exam_id mismatch between exam and answer key")

    questions = exam.get("questions")
    if not isinstance(questions, list) or not questions:
        raise ValueError("exam.questions must be a non-empty list")

    question_ids: set[str] = set()
    total_points = 0
    for index, question in enumerate(questions, start=1):
        if not isinstance(question, dict):
            raise ValueError(f"question {index} must be an object")
        question_id = question.get("id")
        if not isinstance(question_id, str) or not question_id.strip():
            raise ValueError(f"question {index} has an invalid id")
        if question_id in question_ids:
            raise ValueError(f"duplicate question id: {question_id}")
        question_ids.add(question_id)

        question_type = question.get("type")
        if question_type not in {"single", "multi", "boolean", "numeric"}:
            raise ValueError(f"{question_id}: unsupported question type {question_type!r}")
        domain = question.get("domain")
        if not isinstance(domain, str) or not domain.strip():
            raise ValueError(f"{question_id}: domain must be a non-empty string")
        points = question.get("points")
        if not isinstance(points, int) or isinstance(points, bool) or points <= 0:
            raise ValueError(f"{question_id}: points must be a positive integer")
        total_points += points

    key_answers = answer_key.get("answers")
    if not isinstance(key_answers, dict):
        raise ValueError("answer_key.answers must be a JSON object")
    if set(key_answers) != question_ids:
        missing = sorted(question_ids - set(key_answers))
        extra = sorted(set(key_answers) - question_ids)
        raise ValueError(f"answer key coverage mismatch; missing={missing}, extra={extra}")

    for question in questions:
        question_id = question["id"]
        entry = key_answers[question_id]
        if not isinstance(entry, dict) or "answer" not in entry:
            raise ValueError(f"{question_id}: answer key entry must contain answer")
        if not _is_valid_key_answer(question["type"], entry["answer"]):
            raise ValueError(f"{question_id}: answer key value does not match question type")
        if not isinstance(entry.get("explanation"), str) or not entry["explanation"].strip():
            raise ValueError(f"{question_id}: answer key explanation is required")

    return questions, key_answers


def grade(exam: dict, answer_key: dict, answers: dict, pass_mark: float = 80.0) -> dict:
    """Return an objective-question score report.

    Missing answers score zero. Multi-select answers use exact set matching.
    Unknown submitted IDs are reported but never affect the denominator.
    """
    exam = _require_mapping(exam, "exam")
    answer_key = _require_mapping(answer_key, "answer_key")
    answers = _require_mapping(answers, "answers")
    if not isinstance(pass_mark, (int, float)) or isinstance(pass_mark, bool) or not 0 <= pass_mark <= 100:
        raise ValueError("pass_mark must be a number from 0 to 100")

    questions, key_answers = _validate_exam(exam, answer_key)
    question_ids = {question["id"] for question in questions}
    unknown_ids = sorted(str(question_id) for question_id in set(answers) - question_ids)

    question_results = []
    wrong_questions = []
    domain_analysis: dict[str, dict] = {}
    earned_points = 0
    total_points = 0
    correct_count = 0
    incorrect_count = 0
    unanswered_count = 0
    answered_count = 0

    for question in questions:
        question_id = question["id"]
        question_type = question["type"]
        domain = question["domain"]
        points = question["points"]
        key_entry = key_answers[question_id]
        expected = key_entry["answer"]
        explanation = key_entry["explanation"]
        total_points += points

        domain_row = domain_analysis.setdefault(
            domain,
            {
                "earned_points": 0,
                "total_points": 0,
                "question_count": 0,
                "correct_count": 0,
                "incorrect_count": 0,
                "unanswered_count": 0,
            },
        )
        domain_row["total_points"] += points
        domain_row["question_count"] += 1

        submitted = answers.get(question_id)
        if question_id not in answers or submitted is None:
            status = "unanswered"
            is_correct = False
            unanswered_count += 1
            domain_row["unanswered_count"] += 1
        else:
            answered_count += 1
            is_correct = _is_correct(question_type, submitted, expected)
            status = "correct" if is_correct else "incorrect"
            if is_correct:
                correct_count += 1
                domain_row["correct_count"] += 1
            else:
                incorrect_count += 1
                domain_row["incorrect_count"] += 1

        earned = points if is_correct else 0
        earned_points += earned
        domain_row["earned_points"] += earned

        result = {
            "id": question_id,
            "domain": domain,
            "type": question_type,
            "status": status,
            "correct": is_correct,
            "submitted": submitted,
            "correct_answer": expected,
            "earned_points": earned,
            "points": points,
            "explanation": explanation,
        }
        question_results.append(result)
        if not is_correct:
            wrong_questions.append(result)

    for row in domain_analysis.values():
        row["percentage"] = round(row["earned_points"] * 100.0 / row["total_points"], 2)

    percentage = round(earned_points * 100.0 / total_points, 2) if total_points else 0.0
    review_domains = sorted(
        domain for domain, row in domain_analysis.items() if row["percentage"] < pass_mark
    )
    review_suggestions = {
        domain: REVIEW_SUGGESTIONS.get(
            domain, "回看该领域错题解析，补做对应实验，并重新完成同类题目。"
        )
        for domain in review_domains
    }

    return {
        "exam_id": exam["exam_id"],
        "title": exam.get("title", exam["exam_id"]),
        "earned_points": earned_points,
        "total_points": total_points,
        "percentage": percentage,
        "pass_mark": float(pass_mark),
        "passed": percentage >= pass_mark,
        "question_count": len(questions),
        "answered_count": answered_count,
        "correct_count": correct_count,
        "incorrect_count": incorrect_count,
        "unanswered_count": unanswered_count,
        "unknown_question_ids": unknown_ids,
        "question_results": question_results,
        "wrong_questions": wrong_questions,
        "domain_analysis": domain_analysis,
        "review_domains": review_domains,
        "review_suggestions": review_suggestions,
    }


def _load_json(path: str) -> dict:
    try:
        with Path(path).open("r", encoding="utf-8") as file:
            value = json.load(file)
    except json.JSONDecodeError as exc:
        raise ValueError(f"{path}: invalid JSON: {exc}") from exc
    except OSError as exc:
        raise ValueError(f"{path}: {exc}") from exc
    return _require_mapping(value, path)


def _render_text(report: dict) -> str:
    lines = [
        f"HCIA 模拟考试评分报告：{report['title']}",
        f"得分：{report['earned_points']}/{report['total_points']}（{report['percentage']:.2f}%）",
        f"训练建议线：{report['pass_mark']:.0f}% — {'达到' if report['passed'] else '未达到'}",
        (
            f"题目：{report['question_count']} | 已答：{report['answered_count']} | "
            f"正确：{report['correct_count']} | 错误：{report['incorrect_count']} | "
            f"未答：{report['unanswered_count']}"
        ),
        "",
        "知识领域分析：",
    ]
    for domain, row in report["domain_analysis"].items():
        lines.append(
            f"- {domain}：{row['earned_points']}/{row['total_points']} 分 "
            f"({row['percentage']:.2f}%)"
        )
    lines.extend(["", "错题与漏答："])
    if not report["wrong_questions"]:
        lines.append("- 无")
    else:
        for item in report["wrong_questions"]:
            submitted = "未作答" if item["status"] == "unanswered" else repr(item["submitted"])
            lines.append(
                f"- {item['id']} [{item['domain']}]：{submitted}；"
                f"正确答案 {item['correct_answer']}；解析：{item['explanation']}"
            )
    if report["unknown_question_ids"]:
        lines.extend(["", "无法识别的题号：" + ", ".join(report["unknown_question_ids"])])
    if report["review_suggestions"]:
        lines.extend(["", "复习建议："])
        for domain, suggestion in report["review_suggestions"].items():
            lines.append(f"- {domain}：{suggestion}")
    lines.extend(["", "说明：这是原创训练题评分，不代表华为官方考试成绩或通过结果。"])
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Grade an HCIA objective mock exam.")
    parser.add_argument("--exam", required=True, help="Path to the exam JSON file.")
    parser.add_argument("--key", required=True, help="Path to the separate answer-key JSON file.")
    parser.add_argument("--answers", required=True, help="Path to the candidate answers JSON file.")
    parser.add_argument("--format", choices=("text", "json"), default="text")
    parser.add_argument("--output", help="Optional report output path.")
    parser.add_argument("--pass-mark", type=float, default=80.0)
    args = parser.parse_args(argv)

    try:
        report = grade(
            _load_json(args.exam),
            _load_json(args.key),
            _load_json(args.answers),
            pass_mark=args.pass_mark,
        )
    except ValueError as exc:
        print(f"评分失败：{exc}", file=sys.stderr)
        return 2

    rendered = (
        json.dumps(report, ensure_ascii=False, indent=2)
        if args.format == "json"
        else _render_text(report)
    )
    if args.output:
        try:
            Path(args.output).write_text(rendered + "\n", encoding="utf-8")
        except OSError as exc:
            print(f"报告写入失败：{exc}", file=sys.stderr)
            return 2
    print(rendered)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
