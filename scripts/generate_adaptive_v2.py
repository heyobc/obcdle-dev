
from collections import Counter

from generate_adaptive_puzzles import (
    load_feedback,
    analyze_feedback,
    load_rejected_chains,
)

from generate_quality_puzzles import (
    SEED,
    rng,
    SETTINGS,
    load_json,
    save_json,
    combine_graphs,
    get_edges,
    get_segments,
    generate_candidates,
    calculate_quality,
    select_diverse_puzzles,
    test_solution_counter,
)

from build_expanded_graph import is_blocked


# ==========================================
# CONFIGURATION
# ==========================================

RELATION_LIKE_BONUS = 25
PUZZLE_LIKE_BONUS = 5

MAX_GLOBAL_EDGE_USAGE = 12
MAX_GLOBAL_SEGMENT_USAGE = 3


# ==========================================
# QUALITY SCORING
# ==========================================

def build_feedback_scores(scores, feedback):

    result = {}

    for pair, record in scores.items():

        if record["status"] == "rejected":
            continue

        if pair in feedback["disliked_relations"]:
            continue

        if is_blocked(pair):
            continue

        bonus = 0

        if pair in feedback["liked_relations"]:
            bonus += RELATION_LIKE_BONUS

        if pair in feedback["liked_puzzle_edges"]:
            bonus += PUZZLE_LIKE_BONUS

        original_score = record.get(
            "quality_score", 0
        )

        result[pair] = {
            **record,
            "original_quality_score": original_score,
            "quality_score": original_score + bonus,
            "feedback_bonus": bonus
        }

    return result


# ==========================================
# GRAPH FILTERING
# ==========================================

def filter_graph(graph, scores):

    result = {}

    for first, neighbors in graph.items():

        accepted = [
            second
            for second in neighbors
            if (first, second) in scores
        ]

        if accepted:
            result[first] = accepted

    return result


# ==========================================
# DIVERSITY VALIDATION
# ==========================================

def respects_global_limits(
    chain,
    edge_usage,
    segment_usage
):

    return (
        all(
            edge_usage[pair] < MAX_GLOBAL_EDGE_USAGE
            for pair in get_edges(chain)
        )
        and all(
            segment_usage[segment]
            < MAX_GLOBAL_SEGMENT_USAGE
            for segment in get_segments(chain)
        )
    )


# ==========================================
# MAIN
# ==========================================

