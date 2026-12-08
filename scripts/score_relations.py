
import csv
import json
import math
import re
import tarfile

from pathlib import Path
from collections import Counter

from build_dictionary import (
    normalize_turkish,
    is_valid_word
)


ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data/processed"
CORPUS = ROOT / "data/raw/turkish_corpus.tar.gz"

TOKEN_PATTERN = re.compile(
    r"\w+|[^\w\s]",
    re.UNICODE
)

TEST_PAIRS = [
    ("kara", "para"),
    ("kredi", "kartı"),
    ("çıkmaz", "sokak"),
    ("döner", "kapı"),
    ("kapı", "duvar"),
    ("çocuk", "bilimsel"),
    ("ağaç", "bilimsel"),
    ("göz", "kapağı"),
    ("telefon", "hattı"),
    ("ileri", "geri"),
    ("uzun", "vadeli"),
    ("yeri", "gelmek"),
]


def load_json(filename):
    with (DATA / filename).open(
        encoding="utf-8"
    ) as file:
        return json.load(file)


def save_json(filename, data):
    with (DATA / filename).open(
        "w",
        encoding="utf-8"
    ) as file:
        json.dump(
            data,
            file,
            ensure_ascii=False,
            indent=2
        )


def load_reviews():
    path = DATA / "relation_review.csv"
    reviews = {}

    if path.exists():
        with path.open(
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

                reviews[pair] = row["status"]

    return reviews


def read_corpus(candidates):
    word_counts = Counter()
    pair_counts = Counter()

    sentence_count = 0
    token_count = 0

    print("Reading Turkish corpus...")

    with tarfile.open(CORPUS, "r:gz") as archive:

        member = next(
            (
                item
                for item in archive.getmembers()
                if item.isfile()
                and item.name.endswith(
                    "-sentences.txt"
                )
            ),
            None
        )

        if member is None:
            raise RuntimeError(
                "Sentence file not found."
            )

        print("Corpus file:", member.name)

        source = archive.extractfile(member)

        if source is None:
            raise RuntimeError(
                "Could not read corpus."
            )

        with source:
            for raw_line in source:

                line = raw_line.decode("utf-8")

                parts = line.rstrip().split("\t", 1)

                if len(parts) != 2:
                    continue

                sentence = normalize_turkish(
                    parts[1]
                )

                tokens = TOKEN_PATTERN.findall(
                    sentence
                )

                sentence_count += 1

                previous = None

                for token in tokens:

                    if not is_valid_word(token):
                        previous = None
                        continue

                    token_count += 1
                    word_counts[token] += 1

                    if previous is not None:

                        pair = (previous, token)

                        if pair in candidates:
                            pair_counts[pair] += 1

                    previous = token

                if sentence_count % 100000 == 0:
                    print(
                        "Processed sentences:",
                        sentence_count
                    )

    return (
        word_counts,
        pair_counts,
        sentence_count,
        token_count
    )


def calculate_logdice(
    pair_count,
    first_count,
    second_count
):
    if pair_count == 0:
        return None

    total = first_count + second_count

    if total == 0:
        return None

    return 14 + math.log2(
        (2 * pair_count) / total
    )


def quality_score(count, logdice):
    if count == 0 or logdice is None:
        return 0.0

    frequency_score = min(
        1.0,
        math.log1p(count) / math.log1p(100)
    )

    association_score = max(
        0.0,
        min(1.0, logdice / 14)
    )

    score = (
        0.60 * frequency_score
        + 0.40 * association_score
    ) * 100

    return round(score, 2)


def classify(count, score, review):
    if review == "rejected":
        return "rejected"

    if review == "approved":
        return "approved"

    if count >= 10 and score >= 75:
        return "high_candidate"

    if count >= 3 and score >= 50:
        return "medium_candidate"

    return "low_candidate"


def main():
    graph = load_json(
        "word_graph_candidates.json"
    )

    candidates = {
        (first, second)
        for first, neighbors in graph.items()
        for second in neighbors
    }

    reviews = load_reviews()

    # Explicit gameplay rejection
    reviews[("kapı", "duvar")] = "rejected"

    (
        word_counts,
        pair_counts,
        sentence_count,
        token_count
    ) = read_corpus(
        candidates | set(TEST_PAIRS)
    )

    if sentence_count == 0:
        raise RuntimeError(
            "No valid corpus sentences found."
        )

    results = []
    statuses = Counter()

    for first, second in sorted(candidates):

        pair = (first, second)

        count = pair_counts[pair]

        logdice = calculate_logdice(
            count,
            word_counts[first],
            word_counts[second]
        )

        score = quality_score(
            count,
            logdice
        )

        review = reviews.get(
            pair,
            "pending"
        )

        status = classify(
            count,
            score,
            review
        )

        statuses[status] += 1

        results.append({
            "first": first,
            "second": second,
            "phrase": f"{first} {second}",
            "frequency": count,
            "first_frequency": word_counts[first],
            "second_frequency": word_counts[second],
            "logdice": (
                round(logdice, 3)
                if logdice is not None
                else None
            ),
            "quality_score": score,
            "status": status
        })

    results.sort(
        key=lambda row: (
            -row["quality_score"],
            -row["frequency"],
            row["phrase"]
        )
    )

    save_json(
        "relation_scores.json",
        results
    )

    csv_path = DATA / "relation_scores.csv"

    with csv_path.open(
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
                "frequency",
                "first_frequency",
                "second_frequency",
                "logdice",
                "quality_score",
                "status"
            ],
            delimiter=";"
        )

        writer.writeheader()
        writer.writerows(results)

    report = {
        "sentences": sentence_count,
        "tokens": token_count,
        "total_relations": len(candidates),
        "observed_relations": sum(
            pair_counts[pair] > 0
            for pair in candidates
        ),
        "status_counts": dict(statuses)
    }

    save_json(
        "phrase_quality_report.json",
        report
    )

    print("\n===== PHRASE QUALITY REPORT =====")

    for key, value in report.items():
        print(f"{key}: {value}")

    print("\n===== TOP 20 RELATIONS =====")

    top_results = [
        row for row in results
        if row["status"] != "rejected"
    ][:20]

    for row in top_results:
        print(
            f'{row["phrase"]:25}'
            f' count={row["frequency"]:6}'
            f' score={row["quality_score"]:6}'
            f' {row["status"]}'
        )

    print("\n===== TEST PAIRS =====")

    lookup = {
        (row["first"], row["second"]): row
        for row in results
    }

    for pair in TEST_PAIRS:

        count = pair_counts[pair]

        logdice = calculate_logdice(
            count,
            word_counts[pair[0]],
            word_counts[pair[1]]
        )

        score = quality_score(
            count,
            logdice
        )

        row = lookup.get(pair)

        status = (
            row["status"]
            if row
            else "not_in_graph"
        )

        print(
            f'{" ".join(pair):25}'
            f' count={count:6}'
            f' score={score:6}'
            f' {status}'
        )

    print("\nPhrase quality scoring completed!")


if __name__ == "__main__":
    main()
