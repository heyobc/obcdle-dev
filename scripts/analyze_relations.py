
import json
import random

from pathlib import Path
from collections import defaultdict


ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data/processed"

MIN_LENGTH = 2
MAX_LENGTH = 12
CHAIN_LENGTH = 6

rng = random.Random(42)


def load_json(filename):
    with (DATA / filename).open(encoding="utf-8") as file:
        return json.load(file)


def save_json(filename, data):
    with (DATA / filename).open("w", encoding="utf-8") as file:
        json.dump(data, file, ensure_ascii=False, indent=2)


def build_graph(pairs):
    outgoing = defaultdict(set)
    incoming = defaultdict(set)

    for first, second in pairs:

        if first == second:
            continue

        if not (
            MIN_LENGTH <= len(first) <= MAX_LENGTH
            and MIN_LENGTH <= len(second) <= MAX_LENGTH
        ):
            continue

        outgoing[first].add(second)
        incoming[second].add(first)

    graph = {
        word: sorted(neighbors)
        for word, neighbors in sorted(outgoing.items())
    }

    return graph, incoming


def generate_sample_chain(graph, length=6):
    starts = sorted(graph)

    if not starts:
        return None

    for _ in range(1000):
        chain = [rng.choice(starts)]

        while len(chain) < length:
            candidates = [
                word
                for word in graph.get(chain[-1], [])
                if word not in chain
            ]

            if not candidates:
                break

            chain.append(rng.choice(candidates))

        if len(chain) == length:
            return chain

    return None


def main():
    pairs = load_json("pair_candidates.json")
    words = set(load_json("words.json"))

    graph, incoming = build_graph(pairs)

    nodes = set(graph) | set(incoming)

    edge_count = sum(
        len(neighbors)
        for neighbors in graph.values()
    )

    intermediate_nodes = set(graph) & set(incoming)

    print("===== OBCDLE GRAPH ANALYSIS =====")

    print("Original pair candidates:", len(pairs))
    print("Filtered graph edges:", edge_count)
    print("Unique graph nodes:", len(nodes))
    print("Words with outgoing edges:", len(graph))
    print("Words with incoming edges:", len(incoming))
    print("Possible intermediate words:", len(intermediate_nodes))
    print("Nodes outside dictionary:", len(nodes - words))

    print("\n===== TOP 15 OUTGOING WORDS =====")

    for word, neighbors in sorted(
        graph.items(),
        key=lambda item: (-len(item[1]), item[0])
    )[:15]:
        print(f"{word}: {len(neighbors)}")

    print("\n===== TOP 15 INCOMING WORDS =====")

    for word, neighbors in sorted(
        incoming.items(),
        key=lambda item: (-len(item[1]), item[0])
    )[:15]:
        print(f"{word}: {len(neighbors)}")

    print("\n===== SAMPLE WORD CONNECTIONS =====")

    for word in [
        "kara", "para", "göz", "su",
        "el", "yol", "baş", "kitap"
    ]:
        neighbors = graph.get(word, [])

        print(f"{word}: {', '.join(neighbors[:15])}")

    print("\n===== SAMPLE WORD CHAINS =====")

    seen = set()

    for _ in range(100):
        if len(seen) >= 15:
            break

        chain = generate_sample_chain(graph, CHAIN_LENGTH)

        if chain and tuple(chain) not in seen:
            seen.add(tuple(chain))

            print(f"{len(seen)}. {' -> '.join(chain)}")

    save_json("word_graph_candidates.json", graph)

    print("\nGenerated unique samples:", len(seen))
    print("Candidate graph successfully generated!")


if __name__ == "__main__":
    main()
