
import csv
import json
import argparse
import webbrowser

from datetime import datetime, timezone
from collections import Counter
from pathlib import Path
from urllib.parse import urlencode

from score_relations import (
    ROOT,
    load_json,
    normalize_turkish,
    is_valid_word,
    save_json
)

from generate_quality_puzzles import get_edges

from build_expanded_graph import is_blocked


# ==========================================
# CONFIGURATION
# ==========================================

DATA = ROOT / "data/processed"

REVIEW_FILE = DATA / "tdk_validation_review.csv"

TDK_BASE_URL = "https://sozluk.gov.tr/"

FIELDS = [
    "first",
    "second",
    "phrase",
    "quality_score",
    "graph_status",
    "game_usage",
    "tdk_status",
    "game_decision",
    "evidence_type",
    "source_url",
    "notes",
    "reviewed_at"
]

VALID_STATUSES = {
    "verified",
    "rejected",
    "unverified"
}

VALID_DECISIONS = {
    "approved",
    "rejected",
    "pending"
}

EVIDENCE_TYPES = {
    "dictionary_entry",
    "compound",
    "idiom",
    "proverb",
    "word_only",
    "not_found",
    "manual",
    ""
}

REVIEW_LIMIT = 100


# ==========================================
# TDK SEARCH LINKS
# ==========================================

def create_tdk_url(query):

    return TDK_BASE_URL + "?" + urlencode({
        "aranan": query
    })


def normalize_pair(first, second):

    first = normalize_turkish(first)
    second = normalize_turkish(second)

    if not is_valid_word(first):
        raise ValueError("Invalid first word.")

    if not is_valid_word(second):
        raise ValueError("Invalid second word.")

    return first, second


# ==========================================
# REVIEW STORAGE
# ==========================================

def load_reviews():

    records = {}

    if not REVIEW_FILE.exists():
        return records

    with REVIEW_FILE.open(
        encoding="utf-8-sig",
        newline=""
    ) as file:

        reader = csv.DictReader(
            file,
            delimiter=";"
        )

        for row in reader:

            pair = (
                row["first"],
                row["second"]
            )

            records[pair] = row

    return records


def save_reviews(records):

    REVIEW_FILE.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    temporary = REVIEW_FILE.with_suffix(".tmp")

    with temporary.open(
        "w",
        encoding="utf-8-sig",
        newline=""
    ) as file:

        writer = csv.DictWriter(
            file,
            fieldnames=FIELDS,
            delimiter=";"
        )

        writer.writeheader()

        writer.writerows(
            sorted(
                records.values(),
                key=lambda row: (
                    row["tdk_status"] != "unverified",
                    -int(row["game_usage"]),
                    -float(row["quality_score"]),
                    row["phrase"]
                )
            )
        )

    temporary.replace(REVIEW_FILE)


# ==========================================
# LOAD EXISTING GRAPH
# ==========================================

def load_scores():

    records = load_json(
        "expanded_relation_scores.json"
    )

    return {
        (row["first"], row["second"]): row
        for row in records
    }


def load_game_usage():

    puzzles = load_json(
        "puzzles_playable.json"
    )

    usage = Counter()

    for puzzle in puzzles:

        if puzzle["review_status"] != "approved":
            continue

        usage.update(
            get_edges(puzzle["solution"])
        )

    return usage


def create_review_row(
    pair,
    scores,
    usage
):

    first, second = pair

    source = scores.get(pair, {})

    return {
        "first": first,
        "second": second,
        "phrase": f"{first} {second}",

        "quality_score": source.get(
            "quality_score", 0
        ),

        "graph_status": source.get(
            "status", "unknown"
        ),

        "game_usage": usage[pair],

        "tdk_status": "unverified",

        "game_decision": "pending",

        "evidence_type": "",

        "source_url": create_tdk_url(
            f"{first} {second}"
        ),

        "notes": "",

        "reviewed_at": ""
    }


# ==========================================
# PREPARE REVIEW QUEUE
# ==========================================

def initialize_reviews():

    scores = load_scores()
    usage = load_game_usage()

    reviews = load_reviews()

    ranked = sorted(
        scores,
        key=lambda pair: (
            -usage[pair],
            -scores[pair]["quality_score"],
            pair
        )
    )

    eligible = [
        pair
        for pair in ranked
        if not is_blocked(pair)
        and scores[pair]["status"] != "rejected"
    ]

    # Review every active gameplay relation.
    targets = set(usage)

    # Include additional high-priority relations.
    targets.update(
        eligible[:REVIEW_LIMIT]
    )

    for pair in sorted(targets):

        current = create_review_row(
            pair,
            scores,
            usage
        )

        if pair in reviews:

            old = reviews[pair]

            for field in [
                "tdk_status",
                "game_decision",
                "evidence_type",
                "source_url",
                "notes",
                "reviewed_at"
            ]:

                current[field] = old.get(
                    field,
                    current[field]
                )

        reviews[pair] = current

    save_reviews(reviews)

    print("Playable relations:", len(usage))
    print("Review queue:", len(reviews))

    print("\nTDK review initialized.")


# ==========================================
# MANUAL LOOKUP
# ==========================================

def lookup(first, second):

    first, second = normalize_pair(
        first,
        second
    )

    phrase = f"{first} {second}"

    url = create_tdk_url(phrase)

    print("\nPhrase:", phrase)

    print("Phrase URL:", url)

    print(
        "First word:",
        create_tdk_url(first)
    )

    print(
        "Second word:",
        create_tdk_url(second)
    )

    # Opens the official dictionary in the browser.
    # No automatic scraping or API requests.

    webbrowser.open(url)


