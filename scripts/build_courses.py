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


def exam_material(courses, topics):
    checkpoints = yaml.safe_load(read(ROOT / "curriculum/checkpoints.yml"))
    if set(checkpoints) != {course["id"] for course in courses}:
        raise ValueError("主课与考点目录不一致")
    for course in courses:
        rows = checkpoints[course["id"]]
        if len(rows) != len(course["chapters"]):
            raise ValueError(f"{course['id']} 每章需要一个考点")
        for chapter, (title, prompt, answer, why) in zip(course["chapters"], rows):
            if not isinstance(answer, bool) or not all((title, prompt, why)):
                raise ValueError(f"{title} 判断题字段不完整")
            chapter["point"] = dict(title=title, prompt=prompt, answer=answer, why=why)

    interviews = []
    for topic in topics.values():
        path = Path("docs") / Path(topic["route"]).with_suffix(".md")
        text = read(ROOT / path).partition("### 考证与面试自测")[2].split("\n## ")[0]
        items = re.findall(r"^\d+\. \*\*(.+?)\*\* *\n +(.+)$", text, re.M)
        if not items or len(items) != len(re.findall(r"^\d+\. ", text, re.M)):
            raise ValueError(f"{path} 自测题格式需要检查")
        interviews.append({"title": topic["title"], "path": path.as_posix(),
                           "items": [{"prompt": q, "why": a} for q, a in items]})
    return interviews


def course_questions(courses):
    targets = {f"{c['id']}/{i}": (ch["title"], c["path"])
               for c in courses for i, ch in enumerate(c["chapters"], 1)}
    rows = yaml.safe_load(read(ROOT / "curriculum/xqq.yml"))
    seen = set()
    for row in rows:
        if (row["source"] in seen or not row["sections"] or row["tasks"] < 0
                or not row["prompt"] or not row["why"] or row["target"] not in targets):
            raise ValueError(f"检查校企桥章节 {row['source']}")
        seen.add(row["source"])
        row["lesson"], row["path"] = targets[row["target"]]
    return rows


def anchor(target):
    return target.replace("/", "-")


def xqq_anchor(row):
    match = re.fullmatch(r"HCI[APE] (\d+) · 第(\d+)章", row["source"])
    if not match:
        raise ValueError(f"无法识别课程来源 {row['source']}")
    return f"xqq-{match[1]}-{match[2]}"


def chapter_index(courses):
    lines = ["| 级别 | 主课 | 按考点跳转 |", "| --- | --- | --- |"]
    for course in courses:
        links = " · ".join(
            f"[{ch['point']['title']}](#{course['id']}-{i})"
            for i, ch in enumerate(course["chapters"], 1))
        lines.append(f"| {course['level']} | {course['title']} | {links} |")
    return lines + [""]


def course_questions_guide(rows):
    lines = ["# 校企桥课程目录与章节自测", "",
             "2026-12-12 核对[校企桥课程中心](https://www.xiaoqiqiao.com/new_yun/index.html#/Course)的四门课。"
             "小节按原目录排列，作业数按返回的标题条目统计，含仅标为简答题的条目。"
             "未返回作业的章节仅参考目录。自测与解析为本地编写，未核对课件正文或官方答案。", "",
             "本地章节提供相关练习，可能跨级。先口述判断依据，再展开解析。", ""]
    groups = {}
    for row in rows:
        groups.setdefault(row["source"].split(" · ")[0], []).append(row)
    lines.extend(["| 课程 | 章 | 小节 | 作业标题 |", "| --- | ---: | ---: | ---: |"])
    for name, group in groups.items():
        lines.append(f"| [{name}](#xqq-{name.split()[-1]}) | {len(group)} | "
                     f"{sum(len(q['sections']) for q in group)} | {sum(q['tasks'] for q in group)} |")
    lines.extend(["", "[知识点地图](course-map.md) · [考点辨析](exam-points.md)", ""])
    for name, group in groups.items():
        number = name.split()[-1]
        lines.extend([f'<a name="xqq-{number}"></a>', "", f"## {name}", ""])
        for row in group:
            lines.extend([f'<a name="{xqq_anchor(row)}"></a>', "", f"### {row['source'].split(' · ')[1]} · {row['title']}", "",
                      "、".join(row["sections"]), "",
                      f"作业标题 {row['tasks']} 条 · [关联学习 · {row['lesson']}](course-map.md#{anchor(row['target'])})", "",
                      f"**{row['prompt']}**", "", "<details><summary>查看解析</summary>", "",
                      row["why"], "", "</details>", ""])
    return "\n".join(lines)


