"""Build the course center and lesson crosswalk from the repository's Markdown."""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

import yaml

from build_indexes import ROOT, collect_documents

STUDIO = ROOT / "huawei-datacom-studio"
OUTLINE = ROOT / "curriculum/pathways.yml"
GUIDE = ROOT / "guides/course-map.md"
CENTER = STUDIO / "public/courses.html"


def read(path):
    return path.read_text(encoding="utf-8")


def source_path(short):
    if short.endswith(".md"):
        return short
    track, name = short.split("/")
    return f"HCI{track}/lessons/{name}.md"


def make_lesson(path):
    title, summary, *_ = read(ROOT / path).strip().split("\n\n")
    return {"title": title.removeprefix("# ").strip(), "text": summary.strip(), "path": path}


def topic_index():
    source = read(STUDIO / "src/data/manifest.js")
    manifest = json.loads(source.split("=", 1)[1].strip().rstrip(";"))
    return {
        item["id"]: {"title": item["navLabel"], "route": item["route"]}
        for item in manifest["topics"]
    }


def parse_course(doc, spec, topics, questions):
    path = doc["path"]
    body = read(ROOT / path).split("\n---\n", 1)[1].strip()
    intro, *parts = re.split(r"^## ", body, flags=re.M)
    if not parts or not parts[-1].startswith("实验考核\n"):
        raise ValueError(f"{path} 缺少实验考核")
    assessment = parts.pop()
    if len(parts) != len(spec["lessons"]):
        raise ValueError(f"{path} 的章数与 pathways.yml 不一致")
    chapters = []
    for part, links in zip(parts, spec["lessons"]):
        title, text = part.split("\n", 1)
        chapters.append({
            "title": title.strip(),
            "text": text.strip(),
            "lessons": [make_lesson(source_path(link)) for link in links],
        })
    case, table = assessment.split("\n|", 1)
    checks = []
    for number, row in enumerate(table.strip().splitlines()[2:], 1):
        chapter, prompt, a, b, c, key, why = [s.strip() for s in row.strip("|").split("|")]
        if int(chapter) != number or key not in ("A", "B", "C") or not why:
            raise ValueError(f"{path} 第 {number} 道题目的章节、答案或解析有误")
        checks.append({"prompt": prompt, "choices": [a, b, c], "answer": key, "why": why})
    if len(checks) != len(chapters):
        raise ValueError(f"{path} 每章需要一道考核题")
    practice = []
    for item in spec["practice"]:
        title = read(ROOT / item).splitlines()[0].lstrip("# ")
        practice.append({"title": title, "path": item})
    return {
        "id": doc["id"], "title": doc["title"], "level": doc["level"].upper(),
        "tags": doc["protocols"], "symptoms": doc["symptoms"], "goal": spec["goal"],
        "intro": intro.split("\n", 1)[1].strip(), "path": path, "chapters": chapters,
        "case": case.split("\n", 1)[1].strip(), "checks": checks,
        "topics": [topics[key] for key in spec["topics"]], "practice": practice,
        "review": [{"id": key, "prompt": questions[key]} for key in spec.get("review", [])],
    }


def read_faults(owner):
    guide = ROOT / "guides/troubleshooting-index.md"
    rows = []
    for line in read(guide).splitlines():
        if not line.startswith("|") or "](" not in line:
            continue
        symptom, check, ref = [s.strip() for s in line.strip("|").split("|")]
        url = urlsplit(re.search(r"\]\((.+)\)", ref).group(1))
        path = (guide.parent / url.path).resolve()
        key = path.relative_to(ROOT).as_posix()
        if url.fragment and f'id="{url.fragment}"' not in read(path):
            raise ValueError(f"{ref} 的故障锚点不存在")
        rows.append({"symptom": symptom, "check": check, "target": owner[key],
                     "path": key + (f"#{url.fragment}" if url.fragment else "")})
    return rows


def assemble():
    routes = yaml.safe_load(read(OUTLINE))
    docs = {doc["id"]: doc for doc in collect_documents()}
    topics = topic_index()
    exam = json.loads(read(ROOT / "HCIA/exams/01-模拟考试-questions.json"))
    questions = {q["id"]: q["prompt"] for q in exam["questions"]}
    courses = [parse_course(docs[key], spec, topics, questions) for key, spec in routes.items()]
    owner = {}
    for course in courses:
        for number, chapter in enumerate(course["chapters"], 1):
            for item in chapter["lessons"]:
                if item["path"] in owner:
                    raise ValueError(f"短课重复分配 {item['path']}")
                owner[item["path"]] = f"{course['id']}/{number}"

    expected = {"guides/ospf-neighbor.md"}
    for level in ("HCIA", "HCIP", "HCIE"):
        expected.update(p.relative_to(ROOT).as_posix()
                        for p in (ROOT / level / "lessons").glob("*.md") if p.name != "README.md")
    if expected != owner.keys():
        raise ValueError(f"检查课程映射 {sorted(expected ^ owner.keys())}")
    for course in courses:
        for item in course["practice"]:
            owner.setdefault(item["path"], course["id"] + "/lab")
    if sorted(item["id"] for c in courses for item in c["review"]) != sorted(questions):
        raise ValueError("请按题号逐一关联 HCIA 复习题")
    return {"courses": courses, "faults": read_faults(owner)}


def course_map(courses):
    lines = [
        "# 数通课程与知识点地图", "",
        "从业务问题进入课程。每章列出配套短课，点击标题可查看原理、流程图和练习。"
        "短课标签代表原始课程难度，可跨级选读。", "",
        "[课程中心下载](../huawei-datacom-studio/public/courses.html) · "
        "[课程设计与依据](course-design.md) · [按现象排查](troubleshooting-index.md)", "",
    ]
    for course in courses:
        lines.extend([f"## {course['level']} · [{course['title']}](../{course['path']})",
                      "", course["goal"], ""])
        for chapter in course["chapters"]:
            lines.extend([f"### {chapter['title']}", ""])
            for item in chapter["lessons"]:
                level = item["path"].split("/")[0] if item["path"].startswith("HCI") else "HCIA"
                lines.append(f"- {level} · [{item['title']}](../{item['path']})")
            lines.append("")
        practice = " · ".join(f"[{r['title']}](../{r['path']})" for r in course["practice"])
        lines.extend(["**实验与参考**　" + practice, ""])
        if course["review"]:
            ids = "、".join(q["id"] for q in course["review"])
            lines.extend([f"[HCIA 模拟题](../HCIA/exams/01-模拟考试-试卷.md)　{ids}", ""])
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = assemble()
    courses = data["courses"]
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    source = ROOT / "scripts/course-center"
    html = read(source / "index.html").replace("/* STYLE */", read(source / "style.css"))
    html = html.replace("/* SCRIPT */", read(source / "app.js")).replace("/* CONTENT */", payload)
    for path, text in ((GUIDE, course_map(courses)), (CENTER, html)):
        if args.check:
            if not path.exists() or read(path) != text:
                raise SystemExit(f"{path.name} 需要更新，请运行 python3 scripts/build_courses.py")
        else:
            path.write_text(text, encoding="utf-8")
    chapters = [chapter for c in courses for chapter in c["chapters"]]
    print(f"{len(courses)} 门课程，{len(chapters)} 章，"
          f"{sum(len(ch['lessons']) for ch in chapters)} 个短课入口，"
          f"{sum(len(c['checks']) for c in courses)} 道情境题，{len(data['faults'])} 条排障路径")


if __name__ == "__main__":
    main()
