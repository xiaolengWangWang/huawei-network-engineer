from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import build_indexes
import validate_repo


VALID_CONCEPT = """---
id: hcia-vlan-basics
title: VLAN 基础
type: concept
level: hcia
domain: switching
order: 1
protocols: [vlan, arp]
platform: all
symptoms: []
related:
  labs: []
  runbooks: []
status: draft
---

# VLAN 基础

说明正文。
"""


class KnowledgeToolTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.old_build_root = build_indexes.ROOT
        self.old_validate_root = validate_repo.ROOT
        build_indexes.ROOT = self.root
        validate_repo.ROOT = self.root

    def tearDown(self) -> None:
        build_indexes.ROOT = self.old_build_root
        validate_repo.ROOT = self.old_validate_root
        self.temp.cleanup()

    def write(self, relative: str, content: str) -> Path:
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        return path

    def test_build_indexes_generates_catalog_and_level_index(self) -> None:
        self.write(
            "README.md",
            "# Test repo\n\n<!-- AUTO-INDEX:START -->\n<!-- AUTO-INDEX:END -->\n",
        )
        self.write("curriculum/hcia/vlan-basics.md", VALID_CONCEPT)

        outputs = build_indexes.build_outputs()
        catalog = json.loads(outputs[self.root / "catalog.json"])
        self.assertEqual(len(catalog), 1)
        self.assertEqual(catalog[0]["id"], "hcia-vlan-basics")
        self.assertEqual(
            set(catalog[0]),
            {"id", "title", "path", "type", "level", "protocols", "symptoms", "related"},
        )
        self.assertIn(
            "[VLAN 基础](vlan-basics.md)",
            outputs[self.root / "curriculum/hcia/INDEX.md"],
        )
        self.assertIn(
            "[VLAN 基础](curriculum/hcia/vlan-basics.md)",
            outputs[self.root / "README.md"],
        )

    def test_valid_frontmatter_passes(self) -> None:
        path = self.write("curriculum/hcia/vlan-basics.md", VALID_CONCEPT)
        report = validate_repo.Report()
        data = validate_repo.read_metadata(path, report)
        self.assertIsNotNone(data)
        validate_repo.validate_metadata(path, data, report)
        self.assertEqual(report.errors, [])

    def test_missing_relative_link_is_reported(self) -> None:
        path = self.write(
            "curriculum/hcia/vlan-basics.md",
            VALID_CONCEPT + "\n[missing](not-created.md)\n",
        )
        report = validate_repo.Report()
        validate_repo.check_links([path], report)
        self.assertTrue(any("相对链接目标不存在" in item for item in report.errors))

    def test_mermaid_quotes_and_cisco_commands_are_checked(self) -> None:
        path = self.write(
            "curriculum/hcia/vlan-basics.md",
            VALID_CONCEPT
            + """
~~~mermaid
flowchart TD
    A["VLAN: 10 (办公网)"] --> B["网关正常"]
    C[Gateway (PE): bad] --> D[End]
~~~

~~~text
display ip routing-table
show ip route
~~~
""",
        )
        report = validate_repo.Report()
        validate_repo.check_mermaid_and_cli([path], report)
        self.assertTrue(any("Mermaid" in item for item in report.errors))
        self.assertTrue(any("show ip route" in item for item in report.errors))

    def test_related_id_must_exist_and_match_type(self) -> None:
        concept_path = self.write("curriculum/hcia/vlan-basics.md", VALID_CONCEPT)
        bad_related = VALID_CONCEPT.replace(
            "labs: []", "labs: [missing-lab]"
        )
        concept_path.write_text(bad_related, encoding="utf-8")
        report = validate_repo.Report()
        by_id, by_path = validate_repo.collect_metadata([concept_path], report)
        validate_repo.check_related(by_id, by_path, report)
        self.assertTrue(any("引用不存在的 id" in item for item in report.errors))


if __name__ == "__main__":
    unittest.main()
