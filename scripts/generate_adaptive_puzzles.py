
import csv
import json

from collections import Counter

from score_relations import ROOT

from build_expanded_graph import is_blocked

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
    test_solution_counter
)


# ==========================================
# CONFIGURATION
# ==========================================

FEEDBACK_FILE = (
    ROOT / "data/raw/obcdle-feedback.json"
)

REVIEW_FILE = (
    ROOT / "data/processed/expanded_puzzle_review.csv"
)

RELATION_LIKE_BONUS = 12
PUZZLE_LIKE_BONUS = 3


# ==========================================
# FEEDBACK LOADING
# ==========================================

def load_feedback():

    if not FEEDBACK_FILE.exists():

        raise FileNotFoundError(
            "Place obcdle-feedback.json inside data/raw/"
        )

    with FEEDBACK_FILE.open(
        encoding="utf-8-sig"
    ) as file:

        data = json.load(file)

    if data.get("version") != 1:
        raise ValueError("Unsupported feedback version.")

    return data


def analyze_feedback(feedback):

    liked_relations = set()
    disliked_relations = set()

    liked_puzzle_edges = set()
    voted_chains = set()

    for row in feedback.get("relationVotes", []):

        pair = (
            row["first"],
            row["second"]
        )

        if row["vote"] == "like":
            liked_relations.add(pair)

        elif row["vote"] == "dislike":
            disliked_relations.add(pair)

    for row in feedback.get("puzzleVotes", []):

        chain = row["solution"]

        voted_chains.add(tuple(chain))

        if row["vote"] == "like":

            liked_puzzle_edges.update(
                get_edges(chain)
            )

    # A direct dislike overrides a like.
    liked_relations -= disliked_relations
    liked_puzzle_edges -= disliked_relations

    return {
        "liked_relations": liked_relations,
        "disliked_relations": disliked_relations,
        "liked_puzzle_edges": liked_puzzle_edges,
        "voted_chains": voted_chains
    }


# ==========================================
# TRUSTED RELATIONS
# ==========================================

def collect_trusted_relations(
    scores,
    approved_puzzles
):

    trusted = {
        pair
        for pair, row in scores.items()
        if row["status"] == "approved"
    }

    for puzzle in approved_puzzles:

        trusted.update(
            get_edges(puzzle["solution"])
        )

    return {
        pair
        for pair in trusted
        if pair in scores
        and scores[pair]["status"] != "rejected"
        and not is_blocked(pair)
    }


def load_rejected_chains():

    rejected = set()

    if not REVIEW_FILE.exists():
        return rejected

    with REVIEW_FILE.open(
        encoding="utf-8-sig",
        newline=""
    ) as file:

        reader = csv.DictReader(
            file,
            delimiter=";"
        )

        for row in reader:

            if row["status"] == "rejected":

                rejected.add(
                    tuple(row["chain"].split(" -> "))
                )

    return rejected


# ==========================================
# ADAPTIVE QUALITY SCORING
# ==========================================

def build_adaptive_scores(
    scores,
    trusted,
    feedback
):

    adaptive_scores = {}

    liked = feedback["liked_relations"]
    disliked = feedback["disliked_relations"]

    liked_puzzle_edges = (
        feedback["liked_puzzle_edges"]
    )

    boosted = 0

    for pair, record in scores.items():

        if (
            record["status"] == "rejected"
            or pair in disliked
            or is_blocked(pair)
        ):
            continue

        if pair not in trusted:
            continue

        original_score = record.get(
            "quality_score", 0
        )

        # Trusted gameplay relations receive
        # a minimum selection score.
        baseline = max(original_score, 75)

        bonus = 0

        if pair in liked:

            bonus += RELATION_LIKE_BONUS

        if pair in liked_puzzle_edges:

            bonus += PUZZLE_LIKE_BONUS

        if bonus > 0:
            boosted += 1

        adjusted_score = min(
            100,
            baseline + bonus
        )

        adaptive_scores[pair] = {
            **record,

            "original_quality_score": original_score,

            "quality_score": round(
                adjusted_score, 2
            ),

            "feedback_bonus": bonus
        }

    print("Trusted relations:", len(trusted))
    print("Feedback-boosted relations:", boosted)
    print("Adaptive relations:", len(adaptive_scores))

    return adaptive_scores


