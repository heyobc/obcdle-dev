
import csv

from collections import Counter

from score_relations import (
    ROOT,
    load_json,
    save_json,
    normalize_turkish,
    is_valid_word
)

from build_quality_graph import (
    BLOCKED_PAIRS,
    BLOCKED_WORDS
)


# ==========================================
# CONFIGURATION
# ==========================================

DATA = ROOT / "data/processed"
FREQUENCY_FILE = ROOT / "data/raw/tr_50k.txt"
REVIEW_FILE = DATA / "expanded_relation_review.csv"

DIFFICULTIES = {
    "easy": 5000,
    "medium": 15000,
    "hard": 30000
}

REVIEW_LIMIT = 150

CURATED_CHAINS = [
    "renkli cam şişe kapağı",
    "dolma kalem kutusu kapağı",
    "ince çizgi film müziği",
    "altın madeni para birimi",
    "kurşun kalem ucu açık hava durumu",
    "özel ders kitabı okumak",
    "yeşil çay bardağı",
    "kuru boya kutusu kapağı",
    "tahta kaşık oyunu kazanmak",
    "geniş ekran kartı",
    "sıcak su torbası",
    "soğuk savaş gemisi",
    "kırmızı biber salçası",
    "beyaz peynir tabağı",
    "cep telefonu",
    "çizgi roman kahramanı",
    "oyuncak bebek arabası",
    "kara para birimi",
    "sosyal medya hesabı",
    "açık hava sineması",
    "güneş gözlüğü",
    "çocuk kitabı okumak",
    "okul çantası",
    "spor salonu",
    "masa tenisi",
    "masa lambası",
    "müzik kutusu kapağı",
    "yıldız haritası",
    "kırmızı kart cezası",
    "kredi kartı borcu",
    "cam bardak altlığı",
    "soğuk su şişesi",
    "telefon hattı",
    "göz kapağı",
    "çıkmaz sokak",
    "el feneri",
    "hesap makinesi",
    "pazar günü",
    "şehir içi",
    "seçim kurulu",
    "heyecan verici",
    "sinir bozucu",
    "göz kulak misafiri"
]

