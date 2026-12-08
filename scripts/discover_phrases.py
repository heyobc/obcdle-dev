
from collections import Counter
import csv

from score_relations import (
    ROOT,
    normalize_turkish,
    is_valid_word,
    load_json,
    save_json,
    read_corpus,
    calculate_logdice,
    quality_score
)

from analyze_daily_language import (
    read_daily_corpus
)


# ==========================================
# CONFIGURATION
# ==========================================

FREQUENCY_FILE = ROOT / "data/raw/tr_50k.txt"

MAX_WORD_RANK = 15000

MIN_NEWS_FREQUENCY = 8
MIN_DAILY_FREQUENCY = 4

MIN_QUALITY_SCORE = 72
MIN_LOGDICE = 7.5

BLOCKED_WORDS = {
    "ve", "veya", "ile", "için",
    "ama", "fakat", "ancak",
    "bir", "bu", "şu", "birçok",
    "de", "da", "ki",
    "mi", "mı", "mu", "mü",
    "çok", "daha", "gibi", "kadar",
    "olan", "oldu", "olacak",
    "olarak", "var", "yok",
    "etmek", "olmak", "yapmak",
    "bununla", "onunla", "şununla"
}

NUMBER_WORDS = {
    "sıfır", "bir", "iki", "üç",
    "dört", "beş", "altı", "yedi",
    "sekiz", "dokuz", "on", "yirmi",
    "otuz", "kırk", "elli", "altmış",
    "yetmiş", "seksen", "doksan",
    "yüz", "bin", "milyon", "milyar",
    "binlerce", "yüzlerce"
}

BLOCKED_PAIRS = {
    ("kapı", "duvar"),
    ("japon", "yeni"),
    ("beyaz", "rusya"),
    ("los", "angeles"),
    ("hong", "kong"),
    ("suudi", "arabistan"),
    ("tel", "aviv"),
    ("bosna", "hersek")
}


# ==========================================
# WORD FREQUENCY FILTER
# ==========================================

def load_common_words():

    words = set()

    with FREQUENCY_FILE.open(
        encoding="utf-8-sig"
    ) as file:

        for rank, line in enumerate(file, start=1):

            if rank > MAX_WORD_RANK:
                break

            parts = line.strip().split()

            if len(parts) != 2:
                continue

            word = normalize_turkish(parts[0])

            if not is_valid_word(word):
                continue

            if not 2 <= len(word) <= 12:
                continue

            if word in BLOCKED_WORDS:
                continue

            words.add(word)

    return words


# ==========================================
# DYNAMIC CANDIDATE FILTER
# ==========================================

class DiscoveryFilter:

    def __init__(self, common_words, existing):

        self.common_words = common_words
        self.existing = existing

    def __contains__(self, pair):

        first, second = pair

        if first == second:
            return False

        if first not in self.common_words:
            return False

        if second not in self.common_words:
            return False

        if pair in self.existing:
            return False

        if pair in BLOCKED_PAIRS:
            return False

        if (
            first in NUMBER_WORDS
            and second in NUMBER_WORDS
        ):
            return False

        return True


# ==========================================
# GRAPH BRIDGE ANALYSIS
# ==========================================

def load_graph_connections():

    incoming = Counter()
    outgoing = Counter()

    graph = load_json(
        "word_graph_quality_hard.json"
    )

    for first, neighbors in graph.items():

        outgoing[first] += len(neighbors)

        for second in neighbors:
            incoming[second] += 1

    return incoming, outgoing


def bridge_score(
    first,
    second,
    incoming,
    outgoing
):

    score = 0

    # Existing words can lead into the new pair.
    if incoming[first] > 0:
        score += 1

    # The new pair can lead into existing words.
    if outgoing[second] > 0:
        score += 1

    return score


# ==========================================
# TESTS
# ==========================================

def test_discovery_filter():

    common = {
        "kara", "para", "birimi",
        "renkli", "cam",
        "on", "beş"
    }

    existing = {
        ("kara", "para")
    }

    filter_object = DiscoveryFilter(
        common,
        existing
    )

    assert ("kara", "para") not in filter_object
    assert ("renkli", "cam") in filter_object
    assert ("para", "birimi") in filter_object
    assert ("on", "beş") not in filter_object
    assert ("cam", "cam") not in filter_object

    print("Discovery filter tests: PASSED")


# ==========================================
# MAIN
# ==========================================