# ==========================================
# ADAPTIVE GRAPH
# ==========================================

def build_adaptive_graph(
    graph,
    adaptive_scores
):

    filtered = {}

    for first, neighbors in graph.items():

        accepted = [
            second
            for second in neighbors
            if (first, second) in adaptive_scores
        ]

        if accepted:
            filtered[first] = accepted

    return filtered


# ==========================================
# TESTS
# ==========================================

def test_feedback_analysis():

    example = {
        "relationVotes": [
            {
                "first": "ince",
                "second": "çizgi",
                "vote": "like"
            },
            {
                "first": "kapı",
                "second": "duvar",
                "vote": "dislike"
            }
        ],

        "puzzleVotes": [
            {
                "solution": [
                    "ince", "çizgi", "film"
                ],
                "vote": "like"
            }
        ]
    }

    result = analyze_feedback(example)

    assert (
        "ince", "çizgi"
    ) in result["liked_relations"]

    assert (
        "kapı", "duvar"
    ) in result["disliked_relations"]

    assert (
        "çizgi", "film"
    ) in result["liked_puzzle_edges"]

    print("Feedback analysis tests: PASSED")


# ==========================================
# MAIN
# ==========================================

def main():

    rng.seed(SEED)

    test_solution_counter()
    test_feedback_analysis()

    feedback = analyze_feedback(
        load_feedback()
    )

    print("\n===== PLAYER FEEDBACK =====")

    print(
        "Liked relations:",
        len(feedback["liked_relations"])
    )

    print(
        "Disliked relations:",
        len(feedback["disliked_relations"])
    )

    print(
        "Edges from liked puzzles:",
        len(feedback["liked_puzzle_edges"])
    )

    print(
        "Previously rated puzzles:",
        len(feedback["voted_chains"])
    )

    # Load currently approved puzzles.

    approved_puzzles = load_json(
        "puzzles_expanded_reviewed.json"
    )

    approved_puzzles = [
        puzzle
        for puzzle in approved_puzzles
        if puzzle["review_status"] == "approved"
    ]

    existing_chains = {
        tuple(puzzle["solution"])
        for puzzle in approved_puzzles
    }

    existing_chains.update(
        feedback["voted_chains"]
    )

    existing_chains.update(
        load_rejected_chains()
    )

    # Load relation quality records.

    records = load_json(
        "expanded_relation_scores.json"
    )

    scores = {
        (row["first"], row["second"]): row
        for row in records
    }

    trusted = collect_trusted_relations(
        scores,
        approved_puzzles
    )

    adaptive_scores = build_adaptive_scores(
        scores,
        trusted,
        feedback
    )

    # Load original expanded graphs.

    original_graphs = {
        difficulty: load_json(
            f"word_graph_expanded_{difficulty}.json"
        )
        for difficulty in SETTINGS
    }

    # Validate against the larger graph,
    # not only the preferred relations.

    validation_graph = combine_graphs(
        original_graphs
    )

    adaptive_graphs = {
        difficulty: build_adaptive_graph(
            graph,
            adaptive_scores
        )
        for difficulty, graph
        in original_graphs.items()
    }

    all_puzzles = []
    report = {}

    edge_usage = Counter()
    segment_usage = Counter()

    # Penalize connections already present
    # in the approved puzzle pool.

    for puzzle in approved_puzzles:

        edge_usage.update(
            get_edges(puzzle["solution"])
        )

        segment_usage.update(
            get_segments(puzzle["solution"])
        )

    # ======================================
    # GENERATE NEW PUZZLES
    # ======================================

    for difficulty, length in SETTINGS.items():

        print(f"\n===== {difficulty.upper()} =====")

        graph = adaptive_graphs[difficulty]

        print(
            "Adaptive graph edges:",
            sum(map(len, graph.values()))
        )

        candidates, rejected = generate_candidates(
            graph,
            validation_graph,
            length,
            difficulty
        )

        novel_candidates = [
            chain
            for chain in candidates
            if tuple(chain) not in existing_chains
        ]

        duplicate_count = (
            len(candidates) -
            len(novel_candidates)
        )

        selected = select_diverse_puzzles(
            novel_candidates,
            adaptive_scores,
            difficulty,
            edge_usage,
            segment_usage
        )

        liked_connection_count = 0

        for puzzle in selected:

            chain = puzzle["solution"]
            edges = get_edges(chain)

            assert tuple(chain) not in existing_chains

            assert not (
                set(edges) &
                feedback["disliked_relations"]
            )

            assert all(
                pair in trusted
                for pair in edges
            )

            # Store original quality separately
            # from feedback-adjusted quality.

            puzzle["adaptive_score"] = (
                puzzle["quality_score"]
            )

            puzzle["quality_score"] = calculate_quality(
                chain,
                scores
            )

            puzzle["liked_connections"] = sum(
                pair in feedback["liked_relations"]
                for pair in edges
            )

            puzzle["source"] = "adaptive_generation"

            puzzle["review_status"] = "pending"

            liked_connection_count += (
                puzzle["liked_connections"]
            )

        all_puzzles.extend(selected)

        print("Valid candidates:", len(candidates))
        print("Previously existing:", duplicate_count)
        print("Novel candidates:", len(novel_candidates))
        print("Selected new puzzles:", len(selected))
        print("Liked connections used:", liked_connection_count)
        print("Rejected:", dict(rejected))

        print("\nTop sample puzzles:")

        for index, puzzle in enumerate(
            selected[:15], start=1
        ):

            chain = " -> ".join(
                puzzle["solution"]
            )

            print(
                f"{index:02d}. {chain}"
                f' [Quality: {puzzle["quality_score"]}]'
                f' [Adaptive: {puzzle["adaptive_score"]}]'
                f' [Liked: {puzzle["liked_connections"]}]'
            )

        report[difficulty] = {
            "graph_edges": sum(
                map(len, graph.values())
            ),
            "valid_candidates": len(candidates),
            "existing_chains_removed": duplicate_count,
            "novel_candidates": len(novel_candidates),
            "selected_puzzles": len(selected),
            "liked_connections_used": liked_connection_count,
            "rejected": dict(rejected)
        }

    # ======================================
    # VALIDATION
    # ======================================

    unique_ids = {
        puzzle["id"]
        for puzzle in all_puzzles
    }

    assert len(unique_ids) == len(all_puzzles)

    print("\nAdaptive puzzle validation: PASSED")

    # ======================================
    # EXPORT
    # ======================================

    save_json(
        "adaptive_puzzle_candidates.json",
        all_puzzles
    )

    report["summary"] = {
        "approved_pool_size": len(approved_puzzles),
        "trusted_relations": len(trusted),
        "adaptive_relations": len(adaptive_scores),
        "liked_relations": len(
            feedback["liked_relations"]
        ),
        "disliked_relations": len(
            feedback["disliked_relations"]
        ),
        "new_puzzles": len(all_puzzles),
        "unique_ids": len(unique_ids)
    }

    save_json(
        "adaptive_generation_report.json",
        report
    )

    print("\n===== FINAL RESULTS =====")

    print("Existing approved puzzles:", len(approved_puzzles))
    print("New adaptive puzzles:", len(all_puzzles))
    print("Unique IDs:", len(unique_ids))

    print("\nAdaptive puzzle generation completed!")


if __name__ == "__main__":
    main()
