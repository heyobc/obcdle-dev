
import csv
import json

from pathlib import Path
from collections import Counter, defaultdict


ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data/processed"

REVIEW_FILE = DATA / "relation_review.csv"

# Initial manually reviewed examples
APPROVED_CHAINS = [
    "döner kapı duvar resmi dil okulu",
    "yerel saat başı açık devre dışı",
    "kesin kayıt kabul günü geçmiş zaman",
    "satış merkezi yönetim kurulu düzen kurmak",
    "ileri geri vites kolu uzun vadeli",
]

REJECTED_PAIRS = {
    ("çocuk", "bilimsel"),
    ("ağaç", "bilimsel"),
    ("zaman", "bilimsel"),
    ("doku", "bilimsel"),
}


def load_json(filename):
    with (DATA / filename).open(encoding="utf-8") as file:
        return json.load(file)


def save_json(filename, data):
    with (DATA / filename).open("w", encoding="utf-8") as file:
        json.dump(
            data,
            file,
            ensure_ascii=False,
            indent=2
        )


def load_previous_reviews():
    reviews = {}

    if REVIEW_FILE.exists():
        with REVIEW_FILE.open(
            encoding="utf-8-sig",
            newline=""
        ) as file:

            reader = csv.DictReader(file, delimiter=";")

            for row in reader:
                pair = (row["first"], row["second"])

                reviews[pair] = row["status"]

    return reviews


def main():
    puzzles = load_json("puzzle_candidates.json")
    candidates = load_json("word_graph_candidates.json")

    approved_pairs = set()

    for example in APPROVED_CHAINS:
        chain = example.split()

        approved_pairs.update(
            zip(chain, chain[1:])
        )

    usage = Counter()

    for puzzle in puzzles:
        chain = puzzle["solution"]

        usage.update(zip(chain, chain[1:]))

    previous_reviews = load_previous_reviews()

    all_pairs = (
        set(usage)
        | approved_pairs
        | REJECTED_PAIRS
        | set(previous_reviews)
    )

    rows = []
    reviewed_graph = defaultdict(set)
    statuses = Counter()

    for first, second in sorted(all_pairs):

        if second not in candidates.get(first, []):
            continue

        pair = (first, second)

        if pair in previous_reviews:
            status = previous_reviews[pair]

        elif pair in approved_pairs:
            status = "approved"

        elif pair in REJECTED_PAIRS:
            status = "rejected"

        else:
            status = "pending"

        if status not in {
            "approved", "rejected", "pending"
        }:
            raise ValueError(
                f"Invalid review status: {status}"
            )

        statuses[status] += 1

        if status == "approved":
            reviewed_graph[first].add(second)

        rows.append({
            "first": first,
            "second": second,
            "phrase": f"{first} {second}",
            "usage": usage[pair],
            "status": status
        })

    rows.sort(
        key=lambda row: (
            row["status"] != "pending",
            -row["usage"],
            row["phrase"]
        )
    )

    with REVIEW_FILE.open(
        "w",
        encoding="utf-8-sig",
        newline=""
    ) as file:

        writer = csv.DictWriter(
            file,
            fieldnames=[
                "first",
                "second",
                "phrase",
                "usage",
                "status"
            ],
            delimiter=";"
        )

        writer.writeheader()
        writer.writerows(rows)

    graph = {
        word: sorted(neighbors)
        for word, neighbors in sorted(
            reviewed_graph.items()
        )
    }

    save_json("word_graph_reviewed.json", graph)

    approved_puzzles = []

    for puzzle in puzzles:
        chain = puzzle["solution"]

        if all(
            second in graph.get(first, [])
            for first, second in zip(
                chain, chain[1:]
            )
        ):
            approved_puzzles.append({
                **puzzle,
                "review_status": "approved"
            })

    save_json(
        "puzzles_reviewed.json",
        approved_puzzles
    )

    print("===== OBCDLE RELATION REVIEW =====")

    print("Total reviewed candidates:", len(rows))
    print("Approved relations:", statuses["approved"])
    print("Rejected relations:", statuses["rejected"])
    print("Pending relations:", statuses["pending"])
    print("Approved puzzles:", len(approved_puzzles))

    print("\n===== APPROVED PUZZLES =====")

    for puzzle in approved_puzzles:
        print(" -> ".join(puzzle["solution"]))

    print("\nReview table and graph generated!")


if __name__ == "__main__":
    main()