def main():

    test_discovery_filter()

    existing_records = load_json(
        "combined_relation_scores.json"
    )

    existing_pairs = {
        (row["first"], row["second"])
        for row in existing_records
    }

    common_words = load_common_words()

    print("Common vocabulary:", len(common_words))
    print("Existing relations:", len(existing_pairs))

    discovery_filter = DiscoveryFilter(
        common_words,
        existing_pairs
    )

    # Analyze news corpus.

    (
        news_words,
        news_pairs,
        news_sentences,
        news_tokens
    ) = read_corpus(discovery_filter)

    print(
        "Novel news pairs observed:",
        len(news_pairs)
    )

    # Analyze daily-language corpus.

    (
        daily_words,
        daily_pairs,
        daily_sentences,
        daily_tokens
    ) = read_daily_corpus(discovery_filter)

    print(
        "Novel daily pairs observed:",
        len(daily_pairs)
    )

    if news_tokens <= 0 or daily_tokens <= 0:
        raise RuntimeError(
            "Corpus analysis returned no tokens."
        )

    incoming, outgoing = load_graph_connections()

    daily_scale = news_tokens / daily_tokens

    # Only examine pairs with sufficient evidence.

    candidates = {
        pair
        for pair, count in news_pairs.items()
        if count >= MIN_NEWS_FREQUENCY
    }

    candidates.update(
        pair
        for pair, count in daily_pairs.items()
        if count >= MIN_DAILY_FREQUENCY
    )

    print(
        "Pairs with sufficient frequency:",
        len(candidates)
    )

    results = []

    for first, second in sorted(candidates):

        pair = (first, second)

        news_count = news_pairs[pair]
        daily_count = daily_pairs[pair]

        news_logdice = calculate_logdice(
            news_count,
            news_words[first],
            news_words[second]
        )

        daily_logdice = calculate_logdice(
            daily_count,
            daily_words[first],
            daily_words[second]
        )

        news_score = quality_score(
            news_count,
            news_logdice
        )

        daily_score = quality_score(
            daily_count * daily_scale,
            daily_logdice
        )

        valid_news = (
            news_count >= MIN_NEWS_FREQUENCY
            and news_logdice is not None
            and news_logdice >= MIN_LOGDICE
        )

        valid_daily = (
            daily_count >= MIN_DAILY_FREQUENCY
            and daily_logdice is not None
            and daily_logdice >= MIN_LOGDICE
        )

        accepted_scores = []

        if valid_news:
            accepted_scores.append(news_score)

        if valid_daily:
            accepted_scores.append(daily_score)

        if not accepted_scores:
            continue

        score = max(accepted_scores)

        if score < MIN_QUALITY_SCORE:
            continue

        bridge = bridge_score(
            first,
            second,
            incoming,
            outgoing
        )

        results.append({
            "first": first,
            "second": second,
            "phrase": f"{first} {second}",
            "news_frequency": news_count,
            "daily_frequency": daily_count,
            "news_score": news_score,
            "daily_score": daily_score,
            "quality_score": score,
            "bridge_score": bridge,
            "status": "pending",
            "source": "corpus_discovery"
        })

    results.sort(
        key=lambda row: (
            -row["quality_score"],
            -row["bridge_score"],
            row["phrase"]
        )
    )

    assert all(
        (row["first"], row["second"])
        not in existing_pairs
        for row in results
    ), "Existing relations detected."

    save_json(
        "discovered_relations.json",
        results
    )

    # Export a human-readable review table.

    csv_path = (
        ROOT
        / "data/processed/discovered_relations.csv"
    )

    fields = [
        "first",
        "second",
        "phrase",
        "news_frequency",
        "daily_frequency",
        "news_score",
        "daily_score",
        "quality_score",
        "bridge_score",
        "status",
        "source"
    ]

    with csv_path.open(
        "w",
        encoding="utf-8-sig",
        newline=""
    ) as file:

        writer = csv.DictWriter(
            file,
            fieldnames=fields,
            delimiter=";"
        )

        writer.writeheader()
        writer.writerows(results)

    bridges = Counter(
        row["bridge_score"]
        for row in results
    )

    report = {
        "news_sentences": news_sentences,
        "daily_sentences": daily_sentences,
        "total_tokens": news_tokens + daily_tokens,
        "common_vocabulary": len(common_words),
        "existing_relations": len(existing_pairs),
        "frequency_candidates": len(candidates),
        "discovered_relations": len(results),
        "two_sided_bridges": bridges[2],
        "one_sided_bridges": bridges[1],
        "isolated_relations": bridges[0]
    }

    save_json(
        "phrase_discovery_report.json",
        report
    )

    print("\n===== DISCOVERY REPORT =====")

    for key, value in report.items():
        print(f"{key}: {value}")

    print("\n===== TOP 30 DISCOVERED RELATIONS =====")

    for row in results[:30]:

        print(
            f'{row["phrase"]:25}'
            f' news={row["news_frequency"]:5}'
            f' daily={row["daily_frequency"]:5}'
            f' score={row["quality_score"]:6}'
            f' bridge={row["bridge_score"]}'
        )

    print("\n===== TOP 30 GRAPH BRIDGES =====")

    bridge_results = sorted(
        results,
        key=lambda row: (
            -row["bridge_score"],
            -row["quality_score"]
        )
    )

    for row in bridge_results[:30]:

        print(
            f'{row["phrase"]:25}'
            f' score={row["quality_score"]:6}'
            f' bridge={row["bridge_score"]}'
        )

    print("\nAutomatic phrase discovery completed!")


if __name__ == "__main__":
    main()

