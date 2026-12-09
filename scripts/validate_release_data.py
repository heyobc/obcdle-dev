"""Read-only validation of the OBCDLE data inventory and playable package."""

import argparse
import ast
from collections import Counter
import csv
from datetime import date
import hashlib
import json
from pathlib import Path, PurePosixPath
import re

ROOT = Path(__file__).resolve().parents[1]
GRAPH = "data/processed/answer_graph.json"
PUZZLES = "data/processed/puzzles_playable.json"
CALENDAR = "src/games/chain/dailyChallenge.ts"
STATUSES = {"approved", "pending_review", "restricted", "unknown"}
FIELDS = {
    "id", "name", "url", "version", "downloaded_at", "license",
    "license_evidence", "path", "sha256", "kind", "depends_on",
    "usage", "distribution", "notes",
}
LENGTHS = {"easy": 4, "medium": 5, "hard": 6}
WORD = re.compile(r"[abcçdefgğhıijklmnoöprsştuüvyz]+")
SHA256 = re.compile(r"[0-9a-f]{64}")
DATA_PATH = re.compile(r"data/(?:raw|processed)/[a-zA-Z0-9_.-]+")


def text(value):
    return isinstance(value, str) and bool(value.strip())


def known(value):
    return text(value) and value.strip().lower() != "unknown"


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_object)


def manifest_records(manifest, errors):
    if (not isinstance(manifest, dict) or type(manifest.get("schema_version")) is not int
            or manifest["schema_version"] != 1 or not isinstance(manifest.get("records"), list)):
        errors.append("Manifest must contain schema_version 1 and a records array.")
        return {}

    records = {}
    paths = set()
    for index, record in enumerate(manifest["records"]):
        label = f"Manifest record #{index + 1}"
        if not isinstance(record, dict) or FIELDS - record.keys():
            errors.append(f"{label}: required fields are missing.")
            continue
        identifier = record["id"]
        path, digest = record["path"], record["sha256"]
        if (not text(identifier) or not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", identifier)
                or identifier in records):
            errors.append(f"{label}: invalid or duplicate ID.")
            continue
        if (not all(text(record[key]) for key in ("name", "kind", "notes"))
                or any(record[key] is not None and not text(record[key])
                       for key in ("url", "version", "downloaded_at", "license", "license_evidence"))
                or not all(text(record[key]) and record[key] in STATUSES
                           for key in ("usage", "distribution"))):
            errors.append(f"{label}: invalid metadata or permission status.")
            continue
        if known(record["downloaded_at"]):
            try:
                date.fromisoformat(record["downloaded_at"])
            except ValueError:
                errors.append(f"{label}: invalid download date.")
        if (not isinstance(record["depends_on"], list)
                or not all(text(item) for item in record["depends_on"])
                or len(set(record["depends_on"])) != len(record["depends_on"])):
            errors.append(f"{label}: depends_on must contain distinct record IDs.")
            continue
        if path is not None:
            if (not text(path) or not DATA_PATH.fullmatch(path)
                    or PurePosixPath(path).name in {".", ".."} or path.lower() in paths
                    or (digest is not None and (not text(digest) or not SHA256.fullmatch(digest)))):
                errors.append(f"{label}: invalid or duplicate file path or SHA-256.")
                continue
            paths.add(path.lower())
        elif digest is not None:
            errors.append(f"{label}: SHA-256 requires a file path.")
        if text(path) and path.startswith("data/processed/") and not record["depends_on"]:
            errors.append(f"{label}: processed data requires source relationships.")
        if "approved" in (record["usage"], record["distribution"]) and not all(
            known(record[key]) for key in ("license", "license_evidence")
        ):
            errors.append(f"{label}: approved permission requires a license and evidence.")
        records[identifier] = record
    for path in (GRAPH, PUZZLES):
        if path not in paths:
            errors.append(f"{path}: missing required manifest record.")
    return records


def trace_dependencies(records, errors):
    visiting = set()
    visited = set()

    def visit(identifier):
        if identifier in visiting:
            errors.append(f"{identifier}: circular source relationship.")
            return
        if identifier in visited:
            return
        visiting.add(identifier)
        for dependency in records[identifier]["depends_on"]:
            if dependency not in records:
                errors.append(f"{identifier}: unknown source relationship: {dependency}.")
            else:
                visit(dependency)
        visiting.remove(identifier)
        visited.add(identifier)

    for identifier in records:
        visit(identifier)