def review_guide(data):
    lines = ["# 数通考点与专题自测", "",
             "先判断每条陈述，再展开解析。判断题为课程原创，专题问答提取自仓库原文。"
             "设备行为与命令需结合具体型号及版本核对。", "",
             "[知识点地图](course-map.md) · [大纲对照](course-design.md)", ""]
    lines.extend(chapter_index(data["courses"]))
    lines.extend(["[跳到专题口述练习](#oral)", ""])
    for course in data["courses"]:
        lines.extend([f"## {course['level']} · [{course['title']}](../{course['path']})", ""])
        for i, chapter in enumerate(course["chapters"], 1):
            key = f"{course['id']}-{i}"
            lines.extend([f'<a name="{key}"></a>', "", f"### {chapter['title']}", ""])
            point = chapter["point"]
            verdict = "正确" if point["answer"] else "错误"
            lines.extend([f"**{point['title']}**　{point['prompt']}", "",
                          "<details><summary>查看解析</summary>", "",
                          f"{verdict}。{point['why']}", "",
                          f"[回看原理与验证任务](course-map.md#{key})", "", "</details>", ""])
    lines.extend(['<a name="oral"></a>', "", "## 专题口述练习", ""])
    for topic in data["interviews"]:
        lines.extend([f"### [{topic['title']}](../{topic['path']}#考证与面试自测)", ""])
        for item in topic["items"]:
            lines.extend([item["prompt"], "", "<details><summary>专题参考答案</summary>", "",
                          item["why"], "", "</details>", ""])
    return "\n".join(lines)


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
    return {"courses": courses, "faults": read_faults(owner), "interviews": exam_material(courses, topics),
            "xqq": course_questions(courses)}


def course_map(courses, rows):
    notes = yaml.safe_load(read(ROOT / "curriculum/knowledge.yml"))
    titles = [ch["point"]["title"] for c in courses for ch in c["chapters"]]
    if len(set(titles)) != len(titles) or set(titles) != set(notes):
        raise ValueError(f"检查章节考点与知识点的对应关系 {set(titles) ^ set(notes)}")
    related = {}
    for row in rows:
        related.setdefault(anchor(row["target"]), []).append(row)
    lines = [
        "# 数通课程与知识点地图", "",
        "按表格从左到右学习每门课。复习时可直接点击考点，先用自己的话解释原理，再完成验证任务。"
        "短课前的级别表示原始难度，部分章节跨级选读。", "",
        "[按认证顺序学习](datacom-roadmap.md) · [按现象排查](troubleshooting-index.md) · "
        "[考点与专题自测](exam-points.md) · [校企桥章节](xqq.md) · "
        "[课程中心下载](../huawei-datacom-studio/public/courses.html) · [大纲对照](course-design.md)", "",
        '<a name="index"></a>', "", "## 考点速查", "",
        *chapter_index(courses),
    ]
    for course in courses:
        lines.extend([f"## {course['level']} · [{course['title']}](../{course['path']})",
                      "", course["goal"], ""])
        for i, chapter in enumerate(course["chapters"], 1):
            key = f"{course['id']}-{i}"
            title = chapter["point"]["title"]
            concept, task = notes[title]
            if not concept or not task:
                raise ValueError(f"{title} 缺少原理或验证任务")
            links = [f"[考点辨析](exam-points.md#{key})"]
            for row in related.get(key, []):
                links.append(f"[{row['source']}](xqq.md#{xqq_anchor(row)})")
            lines.extend([f'<a name="{key}"></a>', "", f"### {chapter['title']}", "",
                          f"**{title}**　{concept}", "", f"**验证任务**　{task}", "",
                          " · ".join(links + ["[返回速查](#index)"]), ""])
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
    outputs = {GUIDE: course_map(courses, data["xqq"]), GUIDE.with_name("exam-points.md"): review_guide(data), CENTER: html}
    outputs[GUIDE.with_name("xqq.md")] = course_questions_guide(data["xqq"])
    for path, text in outputs.items():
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
