
import json
from pathlib import Path
from collections import Counter

from build_dictionary import normalize_turkish, is_valid_word
from analyze_relations import generate_sample_chain


ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data/processed"
FREQUENCY_FILE = ROOT / "data/raw/tr_50k.txt"

DIFFICULTIES = {
    "easy": 5000,
    "medium": 15000,
    "hard": 30000,
}

# Initial gameplay exclusions
BLOCKED_WORDS = {
    "etmek",
    "olmak",
    "eylemek",
    "yapmak",
    "gibi",
    "bir",
    "ve",
    "veya",
    "ile",
    "için",
    "kadar",
    "de",
    "da",
    "ki",
    "mi",
    "mı",
    "mu",
    "mü",
    "onbeş",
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


def load_frequencies():
    frequencies = Counter()

    with FREQUENCY_FILE.open(encoding="utf-8-sig") as file:
        for line in file:

            parts = line.strip().rsplit(maxsplit=1)

            if len(parts) != 2:
                continue

            word, count = parts
            word = normalize_turkish(word)

            if not is_valid_word(word):
                continue

            if not count.isdigit():
                continue

            frequencies[word] += int(count)

    ranked_words = sorted(
        frequencies,
        key=lambda word: (-frequencies[word], word)
    )

    ranks = {
        word: index
        for index, word in enumerate(ranked_words, start=1)
    }

    return frequencies, ranks


def filter_graph(graph, ranks, rank_limit):
    filtered = {}
    removed = Counter()

    for first, neighbors in graph.items():
        accepted = []

        for second in neighbors:

            if first in BLOCKED_WORDS or second in BLOCKED_WORDS:
                removed["blocked"] += 1
                continue

            first_rank = ranks.get(first)
            second_rank = ranks.get(second)

            if first_rank is None or second_rank is None:
                removed["missing_frequency"] += 1
                continue

            if first_rank > rank_limit or second_rank > rank_limit:
                removed["low_frequency"] += 1
                continue

            accepted.append(second)

        if accepted:
            filtered[first] = sorted(set(accepted))

    return filtered, removed


def graph_statistics(graph):
    outgoing = set(graph)

    incoming = {
        word
        for neighbors in graph.values()
        for word in neighbors
    }

    return {
        "nodes": len(outgoing | incoming),
        "edges": sum(len(v) for v in graph.values()),
        "intermediate_nodes": len(outgoing & incoming)
    }


def print_sample_chains(graph):
    seen = set()

    for _ in range(50):

        if len(seen) >= 10:
            break

        chain = generate_sample_chain(graph, length=6)

        if chain is None:
            continue

        key = tuple(chain)

        if key in seen:
            continue

        seen.add(key)

        print(f"{len(seen)}. {' -> '.join(chain)}")

    return len(seen)


def main():
    graph = load_json("word_graph_candidates.json")

    frequencies, ranks = load_frequencies()

    print("===== OBCDLE QUALITY FILTER =====")
    print("Frequency vocabulary:", len(frequencies))
    print("Original graph:", graph_statistics(graph))

    report = {
        "original_graph": graph_statistics(graph),
        "frequency_vocabulary": len(frequencies),
        "difficulty_levels": {}
    }

    for difficulty, rank_limit in DIFFICULTIES.items():

        filtered, removed = filter_graph(
            graph,
            ranks,
            rank_limit
        )

        stats = graph_statistics(filtered)

        print(f"\n===== {difficulty.upper()} =====")
        print("Rank limit:", rank_limit)
        print("Nodes:", stats["nodes"])
        print("Edges:", stats["edges"])
        print("Intermediate nodes:", stats["intermediate_nodes"])
        print("Removed:", dict(removed))

        print("\nSample chains:")

        sample_count = print_sample_chains(filtered)

        save_json(
            f"word_graph_{difficulty}.json",
            filtered
        )

        report["difficulty_levels"][difficulty] = {
            "rank_limit": rank_limit,
            **stats,
            "removed": dict(removed),
            "sample_chains_generated": sample_count
        }

    save_json("quality_report.json", report)

    # Initial answer candidates for future Octordle mode
    words_5 = load_json("words_5.json")

    common_words_5 = [
        word
        for word in words_5
        if ranks.get(word, float("inf")) <= 15000
    ]

    common_words_5.sort(key=lambda word: ranks[word])

    save_json(
        "words_5_common_candidates.json",
        common_words_5
    )

    print("\n===== FUTURE OCTORDLE =====")
    print("Guess candidates:", len(words_5))
    print("Common answer candidates:", len(common_words_5))

    print("\nQuality filtering completed!")


if __name__ == "__main__":
    main()