def validate_files(root, records, release, errors, warnings):
    policy = errors if release else warnings
    files = {}
    for identifier, record in records.items():
        for permission in ("usage", "distribution"):
            if record[permission] != "approved":
                policy.append(f"{identifier}: {permission} is {record[permission]}.")
        path = record["path"]
        if path is None:
            continue
        try:
            file = (root / path).resolve()
            if not file.is_relative_to(root):
                errors.append(f"{path}: resolves outside the project.")
                continue
            with file.open("rb") as stream:
                actual = hashlib.file_digest(stream, "sha256").hexdigest()
        except (OSError, RuntimeError):
            errors.append(f"{path}: data file missing or unreadable.")
            continue
        if record["sha256"] is None:
            policy.append(f"{path}: SHA-256 is not recorded.")
        elif actual != record["sha256"]:
            errors.append(f"{path}: SHA-256 mismatch.")
        files[path] = file
    return files


def word(value):
    return isinstance(value, str) and WORD.fullmatch(value) is not None


def graph_edges(graph, name, errors):
    edges = set()
    if not isinstance(graph, dict) or (name == "trusted" and not graph):
        errors.append(f"{name}: expected an adjacency object with playable trusted edges.")
        return edges
    for start, targets in graph.items():
        if (not word(start) or not isinstance(targets, list) or not targets
                or not all(word(target) and target != start for target in targets)
                or len(set(targets)) != len(targets)):
            errors.append(f"{name}: invalid source or target list.")
            continue
        edges.update((start, target) for target in targets)
    return edges


def puzzle_chains(puzzles, trusted, errors):
    identifiers = set()
    chains = {}
    counts = Counter()
    if not isinstance(puzzles, list):
        errors.append("Playable puzzle pool must be an array.")
        return chains, counts
    for index, puzzle in enumerate(puzzles):
        label = f"Playable puzzle #{index + 1}"
        if not isinstance(puzzle, dict):
            errors.append(f"{label}: expected an object.")
            continue
        identifier = puzzle.get("id")
        difficulty = puzzle.get("difficulty")
        solution = puzzle.get("solution")
        if (not text(identifier) or identifier in identifiers
                or not text(difficulty) or difficulty not in LENGTHS
                or puzzle.get("review_status") != "approved"
                or type(puzzle.get("mistake_limit")) is not int or puzzle["mistake_limit"] != 6
                or not isinstance(solution, list) or len(solution) != LENGTHS[difficulty]
                or not all(word(item) for item in solution) or len(set(solution)) != len(solution)):
            errors.append(f"{label}: invalid ID, difficulty, approval, mistake limit or solution.")
            continue
        identifiers.add(identifier)
        clues = [
            {"first_letter": item[0], "length": None if difficulty == "hard" else len(item)}
            for item in solution[1:]
        ]
        if (puzzle.get("start") != solution[0] or puzzle.get("end") != solution[-1]
                or puzzle.get("clues") != clues):
            errors.append(f"{label}: endpoints or clues differ from the solution.")
        if tuple(solution) in chains:
            errors.append(f"{label}: duplicate solution chain.")
        if any(edge not in trusted for edge in zip(solution, solution[1:])):
            errors.append(f"{label}: solution contains an edge outside the trusted graph.")
        chains[tuple(solution)] = difficulty
        counts[difficulty] += 1
    if set(counts) != LENGTHS.keys():
        errors.append("Playable puzzle pool must cover all three difficulties.")
    return chains, counts


def validate_calendar(root, chains, errors):
    try:
        source = (root / CALENDAR).read_text(encoding="utf-8")
        entries = re.search(r"(?ms)^const DAILY_CHAINS = (\[.*?^\])", source)
        start = re.search(r"(?m)^const START_DATE = '([0-9-]+)'$", source)
        if not entries or not start:
            raise ValueError("expected the current TypeScript calendar literals")
        date.fromisoformat(start[1])
        calendar = ast.literal_eval(entries[1])
        if (not isinstance(calendar, list) or not calendar or not all(text(item) for item in calendar)
                or len(set(calendar)) != len(calendar)):
            raise ValueError("expected distinct, nonempty daily chains")
    except (OSError, SyntaxError, ValueError) as exc:
        errors.append(f"Daily calendar is missing or invalid: {exc}.")
        return 0

    for index, item in enumerate(calendar, 1):
        if chains.get(tuple(item.split(" "))) != "medium":
            errors.append(f"Daily calendar entry #{index}: no matching approved medium puzzle.")
    return len(calendar)


