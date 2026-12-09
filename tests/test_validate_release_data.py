import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts/validate_release_data.py"
GRAPH = "data/processed/answer_graph.json"
PUZZLES = "data/processed/puzzles_playable.json"
CALENDAR = "src/games/chain/dailyChallenge.ts"


def run_validator(root, mode):
    return subprocess.run(
        [sys.executable, str(SCRIPT), "--root", str(root), "--mode", mode],
        capture_output=True, encoding="utf-8", check=False,
    )


class ReleaseDataTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        chain = "ay taşı deniz kum kıyı çizgi".split()
        puzzles = []
        for difficulty, length in (("easy", 4), ("medium", 5), ("hard", 6)):
            solution = chain[:length]
            puzzles.append({
                "id": difficulty, "difficulty": difficulty, "review_status": "approved",
                "mistake_limit": 6, "solution": solution, "start": solution[0], "end": solution[-1],
                "clues": [
                    {"first_letter": word[0], "length": None if difficulty == "hard" else len(word)}
                    for word in solution[1:]
                ],
            })
        self.write_json(PUZZLES, puzzles)
        self.write_json(GRAPH, {
            "version": 1,
            "trusted": {first: [second] for first, second in zip(chain, chain[1:])},
            "candidates": {"taşı": ["su"]},
        })
        self.write("data/raw/fixture.txt", "synthetic fixture")
        self.write(CALENDAR, "const START_DATE = '2026-12-09'\nconst DAILY_CHAINS = [\n"
                   f"  '{' '.join(chain[:5])}',\n]\n")
        self.records = [
            self.record("source", "data/raw/fixture.txt", []),
            self.record("puzzles", PUZZLES, ["source"]),
            self.record("graph", GRAPH, ["puzzles"]),
        ]
        self.save_manifest()

    def write(self, path, content):
        file = self.root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(content, encoding="utf-8")

    def write_json(self, path, data):
        self.write(path, json.dumps(data, ensure_ascii=False))

    def record(self, identifier, path, dependencies):
        digest = hashlib.sha256((self.root / path).read_bytes()).hexdigest()
        return {
            "id": identifier, "name": identifier, "kind": "test", "url": None,
            "version": "1", "downloaded_at": None, "license": "CC0-1.0",
            "license_evidence": "Fixture only", "path": path, "sha256": digest,
            "depends_on": dependencies, "usage": "approved", "distribution": "approved",
            "notes": "Synthetic test input.",
        }

    def save_manifest(self):
        self.write_json("data/manifest.json", {"schema_version": 1, "records": self.records})

    def assert_failure(self, expected, mode="release"):
        result = run_validator(self.root, mode)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn(expected, result.stdout)

    def test_valid_development_manifest(self):
        result = run_validator(self.root, "development")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("development: PASSED", result.stdout)

    def test_missing_required_manifest_record(self):
        self.records.pop()
        self.save_manifest()
        self.assert_failure("missing required manifest record")

    def test_missing_record_field(self):
        del self.records[0]["sha256"]
        self.save_manifest()
        self.assert_failure("required fields are missing")

    def test_missing_data_file(self):
        (self.root / GRAPH).unlink()
        self.assert_failure("data file missing or unreadable")

    def test_wrong_hash(self):
        self.records[0]["sha256"] = "0" * 64
        self.save_manifest()
        self.assert_failure("SHA-256 mismatch")

    def test_missing_hash(self):
        self.records[0]["sha256"] = None
        self.save_manifest()
        self.assert_failure("SHA-256 is not recorded")

    def test_distribution_is_a_warning_only_in_development(self):
        self.records[0]["distribution"] = "pending_review"
        self.save_manifest()
        development = run_validator(self.root, "development")
        self.assertEqual(development.returncode, 0, development.stdout)
        self.assertIn("WARNING: source: distribution is pending_review", development.stdout)
        self.assert_failure("ERROR: source: distribution is pending_review")

    def test_unknown_source_relationship(self):
        self.records[1]["depends_on"] = ["missing"]
        self.save_manifest()
        self.assert_failure("unknown source relationship")

    def test_circular_source_relationship(self):
        self.records[0]["depends_on"] = ["graph"]
        self.save_manifest()
        self.assert_failure("circular source relationship")

    def test_good_public_release_is_read_only(self):
        before = {path: path.read_bytes() for path in self.root.rglob("*") if path.is_file()}
        result = run_validator(self.root, "release")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("release: PASSED", result.stdout)
        after = {path: path.read_bytes() for path in self.root.rglob("*") if path.is_file()}
        self.assertEqual(after, before)

    def test_unknown_daily_chain(self):
        self.write(CALENDAR, "const START_DATE = '2026-12-09'\nconst DAILY_CHAINS = [\n"
                   "  'ay taşı deniz kum taş',\n]\n")
        self.assert_failure("no matching approved medium puzzle")

    def test_overlapping_graphs(self):
        file = self.root / GRAPH
        graph = json.loads(file.read_text(encoding="utf-8"))
        graph["candidates"] = {"ay": ["taşı"]}
        self.write_json(GRAPH, graph)
        self.records[2] = self.record("graph", GRAPH, ["puzzles"])
        self.save_manifest()
        self.assert_failure("graphs contain shared edges")

    def test_puzzle_chain_needs_trusted_edges(self):
        file = self.root / GRAPH
        graph = json.loads(file.read_text(encoding="utf-8"))
        del graph["trusted"]["ay"]
        self.write_json(GRAPH, graph)
        self.records[2] = self.record("graph", GRAPH, ["puzzles"])
        self.save_manifest()
        self.assert_failure("edge outside the trusted graph")

    @unittest.skipUnless(all((ROOT / path).is_file() for path in (GRAPH, PUZZLES)),
                         "Mevcut yerel oyun verileri gerekli")
    def test_repository_daily_pool(self):
        result = run_validator(ROOT, "development")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("14 daily entries.", result.stdout)


if __name__ == "__main__":
    unittest.main()