def main():

    rng.seed(SEED)

    test_solution_counter()

    feedback = analyze_feedback(
        load_feedback()
    )

    liked = feedback["liked_relations"]
    disliked = feedback["disliked_relations"]

    print("Liked relations:", len(liked))
    print("Disliked relations:", len(disliked))

    approved = load_json(
        "puzzles_expanded_reviewed.json"
    )

    approved = [
        puzzle
        for puzzle in approved
        if puzzle["review_status"] == "approved"
    ]

    existing_chains = {
        tuple(puzzle["solution"])
        for puzzle in approved
    }

    existing_chains.update(
        feedback["voted_chains"]
    )

    existing_chains.update(
        load_rejected_chains()
    )

    records = load_json(
        "expanded_relation_scores.json"
    )

    scores = {
        (row["first"], row["second"]): row
        for row in records
    }

    adaptive_scores = build_feedback_scores(
        scores,
        feedback
    )

    original_graphs = {
        difficulty: load_json(
            f"word_graph_expanded_{difficulty}.json"
        )
        for difficulty in SETTINGS
    }

    validation_graph = combine_graphs(
        original_graphs
    )

    graphs = {
        difficulty: filter_graph(
            load_json(
                f"word_graph_adaptive_{difficulty}.json"
            ),
            adaptive_scores
        )
        for difficulty in SETTINGS
    }

    edge_usage = Counter()
    segment_usage = Counter()

    for puzzle in approved:

        edge_usage.update(
            get_edges(puzzle["solution"])
        )

        segment_usage.update(
            get_segments(puzzle["solution"])
        )

    all_puzzles = []
    report = {}

    # ======================================
    # PUZZLE GENERATION
    # ======================================

    for difficulty, length in SETTINGS.items():

        print(f"\n===== {difficulty.upper()} =====")

        graph = graphs[difficulty]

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

        novel = [
            chain
            for chain in candidates
            if tuple(chain) not in existing_chains
        ]

        liked_candidates = [
            chain
            for chain in novel
            if set(get_edges(chain)) & liked
        ]

        eligible = [
            chain
            for chain in novel
            if respects_global_limits(
                chain,
                edge_usage,
                segment_usage
            )
        ]

        # Use temporary counters during selection.
        # Only accepted puzzles update real counters.

        selected = select_diverse_puzzles(
            eligible,
            adaptive_scores,
            difficulty,
            edge_usage.copy(),
            segment_usage.copy()
        )

        accepted = []

        # Prioritize puzzles containing liked relations
        # before applying the final global limits.

        selected.sort(
            key=lambda puzzle: (
                -len(
                    set(
                        get_edges(puzzle["solution"])
                    ) & liked
                ),
                -puzzle["quality_score"]
            )
        )

        for puzzle in selected:

            chain = puzzle["solution"]
            edges = get_edges(chain)

            if not respects_global_limits(
                chain,
                edge_usage,
                segment_usage
            ):
                continue

            assert not set(edges) & disliked

            assert tuple(chain) not in existing_chains

            puzzle["adaptive_score"] = (
                puzzle["quality_score"]
            )

            puzzle["quality_score"] = calculate_quality(
                chain,
                scores
            )

            puzzle["liked_connections"] = sum(
                pair in liked
                for pair in edges
            )

            puzzle["source"] = "adaptive_v2"

            puzzle["review_status"] = "pending"

            edge_usage.update(edges)

            segment_usage.update(
                get_segments(chain)
            )

            existing_chains.add(tuple(chain))

            accepted.append(puzzle)

        all_puzzles.extend(accepted)

        likes_used = sum(
            puzzle["liked_connections"]
            for puzzle in accepted
        )

        puzzles_with_likes = sum(
            puzzle["liked_connections"] > 0
            for puzzle in accepted
        )

        print("Valid candidates:", len(candidates))
        print("Novel candidates:", len(novel))

        print(
            "Candidates containing likes:",
            len(liked_candidates)
        )

        print("Selected new puzzles:", len(accepted))

        print(
            "Puzzles containing likes:",
            puzzles_with_likes
        )

        print("Liked connections used:", likes_used)

        print("Rejected:", dict(rejected))

        print("\nTop sample puzzles:")

        for index, puzzle in enumerate(
            accepted[:20], start=1
        ):

            print(
                f'{index:02d}. '
                f'{" -> ".join(puzzle["solution"])} '
                f'[Quality: {puzzle["quality_score"]}] '
                f'[Adaptive: {puzzle["adaptive_score"]}] '
                f'[Liked: {puzzle["liked_connections"]}]'
            )

        report[difficulty] = {
            "graph_edges": sum(
                map(len, graph.values())
            ),
            "valid_candidates": len(candidates),
            "novel_candidates": len(novel),
            "candidates_containing_likes": len(
                liked_candidates
            ),
            "selected_puzzles": len(accepted),
            "puzzles_containing_likes": puzzles_with_likes,
            "liked_connections_used": likes_used,
            "rejected": dict(rejected)
        }

    # ======================================
    # FINAL VALIDATION
    # ======================================

    unique_ids = {
        puzzle["id"]
        for puzzle in all_puzzles
    }

    assert len(unique_ids) == len(all_puzzles)

    for puzzle in all_puzzles:

        assert len(puzzle["solution"]) == (
            SETTINGS[puzzle["difficulty"]]
        )

        assert not (
            set(get_edges(puzzle["solution"]))
            & disliked
        )

    used_likes = {
        pair
        for puzzle in all_puzzles
        for pair in get_edges(puzzle["solution"])
        if pair in liked
    }

    print("\n===== LIKED RELATION USAGE =====")

    for first, second in sorted(liked):

        status = (
            "USED"
            if (first, second) in used_likes
            else "NOT USED"
        )

        print(f"{first} -> {second}: {status}")

    report["summary"] = {
        "approved_pool_size": len(approved),
        "new_puzzles": len(all_puzzles),
        "unique_ids": len(unique_ids),
        "liked_relations": len(liked),
        "distinct_liked_relations_used": len(used_likes),
        "disliked_relations": len(disliked),
        "maximum_global_edge_repetition": max(
            edge_usage.values(), default=0
        ),
        "maximum_global_segment_repetition": max(
            segment_usage.values(), default=0
        )
    }

    save_json(
        "adaptive_v2_puzzle_candidates.json",
        all_puzzles
    )

    save_json(
        "adaptive_v2_report.json",
        report
    )

    print("\n===== FINAL RESULTS =====")

    print("Existing approved puzzles:", len(approved))
    print("New adaptive puzzles:", len(all_puzzles))
    print("Unique IDs:", len(unique_ids))

    print(
        "Distinct liked relations used:",
        len(used_likes),
        "/",
        len(liked)
    )

    print("Validation: PASSED")
    print("Adaptive V2 generation completed!")


if __name__ == "__main__":
    main()
