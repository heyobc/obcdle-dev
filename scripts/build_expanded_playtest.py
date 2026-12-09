"""Expand the local playtest with separately reviewed Stage 39.6 editorial edges."""

import csv
import json
from collections import Counter, defaultdict

from build_chain_playtest import DATA, LABELS, LENGTHS, contiguous, edges, graph_edges
from build_chain_playtest import paths, plausible_guesses, read, signature
from generate_puzzles import create_puzzle
from validate_release_data import word

SCOPE = "stage39_6_playtest"
TARGET = 250
UNSUITABLE_SEGMENTS = {("yıkama", "suyu", "içmek"), ("yıkama", "suyu", "kaynatmak")}


def read_csv(name):
    with (DATA / f"{name}.csv").open(encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file, delimiter=";"))


def write_json(name, value):
    (DATA / f"stage39_6_{name}.json").write_text(
        json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8",
    )


def draft_edges():
    result = defaultdict(set)
    for line in (DATA / "stage39_6_editorial_drafts.txt").read_text(encoding="utf-8").splitlines():
        if line.startswith("[") and line.endswith("]"):
            section = line[1:-1]
        elif line.strip():
            chain = line.split()
            if len(chain) < 2 or any(not word(item) or not 2 <= len(item) <= 12 for item in chain):
                raise ValueError(f"Invalid draft: {line}")
            for a, b in edges(chain):
                if a == b:
                    raise ValueError(f"Repeated word in draft: {line}")
                result[(a, b)].add(section)
    return result


def reviewed_edges(base, quarantine):
    drafts = draft_edges()
    expected = drafts.keys() - base
    accepted, held = {}, {}
    for row in read_csv("stage39_6_editorial_review"):
        pair = row["onceki"], row["sonraki"]
        if pair not in expected or pair in accepted or pair in held or row["kategori"] not in drafts[pair]:
            raise ValueError(f"Unexpected or duplicate decision: {pair!r}")
        if row["insan_onayi"] != "bekliyor" or row["dagitim"] != "pending_review":
            raise ValueError(f"Missing pending approval status: {pair!r}")
        if row["karar"] == "deneysel_kabul" and row["seviye"] in {"tum", "orta_zor"}:
            if pair in quarantine:
                raise ValueError(f"Quarantined edge would be reintroduced: {pair!r}")
            accepted[pair] = row
        elif row["karar"] == "beklet" and row["gerekce"]:
            held[pair] = row
        else:
            raise ValueError(f"Missing linguistic decision: {pair!r}")
    if accepted.keys() | held.keys() != expected:
        raise ValueError("Every new draft edge requires one decision.")
    return accepted, held


def similarity_masks(chain):
    # A single changed word, including only the beginning or the ending.
    return [(i, chain[:i] + chain[i + 1:]) for i in range(len(chain))]


def fingerprints(chain):
    return set(chain), edges(chain), tuple(contiguous(chain, 3)), similarity_masks(chain)


def select(level, old, groups, reviewed, originals, graph, total_edges):
    existing = [tuple(puzzle["solution"]) for puzzle in old]
    starts, words, links, triples = Counter(), Counter(), Counter(), Counter()
    masks, signatures = set(), set()

    def register(chain):
        chain_words, pairs, segments, variants = fingerprints(chain)
        starts[chain[0]] += 1
        words.update(chain_words)
        links.update(pairs)
        triples.update(segments)
        masks.update(variants)
        signatures.add(signature(chain, level))

    for chain in existing:
        register(chain)

    info = {}
    for options in groups.values():
        if any(UNSUITABLE_SEGMENTS.intersection(contiguous(chain, 3)) for chain in options):
            continue
        for chain in options:
            chain_words, pairs, segments, variants = fingerprints(chain)
            if (chain in originals or chain in existing
                    or not (set(pairs) & reviewed.keys())):
                continue
            if level == "easy" and (
                max(map(len, chain)) > 9
                or any(reviewed.get(pair, {}).get("seviye") == "orta_zor" for pair in pairs)
            ):
                continue
            pressure = plausible_guesses(chain, graph, level)
            interest = abs(pressure - {"easy": 0, "medium": 1, "hard": 2}[level])
            themes = tuple(sorted({reviewed[pair]["kategori"] for pair in pairs if pair in reviewed}))
            info[chain] = (chain_words, pairs, segments, variants, interest, themes)

    # Existing repetition is grandfathered. A new entry may not add near duplicates.
    theme_uses = Counter()
    chosen = []
    while info and len(existing) + len(chosen) < TARGET:
        feasible = {}
        for chain, (chain_words, pairs, segments, variants, interest, themes) in info.items():
            if signature(chain, level) in signatures or any(mask in masks for mask in variants):
                continue
            if (starts[chain[0]] >= 4 or any(words[item] >= 22 for item in chain_words)
                    or any(links[pair] >= 7 or total_edges[pair] >= 13 for pair in pairs)
                    or any(triples[segment] >= 3 for segment in segments)):
                continue
            feasible[chain] = (
                7 * sum(links[pair] for pair in pairs)
                + 2 * sum(total_edges[pair] for pair in pairs)
                + 6 * sum(triples[part] for part in segments)
                + sum(words[item] for item in chain_words)
                + 5 * starts[chain[0]],
                sum(theme_uses[theme] for theme in themes),
                interest,
                -sum(pair in reviewed for pair in pairs),
                chain,
            )
        if not feasible:
            break
        champion = min(feasible, key=feasible.get)
        theme_uses.update(info[champion][-1])
        register(champion)
        total_edges.update(edges(champion))
        chosen.append(champion)
        info = {candidate: info[candidate] for candidate in feasible if candidate != champion}
    return chosen