def validate_pages_rc3(root, records, graph, puzzles, trusted, errors):
    provenance = "data/processed/original_beta_provenance.csv"
    inputs = {
        "original-editorial": (None, []),
        "original-provenance": (provenance, ["original-editorial"]),
        "original-graph": (GRAPH, ["original-provenance"]),
        "original-puzzles": (PUZZLES, ["original-graph"]),
    }
    if set(records) != inputs.keys() or any(
        (records[key]["path"], records[key]["depends_on"]) != expected
        or records[key]["version"] != "original-2026-12-09-rc3"
        for key, expected in inputs.items()
    ):
        errors.append("Pages requires the standalone Original RC3 manifest and provenance.")
    calendar = re.search(r"(?ms)^const DAILY_CHAINS = (\[.*?^\])", (root / CALENDAR).read_text(encoding="utf-8"))
    if errors or graph.get("candidates") != {} or not calendar:
        errors.append("Pages requires the validated Original RC3 calendar and an empty candidate graph.")
        return
    with (root / provenance).open(encoding="utf-8-sig", newline="") as stream:
        origins = list(csv.DictReader(stream, delimiter=";"))
    if (len(origins) != len(trusted)
            or {(row.get("onceki"), row.get("sonraki")) for row in origins} != trusted
            or any(row.get("insan") != "approved" or row.get("dagitim") != "approved" for row in origins)):
        errors.append("Pages RC3 provenance must contain exactly one approved record per graph edge.")
    fingerprints = (
        (sorted(trusted), "acbf8195158c4b87f6b8c6f0a911d2a5ad1621e37524dd8b230b801687a71f37"),
        (sorted((item["id"], item["difficulty"], item["solution"]) for item in puzzles),
         "94344a30cb485314c777384708e55f63bc4e9acdd70396d3e6d2be54f53333a3"),
        (ast.literal_eval(calendar[1]), "a4a8672932722f6e06172fff025abc42a893a4fbbed9719d00e08bbb2a4161f6"),
    )
    for value, expected in fingerprints:
        encoded = json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        if hashlib.sha256(encoded).hexdigest() != expected:
            errors.append("Pages input differs from the frozen human-approved Original RC3 content.")
            break


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=("development", "release"), default="development")
    parser.add_argument("--root", type=Path, default=ROOT, help="Project root or test fixture root")
    parser.add_argument("--pages-rc3", action="store_true", help="Require the frozen, approved GitHub Pages dataset")
    args = parser.parse_args()
    if args.pages_rc3 and args.mode != "release":
        parser.error("--pages-rc3 requires release mode")
    root = args.root.resolve()
    errors, warnings = [], []
    summary = None
    try:
        records = manifest_records(read_json(root / "data/manifest.json"), errors)
        trace_dependencies(records, errors)
        files = validate_files(root, records, args.mode == "release", errors, warnings)
        if GRAPH in files and PUZZLES in files:
            graph = read_json(files[GRAPH])
            if not isinstance(graph, dict) or type(graph.get("version")) is not int or graph["version"] != 1:
                errors.append("Answer graph must be a version 1 object.")
            else:
                trusted = graph_edges(graph.get("trusted"), "trusted", errors)
                candidates = graph_edges(graph.get("candidates"), "candidates", errors)
                if trusted & candidates:
                    errors.append("Trusted and candidate graphs contain shared edges.")
                puzzles = read_json(files[PUZZLES])
                chains, counts = puzzle_chains(puzzles, trusted, errors)
                days = validate_calendar(root, chains, errors)
                if args.pages_rc3:
                    validate_pages_rc3(root, records, graph, puzzles, trusted, errors)
                summary = (
                    f"{len(trusted)} trusted edges, {len(candidates)} candidate edges, "
                    f"{sum(counts.values())} puzzles ({', '.join(f'{key}: {counts[key]}' for key in LENGTHS)}), "
                    f"{days} daily entries."
                )
    except (OSError, ValueError, RecursionError) as exc:
        errors.append(f"Could not read or validate data: {exc}.")
    if summary:
        print(summary)
    for warning in warnings:
        print(f"WARNING: {warning}")
    for error in errors:
        print(f"ERROR: {error}")
    print(f"{args.mode}: {'FAILED' if errors else 'PASSED'} ({len(errors)} errors, {len(warnings)} warnings)")
    return int(bool(errors))


if __name__ == "__main__":
    raise SystemExit(main())
