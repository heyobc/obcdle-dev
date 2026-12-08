
import json
import random
import hashlib

from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data/processed"

SEED = 42
CHAIN_LENGTH = 6
PUZZLES_PER_DIFFICULTY = 20
MAX_ATTEMPTS = 5000

rng = random.Random(SEED)

DIFFICULTIES = ["easy", "medium", "hard"]

# Experimental gameplay exclusions
EXCLUDED_WORDS = {
    "var", "yok", "olan", "oldu", "olacak",
    "bununla", "onunla", "şununla",
    "hele", "ırzı", "uyuşturucu",
    "sıçan"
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


def clean_graph(graph):
    cleaned = {}

    for word, neighbors in graph.items():

        if word in EXCLUDED_WORDS:
            continue

        accepted = [
            neighbor
            for neighbor in neighbors
            if neighbor not in EXCLUDED_WORDS
        ]

        if accepted:
            cleaned[word] = accepted

    return cleaned


def generate_chain(graph, length):
    starts = list(graph)

    if not starts:
        return None

    start = rng.choice(starts)
    budget = 2000

    def dfs(path):
        nonlocal budget

        if budget <= 0:
            return None

        budget -= 1

        if len(path) == length:
            return path.copy()

        neighbors = list(graph.get(path[-1], []))
        rng.shuffle(neighbors)

        for neighbor in neighbors:

            if neighbor in path:
                continue

            path.append(neighbor)

            result = dfs(path)

            if result is not None:
                return result

            path.pop()

            if budget <= 0:
                break

        return None

    return dfs([start])


def create_clues(chain):
    return [
        {
            "first_letter": word[0],
            "length": len(word)
        }
        for word in chain[1:-1]
    ]


def count_solutions(graph, start, end, clues):
    solutions = 0

    def dfs(path, clue_index):
        nonlocal solutions

        # We only need to distinguish 0, 1 and 2+.
        if solutions >= 2:
            return

        current = path[-1]

        if clue_index == len(clues):

            if (
                end in graph.get(current, [])
                and end not in path
            ):
                solutions += 1

            return

        clue = clues[clue_index]

        for neighbor in graph.get(current, []):

            if solutions >= 2:
                return

            if neighbor in path or neighbor == end:
                continue

            if len(neighbor) != clue["length"]:
                continue

            if neighbor[0] != clue["first_letter"]:
                continue

            dfs(
                path + [neighbor],
                clue_index + 1
            )

    dfs([start], 0)

    return solutions


def create_puzzle(chain, difficulty):
    puzzle_id = hashlib.sha256(
        "|".join(chain).encode("utf-8")
    ).hexdigest()[:16]

    return {
        "id": puzzle_id,
        "difficulty": difficulty,
        "start": chain[0],
        "end": chain[-1],
        "clues": create_clues(chain),
        "solution": chain,
        "mistake_limit": 6,
        "review_status": "pending"
    }


def main():
    all_puzzles = []
    seen_chains = set()

    # Check uniqueness against the larger candidate graph.
    validation_graph = load_json(
        "word_graph_candidates.json"
    )

    report = {}

    for difficulty in DIFFICULTIES:

        graph = clean_graph(
            load_json(f"word_graph_{difficulty}.json")
        )

        generated = 0
        ambiguous = 0
        failed = 0
        duplicates = 0
        attempts = 0

        print(f"\n===== {difficulty.upper()} =====")

        while (
            generated < PUZZLES_PER_DIFFICULTY
            and attempts < MAX_ATTEMPTS
        ):
            attempts += 1

            chain = generate_chain(
                graph,
                CHAIN_LENGTH
            )

            if chain is None:
                failed += 1
                continue

            chain_key = tuple(chain)

            if chain_key in seen_chains:
                duplicates += 1
                continue

            clues = create_clues(chain)

            solution_count = count_solutions(
                validation_graph,
                chain[0],
                chain[-1],
                clues
            )

            if solution_count != 1:
                ambiguous += 1
                continue

            seen_chains.add(chain_key)

            puzzle = create_puzzle(chain, difficulty)

            all_puzzles.append(puzzle)
            generated += 1

            print(
                f"{generated:02d}. "
                + " -> ".join(chain)
            )

        report[difficulty] = {
            "generated": generated,
            "attempts": attempts,
            "failed_generation": failed,
            "non_unique_rejected": ambiguous,
            "duplicate_rejected": duplicates
        }

        print("\nStatistics:", report[difficulty])

    save_json("puzzle_candidates.json", all_puzzles)
    save_json("puzzle_generation_report.json", report)

    print("\n===== GENERATION COMPLETED =====")
    print("Total puzzles:", len(all_puzzles))
    print("Unique puzzle IDs:", len({
        puzzle["id"] for puzzle in all_puzzles
    }))


if __name__ == "__main__":
    main()
