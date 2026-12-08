
import csv

from collections import Counter

from score_relations import ROOT

from generate_quality_puzzles import (
    SEED,
    rng,
    SETTINGS,
    load_json,
    save_json,
    combine_graphs,
    get_edges,
    generate_candidates,
    select_diverse_puzzles,
    test_solution_counter
)


DATA = ROOT / "data/processed"

REVIEW_FILE = DATA / "expanded_puzzle_review.csv"


# ==========================================
# REVIEW MANAGEMENT
# ==========================================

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

            status = row["status"].strip().lower()

            if status in {
                "approved",
                "rejected",
                "pending"
            }:
                reviews[row["id"]] = row

    return reviews


def save_review_table(puzzles):

    previous = load_previous_reviews()

    rows = []

    active_ids = {
        puzzle["id"]
        for puzzle in puzzles
    }

    for puzzle in puzzles:

        old = previous.get(
            puzzle["id"], {}
        )

        status = old.get(
            "status", "pending"
        ).strip().lower()

        puzzle["review_status"] = status

        rows.append({
            "id": puzzle["id"],
            "difficulty": puzzle["difficulty"],
            "chain": " -> ".join(
                puzzle["solution"]
            ),
            "quality_score": puzzle["quality_score"],
            "status": status,
            "active": "yes"
        })

    # Preserve previous review decisions
    # for puzzles not selected in this run.

    for puzzle_id, row in previous.items():

        if puzzle_id not in active_ids:

            rows.append({
                **row,
                "active": "no"
            })

    fields = [
        "id",
        "difficulty",
        "chain",
        "quality_score",
        "status",
        "active"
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
        writer.writerows(rows)


# ==========================================
# MAIN
# ==========================================

def main():

    rng.seed(SEED)

    test_solution_counter()

    print("\nLoading expanded graphs...")

    graphs = {
        difficulty: load_json(
            f"word_graph_expanded_{difficulty}.json"
        )
        for difficulty in SETTINGS
    }

    validation_graph = combine_graphs(graphs)

    records = load_json(
        "expanded_relation_scores.json"
    )

    scores = {
        (row["first"], row["second"]): row
        for row in records
    }

    all_puzzles = []
    report = {}

    edge_usage = Counter()
    segment_usage = Counter()

    # ======================================
    # GENERATE PUZZLES
    # ======================================

    for difficulty, length in SETTINGS.items():

        print(f"\n===== {difficulty.upper()} =====")

        graph = graphs[difficulty]

        print("Chain length:", length)

        print(
            "Graph edges:",
            sum(map(len, graph.values()))
        )

        candidates, rejected = generate_candidates(
            graph,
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

        local_edges = Counter(
            pair
            for puzzle in selected
            for pair in get_edges(
                puzzle["solution"]
            )
        )

        average_quality = (
            round(
                sum(
                    puzzle["quality_score"]
                    for puzzle in selected
                ) / len(selected),
                2
            )
            if selected
            else 0
        )

        print("Valid candidates:", len(candidates))
        print("Selected puzzles:", len(selected))
        print("Rejected:", dict(rejected))
        print("Unique edges:", len(local_edges))
        print("Average quality:", average_quality)

        print("\nTop 15 sample puzzles:")

        for index, puzzle in enumerate(
            selected[:15], start=1
        ):

            chain = " -> ".join(
                puzzle["solution"]
            )

            print(
                f"{index:02d}. {chain}"
                f' [Quality: {puzzle["quality_score"]}]'
            )

        report[difficulty] = {
            "chain_length": length,
            "graph_edges": sum(
                map(len, graph.values())
            ),
            "valid_candidates": len(candidates),
            "selected_puzzles": len(selected),
            "unique_edges": len(local_edges),
            "average_quality": average_quality,
            "maximum_edge_repetition": max(
                local_edges.values(),
                default=0
            ),
            "rejected": dict(rejected)
        }

    # ======================================
    # VALIDATION
    # ======================================

    unique_ids = {
        puzzle["id"]
        for puzzle in all_puzzles
    }

    assert len(unique_ids) == len(all_puzzles), (
        "Duplicate puzzle IDs detected."
    )

    for puzzle in all_puzzles:

        solution = puzzle["solution"]
        difficulty = puzzle["difficulty"]

        assert len(solution) == SETTINGS[difficulty]

        assert len(solution) == len(set(solution))

        for first, second in get_edges(solution):

            assert second in graphs[difficulty].get(
                first, []
            ), f"Invalid relation: {first} -> {second}"

            assert scores[(first, second)]["status"] != (
                "rejected"
            ), f"Rejected relation: {first} -> {second}"

    print("\nPuzzle validation: PASSED")

    # ======================================
    # REVIEW AND EXPORT
    # ======================================

    save_review_table(all_puzzles)

    approved = [
        puzzle
        for puzzle in all_puzzles
        if puzzle["review_status"] == "approved"
    ]

    review_counts = Counter(
        puzzle["review_status"]
        for puzzle in all_puzzles
    )

    save_json(
        "expanded_puzzle_candidates.json",
        all_puzzles
    )

    save_json(
        "puzzles_expanded_reviewed.json",
        approved
    )

    report["summary"] = {
        "total_puzzles": len(all_puzzles),
        "unique_ids": len(unique_ids),
        "total_unique_edges": len(edge_usage),
        "maximum_global_edge_repetition": max(
            edge_usage.values(),
            default=0
        ),
        "review_status": dict(review_counts)
    }

    save_json(
        "expanded_puzzle_generation_report.json",
        report
    )

    print("\n===== FINAL RESULTS =====")

    print("Total puzzles:", len(all_puzzles))
    print("Unique IDs:", len(unique_ids))
    print("Unique connections:", len(edge_usage))

    print(
        "Maximum global edge repetition:",
        max(edge_usage.values(), default=0)
    )

    print("\nReview status:")

    for status, count in review_counts.items():
        print(f"{status}: {count}")

    print("\nMost repeated connections:")

    for pair, count in edge_usage.most_common(10):
        print(f'{" -> ".join(pair)}: {count}')

    print("\nReview file:", REVIEW_FILE.name)

    print("\nExpanded puzzle generation completed!")


if __name__ == "__main__":
    main()
