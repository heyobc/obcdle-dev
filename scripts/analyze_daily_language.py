
import bz2
from collections import Counter

from score_relations import (
    ROOT,
    TOKEN_PATTERN,
    normalize_turkish,
    is_valid_word,
    load_json,
    save_json,
    calculate_logdice,
    quality_score,
    classify
)


CORPUS = ROOT / "data/raw/tatoeba_turkish.tsv.bz2"

TEST_PAIRS = [
    ("döner", "kapı"),
    ("kapı", "duvar"),
    ("kara", "para"),
    ("kredi", "kartı"),
    ("telefon", "hattı"),
    ("çıkmaz", "sokak"),
    ("göz", "kapağı"),
    ("renkli", "cam"),
    ("cam", "şişe"),
    ("şişe", "kapağı"),
    ("japon", "yeni"),
    ("başı", "açık"),
    ("yolu", "açık"),
    ("ileri", "geri"),
    ("uzun", "vadeli"),
]


def read_daily_corpus(candidates):
    word_counts = Counter()
    pair_counts = Counter()

    sentences = 0
    tokens = 0

    print("Reading Tatoeba corpus...")

    with bz2.open(
        CORPUS,
        mode="rt",
        encoding="utf-8"
    ) as file:

        for line in file:

            parts = line.rstrip("\r\n").split("\t", 2)

            if len(parts) == 3 and parts[1] == "tur":
                sentence = parts[2]
            elif len(parts) == 2:
                sentence = parts[1]
            else:
                continue

            sentence = normalize_turkish(sentence)

            words = TOKEN_PATTERN.findall(sentence)

            previous = None
            sentences += 1

            for word in words:

                if not is_valid_word(word):
                    previous = None
                    continue

                word_counts[word] += 1
                tokens += 1

                if previous is not None:

                    pair = (previous, word)

                    if pair in candidates:
                        pair_counts[pair] += 1

                previous = word

            if sentences % 100000 == 0:
                print("Processed sentences:", sentences)

    return word_counts, pair_counts, sentences, tokens


def main():

    records = load_json("relation_scores.json")

    news_report = load_json(
        "phrase_quality_report.json"
    )

    candidates = {
        (row["first"], row["second"])
        for row in records
    }

    word_counts, pair_counts, sentences, tokens = (
        read_daily_corpus(
            candidates | set(TEST_PAIRS)
        )
    )

    if sentences == 0 or tokens == 0:
        raise RuntimeError(
            "No valid Tatoeba sentences found."
        )

    news_tokens = news_report["tokens"]

    # Adjust frequencies for corpus size.
    frequency_scale = news_tokens / tokens

    results = []
    upgraded = []
    newly_observed = 0

    statuses = Counter()

    for row in records:

        first = row["first"]
        second = row["second"]

        pair = (first, second)

        daily_count = pair_counts[pair]

        daily_logdice = calculate_logdice(
            daily_count,
            word_counts[first],
            word_counts[second]
        )

        normalized_count = (
            daily_count * frequency_scale
        )

        daily_score = quality_score(
            normalized_count,
            daily_logdice
        )

        news_score = row["quality_score"]

        # Keep the stronger source only when
        # daily-language evidence is sufficient.
        combined_score = (
            max(news_score, daily_score)
            if daily_count >= 3
            else news_score
        )

        news_status = row["status"]

        if news_status in {"approved", "rejected"}:

            status = news_status

        else:

            status = classify(
                max(row["frequency"], daily_count),
                combined_score,
                "pending"
            )

        result = {
            **row,
            "news_score": news_score,
            "news_frequency": row["frequency"],
            "daily_frequency": daily_count,
            "daily_frequency_per_million": round(
                daily_count / tokens * 1000000,
                3
            ),
            "daily_logdice": (
                round(daily_logdice, 3)
                if daily_logdice is not None
                else None
            ),
            "daily_score": daily_score,
            "quality_score": combined_score,
            "status": status
        }

        results.append(result)
        statuses[status] += 1

        if row["frequency"] == 0 and daily_count > 0:
            newly_observed += 1

        if (
            news_status == "low_candidate"
            and status in {
                "high_candidate",
                "medium_candidate"
            }
        ):
            upgraded.append(result)

    upgraded.sort(
        key=lambda row: -row["quality_score"]
    )

    results.sort(
        key=lambda row: -row["quality_score"]
    )

    save_json(
        "combined_relation_scores.json",
        results
    )

    report = {
        "news_tokens": news_tokens,
        "daily_sentences": sentences,
        "daily_tokens": tokens,
        "total_relations": len(records),
        "observed_in_daily": sum(
            pair_counts[pair] > 0
            for pair in candidates
        ),
        "newly_observed": newly_observed,
        "upgraded_relations": len(upgraded),
        "status_counts": dict(statuses)
    }

    save_json(
        "daily_language_report.json",
        report
    )

    print("\n===== DAILY LANGUAGE REPORT =====")

    for key, value in report.items():
        print(f"{key}: {value}")

    print("\n===== TOP 30 UPGRADED RELATIONS =====")

    for row in upgraded[:30]:

        print(
            f'{row["phrase"]:25}'
            f' news={row["news_frequency"]:5}'
            f' daily={row["daily_frequency"]:5}'
            f' score={row["quality_score"]:6}'
            f' {row["status"]}'
        )

    print("\n===== TEST PAIRS =====")

    lookup = {
        (row["first"], row["second"]): row
        for row in results
    }

    for pair in TEST_PAIRS:

        row = lookup.get(pair)

        if row is None:

            print(
                f'{" ".join(pair):25}'
                f' daily={pair_counts[pair]:5}'
                f' not_in_graph'
            )

            continue

        print(
            f'{" ".join(pair):25}'
            f' news={row["news_frequency"]:5}'
            f' daily={row["daily_frequency"]:5}'
            f' old={row["news_score"]:6}'
            f' new={row["quality_score"]:6}'
            f' {row["status"]}'
        )

    print("\nDaily language analysis completed!")


if __name__ == "__main__":
    main()
