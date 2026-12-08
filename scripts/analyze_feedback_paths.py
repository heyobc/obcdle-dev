
import json

from collections import Counter

from score_relations import ROOT, load_json

from generate_quality_puzzles import (
    SETTINGS,
    combine_graphs,
    generate_candidates,
    get_edges,
    rng,
    SEED
)

from generate_adaptive_puzzles import (
    analyze_feedback,
    collect_trusted_relations,
    build_adaptive_scores,
    build_adaptive_graph
)


def main():

    rng.seed(SEED)

    feedback_path = (
        ROOT / "data/raw/obcdle-feedback.json"
    )

    with feedback_path.open(
        encoding="utf-8-sig"
    ) as file:
        feedback = analyze_feedback(
            json.load(file)
        )

    liked = feedback["liked_relations"]

    approved = load_json(
        "puzzles_expanded_reviewed.json"
    )

    existing_chains = {
        tuple(puzzle["solution"])
        for puzzle in approved
    }

    existing_chains.update(
        feedback["voted_chains"]
    )

    records = load_json(
        "expanded_relation_scores.json"
    )

    scores = {
        (row["first"], row["second"]): row
        for row in records
    }

    trusted = collect_trusted_relations(
        scores,
        approved
    )

    adaptive_scores = build_adaptive_scores(
        scores,
        trusted,
        feedback
    )

    original_graphs = {
        difficulty: load_json(
            f"word_graph_expanded_{difficulty}.json"
        )
        for difficulty in SETTINGS
    }

    full_graph = combine_graphs(
        original_graphs
    )

    adaptive_graphs = {
        difficulty: build_adaptive_graph(
            graph,
            adaptive_scores
        )
        for difficulty, graph in original_graphs.items()
    }

    adaptive_graph = combine_graphs(
        adaptive_graphs
    )

    print("\n===== LIKED RELATION ANALYSIS =====")

    for first, second in sorted(liked):

        full_incoming = sorted(
            word
            for word, neighbors in full_graph.items()
            if first in neighbors
        )

        full_outgoing = full_graph.get(
            second, []
        )

        adaptive_incoming = sorted(
            word
            for word, neighbors in adaptive_graph.items()
            if first in neighbors
        )

        adaptive_outgoing = adaptive_graph.get(
            second, []
        )

        print(f"\nRELATION: {first} -> {second}")

        print(
            "Trusted:",
            (first, second) in trusted
        )

        print(
            "Adaptive:",
            (first, second) in adaptive_scores
        )

        print(
            "Adaptive score:",
            adaptive_scores.get(
                (first, second), {}
            ).get("quality_score")
        )

        print(
            "Full graph incoming:",
            full_incoming
        )

        print(
            "Full graph outgoing:",
            full_outgoing
        )

        print(
            "Adaptive incoming:",
            adaptive_incoming
        )

        print(
            "Adaptive outgoing:",
            adaptive_outgoing
        )

    print("\n===== CANDIDATE ANALYSIS =====")

    for difficulty, length in SETTINGS.items():

        print(f"\n===== {difficulty.upper()} =====")

        candidates, rejected = generate_candidates(
            adaptive_graphs[difficulty],
            full_graph,
            length,
            difficulty
        )

        novel = [
            chain
            for chain in candidates
            if tuple(chain) not in existing_chains
        ]

        usage = Counter()

        liked_candidates = []

        for chain in novel:

            edges = set(get_edges(chain))

            matches = edges & liked

            if matches:

                usage.update(matches)

                liked_candidates.append(
                    (chain, len(matches))
                )

        liked_candidates.sort(
            key=lambda item: -item[1]
        )

        print("Total candidates:", len(candidates))

        print("Novel candidates:", len(novel))

        print(
            "Candidates containing likes:",
            len(liked_candidates)
        )

        print("Rejected:", dict(rejected))

        print("\nLiked relation usage:")

        for pair in sorted(liked):

            print(
                f'{" -> ".join(pair)}: '
                f'{usage[pair]}'
            )

        print("\nSample liked candidates:")

        for chain, count in liked_candidates[:20]:

            print(
                f'{" -> ".join(chain)} '
                f'[Likes: {count}]'
            )

    print("\nFeedback path analysis completed!")


if __name__ == "__main__":
    main()
