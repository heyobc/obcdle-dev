"""Freeze the local Original RC and stage a release only with recorded approvals."""

import argparse
from collections import Counter, defaultdict
import csv
from datetime import date
import hashlib
import json
from pathlib import Path
import re
from shutil import copytree
import subprocess
import sys
from tempfile import TemporaryDirectory

from build_chain_playtest import paths as graph_paths, signature
from build_original_playtest import BATCH, CAPACITY_BATCH, REVISION_BATCH, read_editorial
from validate_release_data import CALENDAR, GRAPH, LENGTHS, PUZZLES, ROOT, graph_edges, known, puzzle_chains, read_json

VERSION = "original-2026-12-09-rc1"
DATA = ROOT / "data/processed"
WORK = DATA / VERSION
RC2 = DATA / "original-2026-12-09-rc2"
RC3 = DATA / "original-2026-12-09-rc3"
FILES = (
    "editorial.txt", "revision.txt", "capacity.txt", "quarantine.csv", "quarantine_provenance.csv",
    "provenance.csv", "answer_graph.json", "puzzles.json",
)
FIELDS = ("id", "onceki", "sonraki", "gunluk", "zor", "orta", "kolay", "karar", "inceleyen")
LEVELS = {"hard": "zor", "medium": "orta", "easy": "kolay"}


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def rows(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream, delimiter=";"))


def pair(row):
    return row["onceki"], row["sonraki"]


def dump(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def write_csv(path, fields, records):
    with path.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, delimiter=";")
        writer.writeheader()
        writer.writerows(records)


def links(chain):
    return zip(chain, chain[1:])


def release_puzzle(item):
    puzzle = {key: item[key] for key in ("id", "difficulty", "start", "end", "clues", "solution", "mistake_limit")}
    last = item["solution"][-1]
    puzzle["clues"] = [*item["clues"], {
        "first_letter": last[0], "length": None if item["difficulty"] == "hard" else len(last),
    }]
    return dict(puzzle, review_status="approved", source="obcdle_original")


def inspect(paths):
    graph = read_json(paths["answer_graph.json"])
    puzzles = read_json(paths["puzzles.json"])
    provenance = rows(paths["provenance.csv"])
    quarantine = rows(paths["quarantine.csv"])
    held = {pair(row) for row in quarantine}
    batches = {}
    for name, batch in (("editorial", BATCH), ("revision", REVISION_BATCH), ("capacity", CAPACITY_BATCH)):
        for chain in read_editorial(name):
            for edge in links(chain):
                batches.setdefault(edge, batch)
    errors = []
    trusted = graph_edges(graph.get("trusted"), "trusted", errors)
    if graph.get("scope") != "obcdle_original" or graph.get("version") != 1 or graph.get("candidates") != {}:
        errors.append("Expected an Original-only version 1 graph and empty candidate graph.")
    if len(held) != 42 or len(quarantine) != len(held) or not held <= batches.keys():
        errors.append("RC1 requires the 42 distinct Original quarantine entries.")
    if {pair(row) for row in rows(paths["quarantine_provenance.csv"])} != held:
        errors.append("Quarantine provenance differs from the quarantine list.")
    if trusted != batches.keys() - held or {pair(row) for row in provenance} != trusted or len(provenance) != len(trusted):
        errors.append("Trusted graph differs from the clean Original editorial sources or provenance.")
    for row in provenance:
        expected = "original-" + hashlib.sha256("\0".join(pair(row)).encode("utf-8")).hexdigest()
        if (row["id"] != expected or row["parti"] != batches.get(pair(row))
                or row["insan"] != "bekliyor" or row["dagitim"] != "pending_review"):
            errors.append("Unexpected Original provenance ID, batch or approval status.")
            break
    if not all(puzzle.get("review_status") == "original_local" and puzzle.get("source") == "obcdle_original"
               and puzzle.get("distribution") == "pending_review" for puzzle in puzzles):
        errors.append("Expected local Original puzzle records.")
    # Check structure with the existing production validator in memory only.
    _, counts = puzzle_chains([release_puzzle(item) for item in puzzles], trusted, errors)
    daily = [item for item in puzzles if "daily_order" in item]
    if (len(daily) != 21 or any(type(item["daily_order"]) is not int or item["difficulty"] != "medium" for item in daily)
            or {item["daily_order"] for item in daily} != set(range(1, 22))):
        errors.append("RC1 requires 21 distinct and contiguous medium daily entries.")
    if errors:
        raise ValueError("\n".join(errors[:10]) + f"\n{len(errors)} validation errors.")
    return provenance, puzzles, sorted(daily, key=lambda item: item["daily_order"]), counts