# ==========================================
# RECORD REVIEW RESULT
# ==========================================

def record_review(
    first,
    second,
    status,
    decision,
    evidence,
    notes
):

    pair = normalize_pair(first, second)

    if status not in VALID_STATUSES:
        raise ValueError("Invalid TDK status.")

    if decision not in VALID_DECISIONS:
        raise ValueError("Invalid game decision.")

    if evidence not in EVIDENCE_TYPES:
        raise ValueError("Invalid evidence type.")

    if status == "verified" and evidence not in {
        "dictionary_entry",
        "compound",
        "idiom",
        "proverb"
    }:
        raise ValueError(
            "Verified relations require phrase-level evidence."
        )

    if evidence == "not_found" and status != "unverified":
        raise ValueError(
            "Not found does not prove a relation is invalid."
        )

    scores = load_scores()
    usage = load_game_usage()

    if decision == "approved" and (
        is_blocked(pair)
        or scores.get(pair, {}).get("status") == "rejected"
    ):
        raise ValueError(
            "Blocked or rejected relations cannot be approved."
        )

    reviews = load_reviews()

    row = reviews.get(pair)

    if row is None:

        row = create_review_row(
            pair,
            scores,
            usage
        )

    row.update({
        "tdk_status": status,
        "game_decision": decision,
        "evidence_type": evidence,
        "notes": notes,

        "reviewed_at": datetime.now(
            timezone.utc
        ).isoformat()
    })

    reviews[pair] = row

    save_reviews(reviews)

    print("\nReview saved:")

    print(
        json.dumps(
            row,
            ensure_ascii=False,
            indent=2
        )
    )


# ==========================================
# EXPORT VALIDATION RESULTS
# ==========================================

def export_validation():

    reviews = load_reviews()

    scores = load_scores()

    output = []

    for pair, row in sorted(reviews.items()):

        record = {
            **row,

            "quality_score": float(
                row["quality_score"]
            ),

            "game_usage": int(
                row["game_usage"]
            )
        }

        record["blocked"] = (
            is_blocked(pair)
            or scores.get(
                pair, {}
            ).get("status") == "rejected"
        )

        record["eligible_for_gameplay"] = (
            record["game_decision"] == "approved"
            and not record["blocked"]
        )

        output.append(record)

    save_json(
        "tdk_validation_results.json",
        output
    )

    report = {
        "total_reviewed_records": len(output),

        "tdk_status_counts": dict(
            Counter(
                row["tdk_status"]
                for row in output
            )
        ),

        "game_decision_counts": dict(
            Counter(
                row["game_decision"]
                for row in output
            )
        ),

        "eligible_relations": sum(
            row["eligible_for_gameplay"]
            for row in output
        )
    }

    save_json(
        "tdk_validation_report.json",
        report
    )

    print(
        json.dumps(
            report,
            ensure_ascii=False,
            indent=2
        )
    )


# ==========================================
# REPORT
# ==========================================

def show_report():

    reviews = load_reviews()

    print("\n===== TDK VALIDATION =====")

    print("Total relations:", len(reviews))

    statuses = Counter(
        row["tdk_status"]
        for row in reviews.values()
    )

    decisions = Counter(
        row["game_decision"]
        for row in reviews.values()
    )

    print("\nTDK status:")

    for status, count in statuses.items():
        print(f"{status}: {count}")

    print("\nGame decisions:")

    for status, count in decisions.items():
        print(f"{status}: {count}")

    pending = [
        row for row in reviews.values()
        if row["tdk_status"] == "unverified"
        and row["game_decision"] == "pending"
    ]

    pending.sort(
        key=lambda row: (
            -int(row["game_usage"]),
            -float(row["quality_score"]),
            row["phrase"]
        )
    )

    print("\nTop 20 relations to review:")

    for row in pending[:20]:

        print(
            f'{row["phrase"]:25}'
            f' usage={row["game_usage"]:3}'
            f' score={row["quality_score"]}'
        )


# ==========================================
# COMMAND LINE
# ==========================================

def main():

    parser = argparse.ArgumentParser(
        description="OBCDLE TDK Validation Engine"
    )

    commands = parser.add_subparsers(
        dest="command",
        required=True
    )

    commands.add_parser("init")
    commands.add_parser("report")
    commands.add_parser("export")

    lookup_parser = commands.add_parser("lookup")

    lookup_parser.add_argument("first")
    lookup_parser.add_argument("second")

    mark = commands.add_parser("mark")

    mark.add_argument("first")
    mark.add_argument("second")

    mark.add_argument(
        "--status",
        choices=sorted(VALID_STATUSES),
        required=True
    )

    mark.add_argument(
        "--decision",
        choices=sorted(VALID_DECISIONS),
        default="pending"
    )

    mark.add_argument(
        "--evidence",
        choices=sorted(EVIDENCE_TYPES),
        default=""
    )

    mark.add_argument(
        "--notes",
        default=""
    )

    args = parser.parse_args()

    if args.command == "init":

        initialize_reviews()

    elif args.command == "lookup":

        lookup(args.first, args.second)

    elif args.command == "mark":

        record_review(
            args.first,
            args.second,
            args.status,
            args.decision,
            args.evidence,
            args.notes
        )

    elif args.command == "report":

        show_report()

    elif args.command == "export":

        export_validation()


if __name__ == "__main__":
    main()