EXTRA_REJECTED = {
    ("amerika", "birleşik"),
    ("birleşik", "devletleri"),
    ("birleşmiş", "milletler"),
    ("von", "der"),
    ("all", "star"),
    ("ak", "parti"),
    ("iyi", "parti"),
    ("orta", "asya"),
    ("uzmanı", "islam"),
    ("parti", "genel"),
    ("günü", "saat"),
    ("sınav", "giriş"),
    ("araba", "satın"),
    ("nereye", "park"),
    ("gelir", "elde"),
    ("kazanç", "elde"),
    ("otomatik", "olarak"),
    ("olarak", "görmek"),
    ("japon", "yeni"),
    ("kapı", "duvar")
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


# ==========================================
# UTILITIES
# ==========================================

def load_word_ranks():

    ranks = {}

    with FREQUENCY_FILE.open(
        encoding="utf-8-sig"
    ) as file:

        for rank, line in enumerate(file, start=1):

            parts = line.strip().split()

            if len(parts) != 2:
                continue

            word = normalize_turkish(parts[0])

            if is_valid_word(word):
                ranks.setdefault(word, rank)

    return ranks


def get_curated_pairs():

    pairs = set()

    for text in CURATED_CHAINS:

        words = normalize_turkish(text).split()

        pairs.update(
            zip(words, words[1:])
        )

    return pairs


def is_blocked(pair):

    first, second = pair

    if pair in BLOCKED_PAIRS:
        return True

    if pair in EXTRA_REJECTED:
        return True

    if first in BLOCKED_WORDS:
        return True

    if second in BLOCKED_WORDS:
        return True

    if first == second:
        return True

    if not is_valid_word(first):
        return True

    if not is_valid_word(second):
        return True

    if not 2 <= len(first) <= 12:
        return True

    if not 2 <= len(second) <= 12:
        return True

    if (
        first in NUMBER_WORDS
        and second in NUMBER_WORDS
    ):
        return True

    return False


def load_previous_reviews():

    reviews = {}

    if not REVIEW_FILE.exists():
        return reviews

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

            status = row["status"].strip().lower()

            if status in {
                "approved",
                "rejected",
                "pending"
            }:
                reviews[pair] = status

    return reviews


def graph_to_pairs(graph):

    return {
        (first, second)
        for first, neighbors in graph.items()
        for second in neighbors
    }


def pairs_to_graph(pairs):

    graph = {}

    for first, second in sorted(pairs):

        graph.setdefault(
            first, []
        ).append(second)

    return graph


def graph_statistics(graph):

    outgoing = set(graph)

    incoming = {
        word
        for neighbors in graph.values()
        for word in neighbors
    }

    return {
        "nodes": len(outgoing | incoming),
        "edges": sum(map(len, graph.values())),
        "intermediate_nodes": len(
            outgoing & incoming
        )
    }


# ==========================================
# REVIEW SYSTEM
# ==========================================

def build_review_table(
    existing,
    discovered,
    curated
):

    previous = load_previous_reviews()

    records = {}

    # Prioritize candidates that can connect
    # existing graph sections.

    ranked = sorted(
        discovered.values(),
        key=lambda row: (
            -row["bridge_score"],
            -row["quality_score"],
            row["phrase"]
        )
    )

    eligible = [
        row for row in ranked
        if not is_blocked(
            (row["first"], row["second"])
        )
    ]

    review_pairs = {
        (row["first"], row["second"])
        for row in eligible[:REVIEW_LIMIT]
    }

    review_pairs.update(curated)
    review_pairs.update(EXTRA_REJECTED)
    review_pairs.update(previous)

    for pair in sorted(review_pairs):

        first, second = pair

        source_record = (
            discovered.get(pair)
            or existing.get(pair)
            or {}
        )

        original_status = source_record.get(
            "status", "pending"
        )

        if (
            is_blocked(pair)
            or original_status == "rejected"
        ):
            status = "rejected"

        elif pair in previous:
            status = previous[pair]

        elif (
            pair in curated
            or original_status == "approved"
        ):
            status = "approved"

        else:
            status = "pending"

        if pair in curated:
            source = "curated"

        elif pair in discovered:
            source = "corpus_discovery"

        elif pair in existing:
            source = "existing"

        else:
            source = "manual_review"

        records[pair] = {
            "first": first,
            "second": second,
            "phrase": f"{first} {second}",
            "quality_score": source_record.get(
                "quality_score", 0
            ),
            "bridge_score": source_record.get(
                "bridge_score", 0
            ),
            "source": source,
            "status": status
        }

    fields = [
        "first",
        "second",
        "phrase",
        "quality_score",
        "bridge_score",
        "source",
        "status"
    ]

    with REVIEW_FILE.open(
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

        writer.writerows(
            sorted(
                records.values(),
                key=lambda row: (
                    row["status"] != "pending",
                    -row["bridge_score"],
                    -row["quality_score"],
                    row["phrase"]
                )
            )
        )

    return records


# ==========================================
# EXPANDED GRAPH GENERATION
# ==========================================

def main():

    existing_records = load_json(
        "combined_relation_scores.json"
    )

    discovered_records = load_json(
        "discovered_relations.json"
    )

    existing = {
        (row["first"], row["second"]): row
        for row in existing_records
    }

    discovered = {
        (row["first"], row["second"]): row
        for row in discovered_records
    }

    curated = get_curated_pairs()
    ranks = load_word_ranks()

    reviews = build_review_table(
        existing,
        discovered,
        curated
    )

    approved = {
        pair
        for pair, row in reviews.items()
        if row["status"] == "approved"
    }

    rejected = {
        pair
        for pair, row in reviews.items()
        if row["status"] == "rejected"
    }

    pending = {
        pair
        for pair, row in reviews.items()
        if row["status"] == "pending"
    }

    print("===== REVIEW SUMMARY =====")

    print("Existing relations:", len(existing))
    print("Discovered relations:", len(discovered))
    print("Curated relations:", len(curated))
    print("Approved review pairs:", len(approved))
    print("Rejected review pairs:", len(rejected))
    print("Pending review pairs:", len(pending))

    expanded_scores = {
        pair: dict(row)
        for pair, row in existing.items()
    }

    for pair in approved:

        first, second = pair

        record = (
            discovered.get(pair)
            or existing.get(pair)
            or {}
        )

        expanded_scores[pair] = {
            **record,
            "first": first,
            "second": second,
            "phrase": f"{first} {second}",
            "quality_score": max(
                record.get("quality_score", 0),
                75
            ),
            "status": "approved",
            "source": reviews[pair]["source"]
        }

    for pair in rejected:

        if pair in expanded_scores:
            expanded_scores[pair]["status"] = (
                "rejected"
            )

    report = {}

    for difficulty, max_rank in DIFFICULTIES.items():

        original = load_json(
            f"word_graph_quality_{difficulty}.json"
        )

        original_pairs = graph_to_pairs(original)

        expanded_pairs = {
            pair
            for pair in original_pairs
            if not is_blocked(pair)
            and pair not in rejected
            and expanded_scores.get(
                pair, {}
            ).get("status") != "rejected"
        }

        skipped = Counter()

        for pair in sorted(approved):

            first, second = pair

            if is_blocked(pair):
                skipped["blocked"] += 1
                continue

            if (
                ranks.get(first, float("inf"))
                > max_rank
            ):
                skipped["first_word_rank"] += 1
                continue

            if (
                ranks.get(second, float("inf"))
                > max_rank
            ):
                skipped["second_word_rank"] += 1
                continue

            expanded_pairs.add(pair)

        added = expanded_pairs - original_pairs
        removed = original_pairs - expanded_pairs

        assert not expanded_pairs & rejected

        assert all(
            not is_blocked(pair)
            for pair in expanded_pairs
        )

        graph = pairs_to_graph(expanded_pairs)

        save_json(
            f"word_graph_expanded_{difficulty}.json",
            graph
        )

        statistics = graph_statistics(graph)

        print(f"\n===== {difficulty.upper()} =====")

        print("Original edges:", len(original_pairs))
        print("New edges:", len(added))
        print("Removed edges:", len(removed))
        print("Expanded graph:", statistics)
        print("Skipped:", dict(skipped))

        print("\nSample new relations:")

        for first, second in sorted(added)[:20]:

            print(f"{first} -> {second}")

        report[difficulty] = {
            "original_edges": len(original_pairs),
            "new_edges": len(added),
            "removed_edges": len(removed),
            **statistics,
            "skipped": dict(skipped)
        }

    save_json(
        "expanded_relation_scores.json",
        sorted(
            expanded_scores.values(),
            key=lambda row: (
                row["first"],
                row["second"]
            )
        )
    )

    report["review"] = {
        "curated_relations": len(curated),
        "approved": len(approved),
        "rejected": len(rejected),
        "pending": len(pending)
    }

    save_json(
        "expanded_graph_report.json",
        report
    )

    print("\n===== COMPLETED =====")

    print("Expanded graphs generated!")
    print("Review file:", REVIEW_FILE.name)


if __name__ == "__main__":
    main()