def freeze(paths, provenance, puzzles):
    snapshot = {"version": VERSION, "files": {name: digest(path) for name, path in paths.items()}}
    lock = WORK / "snapshot.json"
    if lock.exists():
        if read_json(lock) != snapshot:
            raise ValueError("Frozen Original data changed. Review it under a new RC version.")
        return
    if WORK.exists():
        raise ValueError("An incomplete RC folder already exists.")
    frequencies = defaultdict(Counter)
    for puzzle in puzzles:
        for edge in links(puzzle["solution"]):
            frequencies[edge][LEVELS[puzzle["difficulty"]]] += 1
            frequencies[edge]["gunluk"] += int("daily_order" in puzzle)
    review = [dict(id=row["id"], onceki=row["onceki"], sonraki=row["sonraki"],
                   **{key: frequencies[pair(row)][key] for key in ("gunluk", "zor", "orta", "kolay")},
                   karar="pending_review", inceleyen="") for row in provenance]
    review.sort(key=lambda row: tuple(-row[key] for key in ("gunluk", "zor", "orta", "kolay")) + pair(row))
    WORK.mkdir()
    write_csv(WORK / "baglanti_onayi.csv", FIELDS, review)
    dump(WORK / "haklar.json", {
        "version": VERSION, "snapshot_sha256": None, "usage": "pending_review", "distribution": "pending_review",
        "license": None, "evidence": None, "daily_start": None,
    })
    dump(lock, snapshot)


def review_rows(provenance, directory=WORK):
    decisions = rows(directory / "baglanti_onayi.csv")
    originals = {(row["id"], pair(row)) for row in provenance}
    if (len(decisions) != len(originals) or {(row["id"], pair(row)) for row in decisions} != originals
            or any(row["karar"] not in {"approved", "rejected", "pending_review"}
                   or (row["karar"] != "pending_review" and not known(row["inceleyen"])) for row in decisions)):
        raise ValueError("Invalid review rows or missing human reviewer.")
    return decisions


def prioritized_pending(puzzles, approved, pending, usage):
    remaining = [(item["difficulty"], item["solution"][0], set(links(item["solution"])) - approved)
                 for item in puzzles]
    complete = Counter(level for level, _, missing in remaining if not missing)
    selected = []
    while pending and len(selected) < 200:
        scores = defaultdict(dict)
        for level, start, missing in remaining:
            for edge in missing:
                key = level, start
                weight = 1 / (len(missing) ** 2 * (1 + complete[level]))
                scores[edge][key] = max(scores[edge].get(key, 0), weight)
        best = min(pending, key=lambda edge: (-sum(scores[edge].values()), -usage[edge], edge))
        pending.remove(best)
        selected.append(best)
        for level, _, missing in remaining:
            if best in missing:
                missing.remove(best)
                if not missing:
                    complete[level] += 1
    return selected


