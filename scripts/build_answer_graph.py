
from collections import Counter

from score_relations import (
    load_json,
    save_json,
    normalize_turkish,
    is_valid_word
)

from build_expanded_graph import is_blocked
from generate_quality_puzzles import get_edges


# ==========================================
# CONFIGURATION
# ==========================================

ALLOWED_STATUSES = {
    "approved",
    "high_candidate"
}

MIN_HIGH_CANDIDATE_SCORE = 80


# ==========================================
# GRAPH UTILITIES
# ==========================================

def valid_pair(pair):

    first, second = pair

    return (
        first != second
        and is_valid_word(first)
        and is_valid_word(second)
        and 2 <= len(first) <= 12
        and 2 <= len(second) <= 12
        and not is_blocked(pair)
    )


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

        "edges": sum(
            map(len, graph.values())
        ),

        "intermediate_nodes": len(
            outgoing & incoming
        )
    }


# ==========================================
# BUILD ANSWER GRAPH
# ==========================================

def build_graph(
    records,
    puzzles,
    tdk_records
):

    trusted = set()
    candidates = set()
    rejected = set()

    sources = Counter()

    # Existing relation database.

    for row in records:

        pair = (
            row["first"],
            row["second"]
        )

        status = row["status"]

        if status == "rejected":

            rejected.add(pair)

        elif status == "approved":

            trusted.add(pair)

            sources["approved_relations"] += 1

        elif (
            status == "high_candidate"
            and row.get("quality_score", 0)
            >= MIN_HIGH_CANDIDATE_SCORE
        ):

            candidates.add(pair)

            sources["high_quality_candidates"] += 1

    # Relations from manually approved puzzles.

    for puzzle in puzzles:

        if puzzle["review_status"] != "approved":
            continue

        for pair in get_edges(
            puzzle["solution"]
        ):

            trusted.add(pair)

            sources["playable_relations"] += 1

    # Manual TDK and gameplay decisions.

    for row in tdk_records:

        pair = (
            normalize_turkish(row["first"]),
            normalize_turkish(row["second"])
        )

        if (
            row["game_decision"] == "rejected"
            or row.get("blocked", False)
        ):

            rejected.add(pair)

        elif (
            row["game_decision"] == "approved"
            and row.get(
                "eligible_for_gameplay",
                False
            )
        ):

            trusted.add(pair)

            sources["tdk_review_approved"] += 1

            if row["tdk_status"] == "verified":

                sources["tdk_verified"] += 1

    trusted = {
        pair
        for pair in trusted
        if valid_pair(pair)
        and pair not in rejected
    }

    candidates = {
        pair
        for pair in candidates
        if valid_pair(pair)
        and pair not in rejected
        and pair not in trusted
    }

    assert not trusted & rejected
    assert not candidates & rejected
    assert not trusted & candidates

    return trusted, candidates, rejected, sources


# ==========================================
# OFFLINE TESTS
# ==========================================

def test_graph_builder():

    records = [
        {
            "first": "ince",
            "second": "çizgi",
            "status": "approved",
            "quality_score": 90
        },
        {
            "first": "çizgi",
            "second": "film",
            "status": "high_candidate",
            "quality_score": 90
        },
        {
            "first": "kapı",
            "second": "duvar",
            "status": "rejected",
            "quality_score": 100
        },
        {
            "first": "film",
            "second": "yıldızı",
            "status": "low_candidate",
            "quality_score": 20
        }
    ]

    trusted, candidates, rejected, _ = (
        build_graph(records, [], [])
    )

    assert ("ince", "çizgi") in trusted

    assert ("çizgi", "film") in candidates

    assert ("kapı", "duvar") in rejected

    assert ("kapı", "duvar") not in trusted

    assert ("film", "yıldızı") not in candidates

    print("Answer graph tests: PASSED")


# ==========================================
# MAIN
# ==========================================

def main():

    test_graph_builder()

    records = load_json(
        "expanded_relation_scores.json"
    )

    puzzles = load_json(
        "puzzles_playable.json"
    )

    tdk_records = load_json(
        "tdk_validation_results.json"
    )

    trusted, candidates, rejected, sources = (
        build_graph(
            records,
            puzzles,
            tdk_records
        )
    )

    trusted_graph = pairs_to_graph(
        trusted
    )

    candidate_graph = pairs_to_graph(
        candidates
    )

    combined_graph = pairs_to_graph(
        trusted | candidates
    )

    # Every existing playable puzzle must remain
    # compatible with the trusted answer graph.

    conflicts = []

    for puzzle in puzzles:

        if puzzle["review_status"] != "approved":
            continue

        for pair in get_edges(
            puzzle["solution"]
        ):

            if pair not in trusted:

                conflicts.append({
                    "puzzle_id": puzzle["id"],
                    "relation": list(pair)
                })

    if conflicts:

        print("\n===== GRAPH CONFLICTS =====")

        for conflict in conflicts:

            print(conflict)

        raise RuntimeError(
            "Some playable puzzles contain "
            "rejected or invalid relations."
        )

    output = {
        "version": 1,

        "trusted": trusted_graph,

        "candidates": candidate_graph
    }

    save_json(
        "answer_graph.json",
        output
    )

    report = {
        "playable_puzzles": len(puzzles),

        "trusted_graph": graph_statistics(
            trusted_graph
        ),

        "candidate_graph": graph_statistics(
            candidate_graph
        ),

        "combined_graph": graph_statistics(
            combined_graph
        ),

        "rejected_relations": len(rejected),

        "source_counts": dict(sources),

        "playable_conflicts": len(conflicts)
    }

    save_json(
        "answer_graph_report.json",
        report
    )

    print("\n===== ANSWER GRAPH REPORT =====")

    print(
        "Playable puzzles:",
        len(puzzles)
    )

    print(
        "Trusted graph:",
        report["trusted_graph"]
    )

    print(
        "Candidate graph:",
        report["candidate_graph"]
    )

    print(
        "Combined graph:",
        report["combined_graph"]
    )

    print(
        "Rejected relations:",
        len(rejected)
    )

    print(
        "Source counts:",
        dict(sources)
    )

    print(
        "Playable conflicts:",
        len(conflicts)
    )

    print("\nValidation: PASSED")

    print("Answer graph successfully generated!")


if __name__ == "__main__":
    main()
