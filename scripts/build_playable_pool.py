
from collections import Counter

from generate_adaptive_puzzles import (
    load_feedback,
    analyze_feedback,
    load_rejected_chains
)

from generate_quality_puzzles import (
    SETTINGS,
    load_json,
    save_json,
    get_edges,
    combine_graphs
)

from build_quality_graph import count_solutions
from build_expanded_graph import is_blocked


APPROVED_CHAINS = {
    "easy": [
        "kırmızı çizgi film yıldızı",
        "ikinci el ele geçirmek",
        "satış merkezi yönetim kurulu",
        "pazar günü geçmiş zaman",
        "seçim kurulu düzen kurmak",
        "başı açık devre dışı",
        "kişiye özel ders çalışmak",
        "ek ders kitabı okumak",
        "kişiye özel kalem kutusu",
        "şehir içi boş yere",
        "duvar resmi dil okulu",
        "kesin kayıt kabul günü",
        "baştan başa baş aşağı",
        "sıcak su altı üstü",
        "ikinci el kitabı okumak",
    ],

    "medium": [
        "ucu açık ara sıra dışı",
        "kurşun kalem ucu açık hava",
        "doğum günü geçmiş zaman geçirmek",
        "kişiye özel kalem kutusu kapağı",
        "kesin kayıt kabul günü geçmiş",
        "baştan başa baş aşağı yukarı",
        "iş merkezi yönetim kurulu düzen",
        "soğuk su altı üstü kapalı",
        "şehir içi boş zaman kazanmak",
    ],

    "hard": [
        "yerel saat başı açık devre dışı",
        "kurşun kalem ucu açık ara eleman",
        "masa başı açık ara sıra dışı",
        "kaya tuzu kuru boya kutusu kapağı",
        "limon tuzu kuru yük treni kaçırmak",
    ]
}


def main():

    old_puzzles = load_json(
        "puzzles_expanded_reviewed.json"
    )

    new_candidates = load_json(
        "adaptive_v2_puzzle_candidates.json"
    )

    raw_feedback = load_feedback()

    feedback = analyze_feedback(raw_feedback)

    disliked_relations = feedback[
        "disliked_relations"
    ]

    disliked_puzzles = {
        tuple(row["solution"])
        for row in raw_feedback.get(
            "puzzleVotes", []
        )
        if row["vote"] == "dislike"
    }

    rejected_chains = load_rejected_chains()

    graphs = {
        difficulty: load_json(
            f"word_graph_expanded_{difficulty}.json"
        )
        for difficulty in SETTINGS
    }

    validation_graph = combine_graphs(graphs)

    scores = {
        (row["first"], row["second"]): row
        for row in load_json(
            "expanded_relation_scores.json"
        )
    }

    approved_targets = {
        (difficulty, tuple(chain.split()))
        for difficulty, chains in
        APPROVED_CHAINS.items()
        for chain in chains
    }

    available_targets = {
        (
            puzzle["difficulty"],
            tuple(puzzle["solution"])
        )
        for puzzle in new_candidates
    }

    missing = approved_targets - available_targets

    if missing:

        print("Missing candidates:")

        for difficulty, chain in sorted(missing):
            print(
                difficulty,
                " -> ".join(chain)
            )

        raise RuntimeError(
            "Selected candidates are missing."
        )

    playable = []

    used_ids = set()
    used_chains = set()

    removed = Counter()
    added = Counter()

    def add_puzzle(puzzle, source):

        chain = puzzle["solution"]
        chain_key = tuple(chain)
        difficulty = puzzle["difficulty"]

        edges = get_edges(chain)

        if chain_key in disliked_puzzles:
            removed["disliked_puzzle"] += 1
            return

        if chain_key in rejected_chains:
            removed["rejected_puzzle"] += 1
            return

        if set(edges) & disliked_relations:
            removed["disliked_relation"] += 1
            return

        if any(
            is_blocked(pair)
            or scores.get(pair, {}).get(
                "status"
            ) == "rejected"
            for pair in edges
        ):
            removed["blocked_relation"] += 1
            return

        if puzzle["id"] in used_ids:
            removed["duplicate_id"] += 1
            return

        if chain_key in used_chains:
            removed["duplicate_chain"] += 1
            return

        if len(chain) != SETTINGS[difficulty]:
            removed["invalid_length"] += 1
            return

        if len(set(chain)) != len(chain):
            removed["repeated_word"] += 1
            return

        if not all(
            second in graphs[difficulty].get(
                first, []
            )
            for first, second in edges
        ):
            removed["invalid_relation"] += 1
            return

        solution_count = count_solutions(
            validation_graph,
            chain,
            difficulty == "hard"
        )

        if solution_count != 1:
            removed["non_unique"] += 1
            return

        updated = {
            **puzzle,
            "review_status": "approved",
            "source": source
        }

        playable.append(updated)

        used_ids.add(puzzle["id"])
        used_chains.add(chain_key)

        added[source] += 1

    # Keep existing approved puzzles.

    for puzzle in old_puzzles:

        if puzzle["review_status"] == "approved":
            add_puzzle(
                puzzle,
                "original_approved"
            )

    # Add selected adaptive puzzles.

    for puzzle in new_candidates:

        key = (
            puzzle["difficulty"],
            tuple(puzzle["solution"])
        )

        if key in approved_targets:
            add_puzzle(
                puzzle,
                "adaptive_approved"
            )

    counts = Counter(
        puzzle["difficulty"]
        for puzzle in playable
    )

    edge_usage = Counter(
        pair
        for puzzle in playable
        for pair in get_edges(
            puzzle["solution"]
        )
    )

    assert len(used_ids) == len(playable)
    assert len(used_chains) == len(playable)

    assert not (
        set(edge_usage) & disliked_relations
    )

    if not all(
        counts[difficulty] > 0
        for difficulty in SETTINGS
    ):
        raise RuntimeError(
            "A difficulty has no playable puzzles."
        )

    save_json(
        "puzzles_playable.json",
        playable
    )

    report = {
        "previous_pool": len(old_puzzles),
        "selected_new_candidates": len(
            approved_targets
        ),
        "retained_original": added[
            "original_approved"
        ],
        "added_adaptive": added[
            "adaptive_approved"
        ],
        "total_playable": len(playable),
        "difficulty_counts": dict(counts),
        "filtered_puzzles": dict(removed),
        "unique_relations": len(edge_usage),
        "maximum_edge_repetition": max(
            edge_usage.values(),
            default=0
        )
    }

    save_json(
        "playable_pool_report.json",
        report
    )

    print("\n===== PLAYABLE POOL =====")

    print(
        "Previous pool:",
        len(old_puzzles)
    )

    print(
        "Retained original puzzles:",
        added["original_approved"]
    )

    print(
        "Added adaptive puzzles:",
        added["adaptive_approved"]
    )

    print("\nDifficulty distribution:")

    for difficulty in SETTINGS:
        print(
            difficulty,
            counts[difficulty]
        )

    print(
        "\nFiltered puzzles:",
        dict(removed)
    )

    print(
        "Total playable puzzles:",
        len(playable)
    )

    print(
        "Unique IDs:",
        len(used_ids)
    )

    print("\nValidation: PASSED")

    print("\nMost repeated connections:")

    for pair, count in edge_usage.most_common(10):
        print(
            f'{" -> ".join(pair)}: {count}'
        )

    print("\nPlayable puzzle pool completed!")


if __name__ == "__main__":
    main()