def reviewed_playtest(provenance, puzzles, daily, original_graph, output=RC2):
    parent = RC2 if output == RC3 else WORK
    review_directory = output if output == RC3 else WORK
    decisions = review_rows(provenance, review_directory)
    if output == RC3:
        snapshot = read_json(parent / "snapshot.json")
        if (snapshot["review_sha256"] != digest(WORK / "baglanti_onayi.csv")
                or any(digest(parent / name) != expected for name, expected in snapshot["files"].items())):
            raise ValueError("RC2 snapshot or decisions changed.")
        previous = {pair(row): row for row in review_rows(provenance)}
        if any(previous[pair(row)]["karar"] != "pending_review" and previous[pair(row)] != row for row in decisions):
            raise ValueError("RC3 cannot change previous human decisions.")
    rejected = {pair(row): row for row in decisions if row["karar"] == "rejected"}
    approved = {pair(row) for row in decisions if row["karar"] == "approved"}
    trusted = {first: [second for second in targets if (first, second) not in rejected]
               for first, targets in original_graph["trusted"].items()}
    graph = dict(original_graph, trusted={first: targets for first, targets in trusted.items() if targets})
    kept = [item for item in puzzles if not set(links(item["solution"])) & rejected.keys()]
    calendar = [item for item in daily if set(links(item["solution"])) <= approved]
    orders = {item["id"]: index for index, item in enumerate(calendar, 1)}
    clue_counts = Counter((item["difficulty"], signature(item["solution"], item["difficulty"])) for item in kept)
    for item in kept:
        item.pop("daily_order", None)
        item["solution_count"] = clue_counts[item["difficulty"], signature(item["solution"], item["difficulty"])]
        if item["id"] in orders:
            item["daily_order"] = orders[item["id"]]

    usage = Counter(edge for item in kept for edge in links(item["solution"]))
    pending = {pair(row) for row in decisions if row["karar"] == "pending_review"}
    pending = (prioritized_pending(kept, approved, pending, usage) if output == RC3
               else sorted(pending, key=lambda edge: (-usage[edge], edge)))
    output.mkdir(exist_ok=True)
    write_csv(output / "sonraki_inceleme.csv", ("sira", "onceki", "sonraki", "kullanim"), (
        dict(sira=index, onceki=edge[0], sonraki=edge[1], kullanim=usage[edge])
        for index, edge in enumerate(pending[:200], 1)
    ))
    previous = rows(DATA / "obcdle_original_quarantine_provenance.csv")
    origin_by_pair = {pair(row): row for row in provenance}
    fields = (*previous[0], "inceleyen", "inceleme_tarihi")
    additions = [dict(origin_by_pair[edge], insan="rejected", neden=decision["gerekce"],
                      inceleyen=decision["inceleyen"], inceleme_tarihi=decision["inceleme_tarihi"])
                 for edge, decision in rejected.items()]
    write_csv(output / "quarantine_provenance.csv", fields, previous + additions)
    removed = [item for item in puzzles if set(links(item["solution"])) & rejected.keys()]
    dynamic = {level: [" ".join(chain) for chain in graph_paths(original_graph["trusted"], length)
                       if set(links(chain)) & rejected.keys()] for level, length in LENGTHS.items()}
    dump(output / "etkilenen_bulmacalar.json", {
        "classic": removed,
        "unlimited_paths": dynamic,
        "daily": [item for item in removed if "daily_order" in item],
    })
    dump(output / "answer_graph.json", graph)
    dump(output / "puzzles.json", kept)
    dump(output / "snapshot.json", {
        "version": output.name,
        "parent_snapshot_sha256": digest(parent / "snapshot.json"),
        "review_sha256": digest(review_directory / "baglanti_onayi.csv"),
        "files": {name: digest(output / name) for name in ("answer_graph.json", "puzzles.json", "quarantine_provenance.csv")},
    })
    print(f"{output.name}: {dict(Counter(item['difficulty'] for item in kept))}, {len(calendar)} daily; "
          f"{dict(Counter(item['difficulty'] for item in removed))} classic removed; "
          f"dynamic paths removed: {dict((level, len(items)) for level, items in dynamic.items())}.")

    if output == RC3:
        approved_graph = defaultdict(list)
        for first, second in sorted(approved):
            approved_graph[first].append(second)
        metrics = {
            "trusted_edges": sum(map(len, graph["trusted"].values())),
            "playable": dict(Counter(item["difficulty"] for item in kept)),
            "human_approved": dict(Counter(item["difficulty"] for item in kept
                                           if set(links(item["solution"])) <= approved)),
            "human_approved_daily": len(calendar),
            "human_approved_unlimited_paths": {level: sum(1 for _ in graph_paths(approved_graph, length))
                                                for level, length in LENGTHS.items()},
        }
        dump(output / "metrics.json", metrics)
        print(json.dumps(metrics, ensure_ascii=False))


def rc3_beta_content(provenance):
    snapshot = read_json(RC3 / "snapshot.json")
    if (snapshot.get("version") != RC3.name
            or snapshot.get("parent_snapshot_sha256") != digest(RC2 / "snapshot.json")
            or snapshot.get("review_sha256") != digest(RC3 / "baglanti_onayi.csv")
            or any(snapshot["files"].get(name) != digest(RC3 / name)
                   for name in ("answer_graph.json", "puzzles.json", "quarantine_provenance.csv"))):
        raise ValueError("RC3 dataset no longer matches its frozen snapshot.")
    decisions = review_rows(provenance, RC3)
    approved = {pair(row) for row in decisions if row["karar"] == "approved"}
    errors = []
    graph = read_json(RC3 / "answer_graph.json")
    trusted = graph_edges(graph.get("trusted"), "trusted", errors)
    if graph.get("scope") != "obcdle_original" or graph.get("candidates") != {} or not approved <= trusted:
        errors.append("RC3 human-approved edges must belong to the Original trusted graph.")
    puzzles = read_json(RC3 / "puzzles.json")
    daily = sorted((item for item in puzzles if "daily_order" in item), key=lambda item: item["daily_order"])
    chosen = [item for item in puzzles if set(links(item["solution"])) <= approved]
    _, counts = puzzle_chains([release_puzzle(item) for item in chosen], approved, errors)
    if (Counter(row["karar"] for row in decisions) != {"approved": 265, "rejected": 12, "pending_review": 895}
            or counts != {"easy": 346, "medium": 254, "hard": 118}
            or [item["daily_order"] for item in daily] != list(range(1, 20))
            or any(item not in chosen or item["difficulty"] != "medium" for item in daily)):
        errors.append("RC3 approved edge, playable puzzle or daily counts changed.")
    if errors:
        raise ValueError("\n".join(errors[:10]))
    adjacency = defaultdict(list)
    for first, second in sorted(approved):
        adjacency[first].append(second)
    return approved, adjacency, chosen, daily


