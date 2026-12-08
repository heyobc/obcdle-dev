
from collections import Counter

from generate_puzzles import (
    load_json,
    save_json,
    clean_graph,
    generate_chain
)


DIFFICULTIES = ["easy", "medium", "hard"]

ALLOWED_STATUSES = {
    "approved",
    "high_candidate",
    "medium_candidate"
}

# Initial proper-name exclusions
BLOCKED_PAIRS = {
    ("los", "angeles"),
    ("hong", "kong"),
    ("suudi", "arabistan"),
    ("tel", "aviv"),
    ("bosna", "hersek"),
    ("golan", "tepeleri"),
    ("kapı", "duvar"),
}

BLOCKED_WORDS = {
    "var", "yok", "olan", "oldu", "olacak",
    "bununla", "onunla", "şununla",
    "uyuşturucu", "ırzı"
}

BLOCKED_PAIRS.update({
    ("otomatik", "olarak"),
    ("olarak", "görmek"),
    ("japon", "yeni"),
    ("beyaz", "rusya"),
    ("kapı", "duvar"),
    ("on", "üç"),
    ("on", "beş"),
    ("üç", "beş"),
    ("üç", "yüz"),
    ("beş", "yüz"),
    ("yüz", "bin"),
    ("yüz", "binlerce"),
})

def build_quality_graph(graph, scores):
    filtered = {}
    removed = Counter()

    for first, neighbors in graph.items():

        accepted = []

        for second in neighbors:

            pair = (first, second)

            if pair in BLOCKED_PAIRS:
                removed["blocked_pair"] += 1
                continue

            if (
                first in BLOCKED_WORDS
                or second in BLOCKED_WORDS
            ):
                removed["blocked_word"] += 1
                continue

            record = scores.get(pair)

            if record is None:
                removed["missing_score"] += 1
                continue

            if record["status"] not in ALLOWED_STATUSES:
                removed["quality_filter"] += 1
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
        "edges": sum(map(len, graph.values())),
        "intermediate_nodes": len(outgoing & incoming)
    }


def count_solutions(graph, chain, hide_length):
    solutions = 0

    # The last word is now hidden too.
    clues = [
        (word[0], len(word))
        for word in chain[1:]
    ]

    def dfs(path, index):
        nonlocal solutions

        if solutions >= 2:
            return

        if index == len(clues):
            solutions += 1
            return

        first_letter, length = clues[index]

        for word in graph.get(path[-1], []):

            if word in path:
                continue

            if word[0] != first_letter:
                continue

            if not hide_length and len(word) != length:
                continue

            dfs(path + [word], index + 1)

            if solutions >= 2:
                return

    dfs([chain[0]], 0)

    return solutions


def sample_chains(graph, validation_graph, difficulty):
    samples = []
    seen_chains = set()
    used_segments = set()

    attempts = 0

    while len(samples) < 10 and attempts < 3000:

        attempts += 1

        chain = generate_chain(graph, 6)

        if chain is None:
            continue

        key = tuple(chain)

        if key in seen_chains:
            continue

        # Avoid repeating the same three-word segment.
        segments = {
            tuple(chain[i:i + 3])
            for i in range(len(chain) - 2)
        }

        if segments & used_segments:
            continue

        solutions = count_solutions(
            validation_graph,
            chain,
            hide_length=difficulty == "hard"
        )

        seen_chains.add(key)
        used_segments.update(segments)

        samples.append({
            "chain": chain,
            "solution_count": solutions
        })

    return samples, attempts


def main():
    records = load_json("combined_relation_scores.json")

    scores = {
        (row["first"], row["second"]): row
        for row in records
    }

    graphs = {}
    report = {}

    for difficulty in DIFFICULTIES:

        original = clean_graph(
            load_json(
                f"word_graph_{difficulty}.json"
            )
        )

        filtered, removed = build_quality_graph(
            original,
            scores
        )

        graphs[difficulty] = filtered

        save_json(
            f"word_graph_quality_{difficulty}.json",
            filtered
        )

        report[difficulty] = {
            **graph_statistics(filtered),
            "removed": dict(removed)
        }

    # Validate against all playable quality graphs.
    combined_graph = {}

    for graph in graphs.values():
        for word, neighbors in graph.items():
            combined_graph.setdefault(
                word, set()
            ).update(neighbors)

    for difficulty in DIFFICULTIES:

        print(f"\n===== {difficulty.upper()} =====")

        graph = graphs[difficulty]

        samples, attempts = sample_chains(
            graph,
            combined_graph,
            difficulty
        )

        print("Graph:", graph_statistics(graph))
        print("Attempts:", attempts)

        print("\nSample chains:")

        for index, sample in enumerate(
            samples, start=1
        ):

            chain = sample["chain"]
            count = sample["solution_count"]

            label = (
                "UNIQUE"
                if count == 1
                else "MULTIPLE"
            )

            print(
                f"{index:02d}. "
                + " -> ".join(chain)
                + f" [{label}]"
            )

        report[difficulty].update({
            "sample_chains": len(samples),
            "attempts": attempts,
            "unique_samples": sum(
                sample["solution_count"] == 1
                for sample in samples
            ),
            "samples": samples
        })

    save_json(
        "quality_graph_report.json",
        report
    )

    print("\n===== COMPLETED =====")
    print("Quality graphs successfully generated!")


if __name__ == "__main__":
    main()