def alternatives_stats(chains, groups, level):
    alternate_count = early_count = extra = 0
    forks = set()
    for chain in chains:
        options = groups[signature(chain, level)]
        if len(options) == 1:
            continue
        alternate_count += 1
        extra += len(options) - 1
        early = False
        for other in options:
            if other == chain:
                continue
            row = next(i for i, (old, new) in enumerate(zip(chain, other)) if old != new)
            early |= row < len(chain) - 1
            forks.add((chain[row - 1], *sorted((chain[row], other[row]))))
        early_count += early
    return {
        "multi_solution": alternate_count, "early": early_count,
        "other_complete_paths": extra, "distinct_first_forks": len(forks),
    }


def usage(chains):
    starts = Counter(chain[0] for chain in chains)
    words = Counter(word for chain in chains for word in chain)
    pairs = Counter(" ".join(pair) for chain in chains for pair in edges(chain))
    masks = Counter(mask for chain in chains for mask in similarity_masks(chain))
    long_segments = Counter((len(chain), segment) for chain in chains if len(chain) > 4
                            for segment in contiguous(chain, len(chain) - 2))
    return {
        "unique_starts": len(starts), "unique_words": len(words), "unique_edges": len(pairs),
        "top_20_edges": sorted(pairs.items(), key=lambda item: (-item[1], item[0]))[:20],
        "top_20_words": sorted(words.items(), key=lambda item: (-item[1], item[0]))[:20],
        "one_word_difference": sum(count * (count - 1) // 2 for count in masks.values()),
        "repeated_long_segments": sum(count > 1 for count in long_segments.values()),
        "most_repeated_long_segments": [
            [" ".join(segment), count] for (_, segment), count in long_segments.most_common(10) if count > 1
        ],
    }


def main():
    previous = read("stage39_4_experimental_puzzles")
    base = graph_edges(read("stage39_4_experimental_graph")["trusted"])
    quarantine = {(row["onceki"], row["sonraki"]) for row in read_csv("stage39_4_quarantine")}
    reviewed, held = reviewed_edges(base, quarantine)
    merged = base | reviewed.keys()
    if merged & quarantine:
        raise ValueError("The experiment includes quarantined edges.")
    links = defaultdict(list)
    for a, b in sorted(merged):
        links[a].append(b)

    original_chains = {tuple(puzzle["solution"]) for puzzle in read("puzzles_playable")}
    total_edges = Counter(pair for puzzle in previous for pair in edges(puzzle["solution"]))
    deck = list(previous)
    new_chains, levels = {}, {}
    for difficulty in ("hard", "medium", "easy"):
        old = [item for item in previous if item["difficulty"] == difficulty]
        length = LENGTHS[difficulty]
        groups = defaultdict(list)
        for chain in paths(links, length):
            if all(2 <= len(item) <= 12 for item in chain):
                groups[signature(chain, difficulty)].append(chain)
        chosen = select(difficulty, old, groups, reviewed, original_chains, links, total_edges)
        new_chains[difficulty] = chosen
        for chain in chosen:
            puzzle = create_puzzle(list(chain), difficulty)
            puzzle.update(
                id=f"{SCOPE}:{puzzle['id']}", source=SCOPE, review_status="approved",
                editorial_review="ai_second_pass_human_pending", distribution="pending_review",
                extra_clue_matches=plausible_guesses(chain, links, difficulty),
                solution_count=len(groups[signature(chain, difficulty)]),
            )
            if difficulty == "hard":
                for clue in puzzle["clues"]:
                    clue["length"] = None
            deck.append(puzzle)

        prior = [tuple(item["solution"]) for item in old]
        all_chains = prior + chosen
        levels[difficulty] = {
            "baseline": len(old), "added": len(chosen), "total": len(all_chains),
            "complete_paths": sum(map(len, groups.values())),
            "baseline_similar_pairs": usage(prior)["one_word_difference"],
            "alternatives": alternatives_stats(all_chains, groups, difficulty),
            "new_alternatives": alternatives_stats(chosen, groups, difficulty),
            **usage(all_chains),
        }

    assert len({puzzle["id"] for puzzle in deck}) == len(deck)
    assert len({tuple(puzzle["solution"]) for puzzle in deck}) == len(deck)
    assert all(set(edges(puzzle["solution"])) <= merged for puzzle in deck)
    nodes = {item for pair in merged for item in pair}
    stats = {
        "baseline_graph_edges": len(base), "new_edges": len(reviewed), "held_edges": len(held),
        "graph_edges": len(merged), "graph_nodes": len(nodes),
        "new_by_category": Counter(row["kategori"] for row in reviewed.values()),
        "totals": usage([tuple(puzzle["solution"]) for puzzle in deck]),
        "levels": levels,
    }
    write_json("experimental_graph", {"version": 1, "trusted": links, "candidates": {}, "scope": SCOPE})
    write_json("experimental_puzzles", deck)
    write_json("metrics", stats)
    write_json("new_shortlist", {level: new_chains[level][:20] for level in LABELS})
    print(json.dumps(stats, ensure_ascii=False))


if __name__ == "__main__":
    main()