def stage(provenance):
    rights = read_json(RC3 / "haklar.json")
    if (rights.get("version") != RC3.name or rights.get("snapshot_sha256") != digest(RC3 / "snapshot.json")
            or any(rights.get(key) != "approved" for key in ("usage", "distribution"))
            or not all(known(rights.get(key)) for key in ("license", "evidence", "daily_start"))):
        raise ValueError("RC3 rights, documentary evidence, snapshot SHA-256 and daily start approval are required.")
    start = date.fromisoformat(rights["daily_start"])
    approved, trusted, chosen, daily = rc3_beta_content(provenance)
    output = RC3 / "package"
    if output.exists():
        raise ValueError("A package already exists for this RC.")
    runtime = [release_puzzle(item) for item in chosen]
    with TemporaryDirectory(dir=RC3) as temp:
        root = Path(temp)
        dump(root / GRAPH, {"version": 1, "trusted": trusted, "candidates": {}})
        dump(root / PUZZLES, runtime)
        origin = "data/processed/original_beta_provenance.csv"
        write_csv(root / origin, list(provenance[0]),
                  [dict(row, insan="approved", dagitim="approved") for row in provenance if pair(row) in approved])

        records = []
        for name, path, dependencies in (
            ("original-editorial", None, []),
            ("original-provenance", origin, ["original-editorial"]),
            ("original-graph", GRAPH, ["original-provenance"]),
            ("original-puzzles", PUZZLES, ["original-graph"]),
        ):
            records.append(dict(id=name, name=name, url=None, version=RC3.name, downloaded_at=None,
                                license=rights["license"], license_evidence=rights["evidence"], path=path,
                                sha256=digest(root / path) if path else None,
                                kind="editorial" if path is None else "derived", depends_on=dependencies,
                                usage="approved", distribution="approved",
                                notes="Original RC snapshot SHA-256: " + rights["snapshot_sha256"]))
        dump(root / "data/manifest.json", {"schema_version": 1, "records": records})

        old = (ROOT / CALENDAR).read_text(encoding="utf-8")
        calendar = "\n".join(f"  '{' '.join(item['solution'])}'," for item in daily)
        new, count = re.subn(r"(?ms)^const DAILY_CHAINS = \[.*?^\]", f"const DAILY_CHAINS = [\n{calendar}\n]", old)
        new, starts = re.subn(r"(?m)^const START_DATE = '[0-9-]+'$", f"const START_DATE = '{start.isoformat()}'", new)
        if count != 1 or starts != 1:
            raise ValueError("Production calendar format changed.")
        calendar_path = root / CALENDAR
        calendar_path.parent.mkdir(parents=True)
        calendar_path.write_text(new, encoding="utf-8")
        subprocess.run([sys.executable, str(ROOT / "scripts/validate_release_data.py"), "--root", str(root),
                        "--mode", "release"], check=True)
        files = (GRAPH, PUZZLES, origin, CALENDAR, "data/manifest.json")
        (root / "SHA256SUMS").write_text(
            "".join(f"{digest(root / path)}  {path}\n" for path in files), encoding="utf-8",
        )
        copytree(root, output)
    print(f"{output.name}: {len(approved)} approved pairs and {len(chosen)} puzzles.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--check-rc3", action="store_true", help="Validate the human-approved RC3 subset without writing a package")
    action.add_argument("--stage", action="store_true", help="Create the separate package after manual approvals")
    action.add_argument("--reviewed-playtest", nargs="?", const="rc2", choices=("rc2", "rc3"),
                        help="Apply human decisions to a separate local playtest pool")
    args = parser.parse_args()
    paths = {name: DATA / f"obcdle_original_{name}" for name in FILES}
    try:
        provenance, puzzles, daily, counts = inspect(paths)
        freeze(paths, provenance, puzzles)
        if args.reviewed_playtest:
            reviewed_playtest(provenance, puzzles, daily, read_json(paths["answer_graph.json"]),
                              RC3 if args.reviewed_playtest == "rc3" else RC2)
        elif args.stage:
            stage(provenance)
        elif args.check_rc3:
            approved, trusted, chosen, calendar = rc3_beta_content(provenance)
            unlimited = {level: sum(1 for _ in graph_paths(trusted, length)) for level, length in LENGTHS.items()}
            print(f"RC3: {len(approved)} approved edges, {len(chosen)} puzzles, {len(calendar)} daily, "
                  f"{unlimited} Unlimited paths.")
        else:
            print(f"{VERSION}: {len(provenance)} edge records, {dict(counts)}, {len(daily)} daily.")
    except (OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Original beta: {error}\n")


if __name__ == "__main__":
    main()
