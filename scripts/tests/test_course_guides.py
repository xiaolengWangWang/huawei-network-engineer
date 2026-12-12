import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import build_courses as build


class CourseGuidesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = build.assemble()
        cls.rows = data["xqq"]
        cls.courses = data["courses"]
        cls.pages = {
            "course-map.md": build.course_map(cls.courses, cls.rows),
            "exam-points.md": build.review_guide(data),
            "xqq.md": build.course_questions_guide(cls.rows),
        }

    def test_links_and_anchors(self):
        for name, page in self.pages.items():
            anchors = re.findall(r'<a name="([^"]+)">', page)
            self.assertEqual(len(anchors), len(set(anchors)), name)
            for link in re.findall(r'\]\(([^)]+)\)', page):
                if link.startswith("https://"):
                    continue
                path, _, fragment = link.partition("#")
                dest = path or name
                if dest in self.pages and fragment:
                    self.assertIn(f'<a name="{fragment}">', self.pages[dest], link)
                else:
                    self.assertTrue((build.GUIDE.parent / dest).is_file(), link)

    def test_chapter_coverage(self):
        page = self.pages["course-map.md"]
        chapters = [ch for c in self.courses for ch in c["chapters"]]
        self.assertEqual(page.count("**验证任务**"), len(chapters))
        for ch in chapters:
            for lesson in ch["lessons"]:
                self.assertIn(f"](../{lesson['path']})", page)
        for row in self.rows:
            key = build.anchor(row["target"])
            section = page.split(f'<a name="{key}">')[1].split('<a name="')[0]
            self.assertIn(f"](xqq.md#{build.xqq_anchor(row)})", section)
