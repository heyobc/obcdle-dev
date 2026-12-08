
from collections import Counter

from score_relations import load_json, save_json

from build_expanded_graph import is_blocked

from generate_adaptive_puzzles import (
    load_feedback,
    analyze_feedback,
    collect_trusted_relations
)

from generate_quality_puzzles import SETTINGS


# ==========================================
# CONFIGURATION
# ==========================================

MIN_NEIGHBOR_QUALITY = 55

MAX_EXPANSION_DEPTH = 3

MAX_NEW_RELATIONS = 300

ALLOWED_STATUSES = {
    "approved",
    "high_candidate",
    "medium_candidate"
}


# ==========================================
# GRAPH UTILITIES
# ==========================================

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


def is_eligible(pair, scores, disliked):

    if pair in disliked:
        return False

    if is_blocked(pair):
        return False

    record = scores.get(pair)

    if not record:
        return False

    if record["status"] not in ALLOWED_STATUSES:
        return False

    if record["status"] == "approved":
        return True

    return (
        record.get("quality_score", 0)
        >= MIN_NEIGHBOR_QUALITY
    )


# ==========================================
# TARGETED GRAPH EXPANSION
# ==========================================

def expand_relations(
    full_pairs,
    trusted,
    liked,
    disliked,
    scores
):

    selected = {
        pair
        for pair in trusted
        if pair in full_pairs
        and pair not in disliked
        and not is_blocked(pair)
    }

    original = set(selected)

    active_likes = liked & selected

    frontier = {
        word
        for pair in active_likes
        for word in pair
    }

    visited_words = set()

    depth_report = []

    for depth in range(
        1, MAX_EXPANSION_DEPTH + 1
    ):

        if not frontier:
            break

        if len(selected - original) >= MAX_NEW_RELATIONS:
            break

        candidates = []

        for pair in sorted(full_pairs):

            if pair in selected:
                continue

            first, second = pair

            if (
                first not in frontier
                and second not in frontier
            ):
                continue

            if not is_eligible(
                pair, scores, disliked
            ):
                continue

            candidates.append(pair)

        candidates.sort(
            key=lambda pair: (
                -scores[pair]["quality_score"],
                pair
            )
        )

        remaining_budget = (
            MAX_NEW_RELATIONS
            - len(selected - original)
        )

        added = set(
            candidates[:remaining_budget]
        )

        selected.update(added)

        visited_words.update(frontier)

        frontier = {
            word
            for pair in added
            for word in pair
            if word not in visited_words
        }

        depth_report.append({
            "depth": depth,
            "new_relations": len(added)
        })

        print(
            f"Depth {depth}: "
            f"{len(added)} new relations"
        )

        if not added:
            break

    return selected, selected - original, depth_report


# ==========================================
# TESTS
# ==========================================

def test_expansion():

    full_pairs = {
        ("ince", "çizgi"),
        ("çizgi", "film"),
        ("film", "müziği"),
        ("film", "yıldızı"),
        ("kırmızı", "çizgi")
    }

    scores = {
        pair: {
            "status": "high_candidate",
            "quality_score": 85
        }
        for pair in full_pairs
    }

    trusted = {
        ("ince", "çizgi"),
        ("çizgi", "film"),
        ("film", "müziği")
    }

    liked = {
        ("çizgi", "film")
    }

    disliked = {
        ("film", "yıldızı")
    }

    selected, added, _ = expand_relations(
        full_pairs,
        trusted,
        liked,
        disliked,
        scores
    )

    assert (
        "kırmızı", "çizgi"
    ) in added

    assert (
        "film", "yıldızı"
    ) not in selected

    assert trusted <= selected

    print("Graph expansion tests: PASSED")


# ==========================================
# MAIN
# ==========================================

def main():

    test_expansion()

    feedback = analyze_feedback(
        load_feedback()
    )

    liked = feedback["liked_relations"]
    disliked = feedback["disliked_relations"]

    records = load_json(
        "expanded_relation_scores.json"
    )

    scores = {
        (row["first"], row["second"]): row
        for row in records
    }

    approved = load_json(
        "puzzles_expanded_reviewed.json"
    )

    trusted = collect_trusted_relations(
        scores,
        approved
    )

    report = {}

    all_added = set()

    for difficulty in SETTINGS:

        print(f"\n===== {difficulty.upper()} =====")

        original_graph = load_json(
            f"word_graph_expanded_{difficulty}.json"
        )

        full_pairs = graph_to_pairs(
            original_graph
        )

        selected, added, depth_report = (
            expand_relations(
                full_pairs,
                trusted,
                liked,
                disliked,
                scores
            )
        )

        assert not selected & disliked

        assert all(
            scores[pair]["status"] != "rejected"
            for pair in selected
        )

        graph = pairs_to_graph(selected)

        save_json(
            f"word_graph_adaptive_{difficulty}.json",
            graph
        )

        all_added.update(added)

        print(
            "Original trusted relations:",
            len(selected - added)
        )

        print(
            "New candidate relations:",
            len(added)
        )

        print(
            "Total adaptive relations:",
            len(selected)
        )

        print("\nSample new relations:")

        ranked = sorted(
            added,
            key=lambda pair: (
                -scores[pair]["quality_score"],
                pair
            )
        )

        for first, second in ranked[:25]:

            score = scores[
                (first, second)
            ]["quality_score"]

            print(
                f"{first} -> {second}"
                f" [Quality: {score}]"
            )

        report[difficulty] = {
            "original_trusted": len(selected - added),
            "new_relations": len(added),
            "total_relations": len(selected),
            "expansion_depths": depth_report
        }

    # Preserve original quality records.
    # Expansion does not automatically approve relations.

    save_json(
        "adaptive_expansion_relations.json",
        [
            {
                **scores[pair],
                "expansion_status": "pending"
            }
            for pair in sorted(all_added)
        ]
    )

    print("\n===== LIKED RELATION NEIGHBORS =====")

    for difficulty in SETTINGS:

        graph = load_json(
            f"word_graph_adaptive_{difficulty}.json"
        )

        print(f"\n{difficulty.upper()}")

        for first, second in sorted(liked):

            incoming = sorted(
                word
                for word, neighbors in graph.items()
                if first in neighbors
            )

            outgoing = graph.get(
                second, []
            )

            print(f"\n{first} -> {second}")
            print("Incoming:", incoming)
            print("Outgoing:", outgoing)

    status_counts = Counter(
        scores[pair]["status"]
        for pair in all_added
    )

    report["summary"] = {
        "unique_new_relations": len(all_added),
        "liked_relations": len(liked),
        "disliked_relations": len(disliked),
        "original_status_counts": dict(status_counts)
    }

    save_json(
        "adaptive_expansion_report.json",
        report
    )

    print("\n===== COMPLETED =====")

    print(
        "Unique new relations:",
        len(all_added)
    )

    print("Smart graph expansion completed!")


if __name__ == "__main__":
    main()
