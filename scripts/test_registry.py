import json
import unittest
from pathlib import Path

import macrophages
import remodeling
from registry import ROOT, entries, linked

KNOWN = {"one": {"id": "one", "sha256": "a" * 64, "source_url": "https://example.org/one"}}
SOURCES = {"a": ("https://example.org/one", "a" * 64)}
IDS = {"a": "one"}


class LinkedSources(unittest.TestCase):
    def test_links_a_source_to_its_registry_entry(self):
        self.assertEqual(linked(SOURCES, IDS, KNOWN), {"a": {"dataset": "one", "sha256": "a" * 64}})

    def test_rejects_a_source_with_no_registry_id(self):
        with self.assertRaisesRegex(ValueError, "no registry id"):
            linked({**SOURCES, "b": ("https://example.org/two", "b" * 64)}, IDS, KNOWN)

    def test_rejects_an_id_absent_from_the_registry(self):
        with self.assertRaisesRegex(ValueError, "not in the registry"):
            linked(SOURCES, {"a": "two"}, KNOWN)

    def test_rejects_a_digest_the_registry_disagrees_with(self):
        with self.assertRaisesRegex(ValueError, "digest differs"):
            linked({"a": ("https://example.org/one", "c" * 64)}, IDS, KNOWN)

    def test_rejects_a_url_the_registry_disagrees_with(self):
        with self.assertRaisesRegex(ValueError, "url differs"):
            linked({"a": ("https://example.org/moved", "a" * 64)}, IDS, KNOWN)


class RealSources(unittest.TestCase):
    def test_every_scorer_source_matches_the_registry(self):
        known = entries()
        for module in (remodeling, macrophages):
            self.assertEqual(
                set(linked(module.SOURCES, module.DATASETS, known)), set(module.SOURCES)
            )

    def test_every_archived_manifest_records_its_sources(self):
        for name, module in (("remodeling", remodeling), ("macrophages", macrophages)):
            path = Path(ROOT) / "docs/experiments" / name / "manifest.json"
            recorded = json.loads(path.read_text())["sources"]
            self.assertEqual(recorded, linked(module.SOURCES, module.DATASETS))


if __name__ == "__main__":
    unittest.main()
