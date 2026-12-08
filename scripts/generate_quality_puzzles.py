
import random

from collections import Counter
from functools import lru_cache

from generate_puzzles import (
    load_json,
    save_json,
    create_puzzle
)

from build_quality_graph import count_solutions


SEED = 42
rng = random.Random(SEED)

SETTINGS = {
    "easy": 4,
    "medium": 5,
    "hard": 6
}

TARGET_PER_DIFFICULTY = 100
MAX_PATHS_PER_START = 30
SEARCH_BUDGET = 1500


def combine_graphs(graphs):
    combined = {}

    for graph in graphs.values():
        for word, neighbors in graph.items():
            combined.setdefault(
                word, set()
            ).update(neighbors)

    return {
        word: sorted(neighbors)
        for word, neighbors in combined.items()
    }


def get_edges(chain):
    return list(zip(chain, chain[1:]))


def get_segments(chain):
    return [
        tuple(chain[i:i + 3])
        for i in range(len(chain) - 2)
    ]


def generate_candidates(
    graph,
    validation_graph,
    length,
    difficulty
):
    candidates = []
    rejected = Counter()

    @lru_cache(maxsize=None)
    def can_reach(word, remaining):
        if remaining == 0:
            return True

        return any(
            can_reach(neighbor, remaining - 1)
            for neighbor in graph.get(word, [])
        )

    starts = [
        word
        for word in graph
        if can_reach(word, length - 1)
    ]

    rng.shuffle(starts)

    print("Potential starting words:", len(starts))

    for start in starts:

        found = 0
        budget = SEARCH_BUDGET

        def dfs(path):
            nonlocal found, budget

            if budget <= 0:
                return

            if found >= MAX_PATHS_PER_START:
                return

            budget -= 1

            if len(path) == length:

                found += 1

                solutions = count_solutions(
                    validation_graph,
                    path,
                    hide_length=difficulty == "hard"
                )

                if solutions != 1:
                    rejected["non_unique"] += 1
                    return

                candidates.append(path.copy())
                return

            neighbors = list(
                graph.get(path[-1], [])
            )

            rng.shuffle(neighbors)

            for neighbor in neighbors:

                if neighbor in path:
                    continue

                remaining = length - len(path) - 1

                if not can_reach(
                    neighbor,
                    remaining
                ):
                    continue

                dfs(path + [neighbor])

        dfs([start])

    return candidates, rejected


def calculate_quality(chain, scores):
    values = []

    for pair in get_edges(chain):

        record = scores.get(pair, {})

        score = record.get(
            "quality_score", 0
        )

        if record.get("status") == "approved":
            score = max(score, 75)

        values.append(score)

    if not values:
        return 0

    average = sum(values) / len(values)

    return round(
        0.6 * average + 0.4 * min(values),
        2
    )


def select_diverse_puzzles(
    candidates,
    scores,
    difficulty,
    edge_usage,
    segment_usage
):
    selected = []

    start_usage = Counter()

    pool = [
        (chain, calculate_quality(chain, scores))
        for chain in candidates
    ]

    def adjusted_score(item):
        chain, quality = item

        edge_penalty = sum(
            edge_usage[pair] * 5
            for pair in get_edges(chain)
        )

        segment_penalty = sum(
            segment_usage[segment] * 15
            for segment in get_segments(chain)
        )

        start_penalty = (
            start_usage[chain[0]] * 8
        )

        return (
            quality
            - edge_penalty
            - segment_penalty
            - start_penalty
        )

    while pool and len(selected) < TARGET_PER_DIFFICULTY:

        index = max(
            range(len(pool)),
            key=lambda i: adjusted_score(pool[i])
        )

        chain, quality = pool.pop(index)

        edge_usage.update(
            get_edges(chain)
        )

        segment_usage.update(
            get_segments(chain)
        )

        start_usage[chain[0]] += 1

        puzzle = create_puzzle(
            chain,
            difficulty
        )

        # Every word except the first is hidden.
        puzzle["clues"] = [
            {
                "first_letter": word[0],
                "length": (
                    None
                    if difficulty == "hard"
                    else len(word)
                )
            }
            for word in chain[1:]
        ]

        puzzle["quality_score"] = quality
        puzzle["review_status"] = "pending"

        selected.append(puzzle)

    return selected


def test_solution_counter():
    graph = {
        "kara": ["para", "pazar"],
        "para": ["birimi"],
        "pazar": ["borsası"]
    }

    chain = ["kara", "para", "birimi"]

    assert count_solutions(
        graph, chain, hide_length=False
    ) == 1

    assert count_solutions(
        graph, chain, hide_length=True
    ) == 2

    print("Solution counter tests: PASSED")


def main():
    test_solution_counter()

    graphs = {
        difficulty: load_json(
            f"word_graph_quality_{difficulty}.json"
        )
        for difficulty in SETTINGS
    }

    validation_graph = combine_graphs(graphs)

    records = load_json(
        "relation_scores.json"
    )

    scores = {
        (row["first"], row["second"]): row
        for row in records
    }

    all_puzzles = []
    report = {}

    edge_usage = Counter()
    segment_usage = Counter()

    for difficulty, length in SETTINGS.items():

        print(f"\n===== {difficulty.upper()} =====")
        print("Chain length:", length)

        candidates, rejected = generate_candidates(
            graphs[difficulty],
            validation_graph,
            length,
            difficulty
        )

        selected = select_diverse_puzzles(
            candidates,
            scores,
            difficulty,
            edge_usage,
            segment_usage
        )

        all_puzzles.extend(selected)

        unique_edges = {
            pair
            for puzzle in selected
            for pair in get_edges(
                puzzle["solution"]
            )
        }

        print("Valid candidates:", len(candidates))
        print("Rejected:", dict(rejected))
        print("Selected puzzles:", len(selected))
        print("Unique edges used:", len(unique_edges))

        print("\nTop sample puzzles:")

        for index, puzzle in enumerate(
            selected[:15], start=1
        ):

            chain = puzzle["solution"]

            print(
                f"{index:02d}. "
                + " -> ".join(chain)
                + f' [Quality: {puzzle["quality_score"]}]'
            )

        report[difficulty] = {
            "chain_length": length,
            "valid_candidates": len(candidates),
            "selected_puzzles": len(selected),
            "unique_edges_used": len(unique_edges),
            "rejected": dict(rejected)
        }

    save_json(
        "quality_puzzle_candidates.json",
        all_puzzles
    )

    save_json(
        "quality_puzzle_generation_report.json",
        report
    )

    print("\n===== FINAL RESULTS =====")

    print("Total puzzles:", len(all_puzzles))

    print("Unique IDs:", len({
        puzzle["id"]
        for puzzle in all_puzzles
    }))

    print("\nMost repeated connections:")

    for pair, count in edge_usage.most_common(10):
        print(f'{" -> ".join(pair)}: {count}')

    print("\nQuality puzzle generation completed!")


if __name__ == "__main__":
    main()
