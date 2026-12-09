"""Build the local Stage 39.3 pool from reviewed editorial chains and the Stage 39.2 experiment."""

import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

from generate_puzzles import create_puzzle
from validate_release_data import word

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/processed"
PREFIX = "stage39_3_"
LENGTHS = {"easy": 4, "medium": 5, "hard": 6}
LABELS = {"easy": "Kolay", "medium": "Orta", "hard": "Zor"}
TARGETS = {"easy": 150, "medium": 120, "hard": 120}
EARLY_BRANCHES = {
    "easy": (("demli", "çay", "bardağı", "kırıldı"), ("demli", "çay", "bahçesi", "kapandı")),
    "medium": (("demli", "çay", "bardağı", "boş", "oda"), ("demli", "çay", "bahçesi", "boş", "oda")),
    "hard": (
        ("kurşun", "kalem", "ucu", "açık", "alan", "dersi"),
        ("kurşun", "kalem", "ucu", "açık", "ara", "durak"),
    ),
}
CAUTION = {("kolu", "uzun"), ("resmi", "dil")}


def read(name):
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


def write(name, value):
    (DATA / f"{PREFIX}{name}.json").write_text(
        json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8",
    )


def edges(chain):
    return tuple(zip(chain, chain[1:]))


def editorial_chains():
    themes = {}
    theme = None
    source = DATA / f"{PREFIX}editorial_chains.txt"
    for line in source.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        if line[0].isupper():
            theme = line
            continue
        chain = tuple(line.split())
        if not theme or len(chain) < 2 or not all(word(item) for item in chain):
            raise ValueError(f"Invalid editorial entry: {line}")
        if any(first == second for first, second in edges(chain)):
            raise ValueError(f"Repeated consecutive word: {line}")
        themes.setdefault(chain, theme)
    return themes


def graph_edges(graph):
    return {(first, second) for first, targets in graph.items() for second in targets}


def degrees(graph):
    incoming = Counter(second for targets in graph.values() for second in targets)
    outgoing = Counter({first: len(targets) for first, targets in graph.items()})
    return incoming, outgoing


def paths(graph, length):
    def visit(chain):
        if len(chain) == length:
            yield chain
            return
        for following in graph.get(chain[-1], ()):
            if following not in chain:
                yield from visit((*chain, following))
    for start in graph:
        yield from visit((start,))


def signature(chain, difficulty):
    return chain[0], tuple((item[0], None if difficulty == "hard" else len(item)) for item in chain[1:])


def contiguous(chain, length):
    for index in range(len(chain) - length + 1):
        part = chain[index:index + length]
        if len(set(part)) == length:
            yield part


def diversify(options, limit, initial=(), authored=(), pressure=None):
    selected = list(initial)
    start_use, word_use, edge_use, triple_use = Counter(), Counter(), Counter(), Counter()

    def track(chain):
        start_use.update(chain[:1])
        word_use.update(chain)
        edge_use.update(edges(chain))
        triple_use.update(contiguous(chain, 3))

    for chain in selected:
        track(chain)
    remaining = set(options) - set(selected)
    while len(selected) < limit and remaining:
        def allowed(chain):
            return (
                start_use[chain[0]] < 5
                and all(word_use[item] < 25 for item in chain)
                and all(edge_use[pair] < 8 for pair in edges(chain))
                and all(triple_use[part] < 4 for part in contiguous(chain, 3))
            )

        remaining = {chain for chain in remaining if allowed(chain)}
        if not remaining:
            break
        chosen = min(remaining, key=lambda chain: (
            sum(edge_use[pair] for pair in edges(chain)) * 5
            + sum(triple_use[part] for part in contiguous(chain, 3)) * 8
            + sum(word_use[item] for item in chain) + start_use[chain[0]] * 4,
            chain not in authored,
            pressure.get(chain, 0) if pressure is not None else 0,
            chain,
        ))
        selected.append(chosen)
        track(chosen)
        remaining.remove(chosen)
    return selected


def snapshot_candidates(authored, base):
    categories = defaultdict(set)
    for chain, category in authored.items():
        for pair in edges(chain):
            categories[pair].add(category)
    nearby = graph_edges(read("answer_graph")["candidates"])
    score_pairs = {(x["first"], x["second"]) for x in read("expanded_relation_scores")}
    dictionary_pairs = {tuple(pair) for pair in read("pair_candidates")}
    near_external = nearby | score_pairs | dictionary_pairs
    incoming, outgoing = degrees(base)
    new = categories.keys() - graph_edges(base)
    fields = ["ilk", "ikinci", "kategori", "kaynak", "yerel_eslesme", "zincir_rolu", "insan_onayi", "dagitim"]
    with (DATA / f"{PREFIX}editorial_proposals.csv").open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, delimiter=";", fieldnames=fields)
        writer.writeheader()
        for first, second in sorted(new):
            pair = (first, second)
            links = []
            if incoming[first] and not outgoing[first]:
                links.append("çıkmazı açar")
            if outgoing[second] and not incoming[second]:
                links.append("başlangıca giriş sağlar")
            if pair in near_external:
                overlap = "yerel kaynak dosyası"
            else:
                overlap = "incelenen yerel listelerde bulunmadı"
            writer.writerow({
                "ilk": first, "ikinci": second, "kategori": ", ".join(sorted(categories[pair])),
                "kaynak": "bağımsız editoryal zincir taslağı",
                "yerel_eslesme": overlap, "zincir_rolu": ", ".join(links) or "tematik zincir",
                "insan_onayi": "bekliyor", "dagitim": "pending_review",
            })
    return new


def review_file(review, groups, authored):
    path = DATA / f"{PREFIX}playtest_review.md"
    lines = [
        "# OBCDLE — Bulmaca oyun testi",
        "",
        "Her seviyede 20 editoryal zincir. Bu belge yalnız bu çalışma için yazılan örnek zincirleri içerir. "
        "Deneysel havuzdaki korpus kökenli zincirler ve kaynak puanları yerelde tutulur. "
        "Yaygın ifadelerin yerel kaynaklarla çakışması mümkündür. İnsan incelemesi ve yayın izni bekliyor.",
        "",
        "Her satırda bütün komşu çiftleri yön, ek, yazım ve doğal kullanım açısından incele. "
        "İpucunun cevabı makul biçimde daraltıp daraltmadığına ve zorluk etiketine bak.",
        "",
    ]
    for difficulty, chains in review.items():
        lines += [f"## {LABELS[difficulty]}", ""]
        for index, chain in enumerate(chains, 1):
            options = groups[difficulty][signature(chain, difficulty)]
            shared = [" → ".join(option) for option in options if option != chain and option in authored[difficulty]]
            alt = " / ".join(shared) if shared else (
                "Aynı ipuçlarına uyan ek yol yerel havuzda." if len(options) > 1 else "Tek yol."
            )
            lines.extend([
                f"{index}. **{' → '.join(chain)}**",
                f"   - Zorluk {LABELS[difficulty]}. Alternatif {alt}",
                "   - İnceleme durumu insan incelemesi bekliyor.",
            ])
        lines.append("")
    path.write_text("\n".join(lines), encoding="utf-8")



def continuity_file(base, merged):
    previous_in, previous_out = degrees(base)
    current_in, current_out = degrees(merged)
    near_medium = Counter(chain[-1] for chain in paths(base, 4))
    near_hard = Counter(chain[-1] for chain in paths(base, 5))
    frequency_file = DATA.parent / "raw/tr_50k.txt"
    ranks = {}
    if frequency_file.is_file():
        for index, line in enumerate(frequency_file.read_text(encoding="utf-8").splitlines(), 1):
            parts = line.split()
            if parts:
                ranks.setdefault(parts[0], index)
    candidates = previous_in.keys() | previous_out.keys()
    with (DATA / f"{PREFIX}continuity.csv").open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.writer(file, delimiter=";")
        writer.writerow(["kelime", "yerel_siklik_sirasi", "once_giris", "once_cikis", "sonra_giris",
                         "sonra_cikis", "kesilen_orta_on_ek", "kesilen_zor_on_ek", "yeni_cikislar"])
        order = sorted(candidates, key=lambda item: (
            -(near_medium[item] + near_hard[item]) if not previous_out[item] else 0,
            ranks.get(item, float("inf")), item,
        ))
        for item in order:
            if previous_in[item] and previous_out[item] > 1:
                continue
            stopped = not previous_out[item]
            writer.writerow([
                item, ranks.get(item, ""), previous_in[item], previous_out[item],
                current_in[item], current_out[item], near_medium[item] if stopped else 0,
                near_hard[item] if stopped else 0, ", ".join(sorted(set(merged.get(item, ())) - set(base.get(item, ())))),
            ])


def plausible_guesses(chain, graph, difficulty):
    """Count immediate clue matches at each step, including branches that later die out."""
    return sum(
        candidate not in chain[:row]
        and candidate[0] == expected[0]
        and (difficulty == "hard" or len(candidate) == len(expected))
        for row, expected in enumerate(chain[1:], 1)
        for candidate in graph.get(chain[row - 1], ())
    ) - len(chain) + 1

def main():
    authored = editorial_chains()
    base = read("stage39_2_experimental_graph")["trusted"]
    new = snapshot_candidates(authored, base)
    merged = defaultdict(list)
    for first, second in sorted(graph_edges(base) | new):
        merged[first].append(second)
    production = read("puzzles_playable")
    previous = read("stage39_2_experimental_puzzles")
    production_paths = {tuple(item["solution"]) for item in production}
    groups = {}
    reviews = {}
    author_windows = {}
    pool = []
    stats = {}
    for difficulty, length in LENGTHS.items():
        groups[difficulty] = defaultdict(list)
        for chain in paths(merged, length):
            groups[difficulty][signature(chain, difficulty)].append(chain)
        author_windows[difficulty] = {part for item in authored for part in contiguous(item, length)}
        possible = [
            chain for options in groups[difficulty].values() for chain in options
            if chain not in production_paths and not CAUTION.intersection(edges(chain))
            and (difficulty != "easy" or max(map(len, chain)) <= 9)
        ]
        allowed = set(possible)
        early, alternative = EARLY_BRANCHES[difficulty]
        if alternative not in groups[difficulty][signature(early, difficulty)]:
            raise ValueError(f"Missing complete early alternative for {difficulty}.")
        editorial = {
            chain for chain in author_windows[difficulty] & allowed
            if not any(item.endswith(("mış", "miş", "muş", "müş")) for item in chain[:-1])
        }
        shortlist = diversify(editorial, 20, initial=(early,))
        if len(shortlist) != 20:
            raise ValueError(f"Only {len(shortlist)} playtest review examples for {difficulty}.")
        reviews[difficulty] = shortlist
        preserved = [tuple(item["solution"]) for item in previous if item["difficulty"] == difficulty
                     and tuple(item["solution"]) in allowed]
        options = []
        seen = set()
        for chain in [*shortlist, *preserved, *sorted(possible)]:
            clue = signature(chain, difficulty)
            if clue not in seen:
                options.append(chain)
                seen.add(clue)
        initial = [chain for chain in options if chain in set(shortlist) | set(preserved)]
        pressure = {chain: plausible_guesses(chain, merged, difficulty) for chain in options}
        preference = {
            chain: min(pressure[chain], 3) if difficulty == "easy" else abs(pressure[chain] - (1 if difficulty == "medium" else 2))
            for chain in options
        }
        selected = diversify(options, TARGETS[difficulty], initial, author_windows[difficulty], preference)
        for chain in selected:
            record = create_puzzle(list(chain), difficulty)
            record["id"] = f"stage39_3_playtest:{record['id']}"
            record["source"] = "stage39_3_playtest"
            # The client only serves approved records. This approval is scoped to local play.
            record["review_status"] = "approved"
            record["editorial_review"] = "human_pending"
            record["distribution"] = "pending_review"
            record["extra_clue_matches"] = pressure[chain]
            record["solution_count"] = len(groups[difficulty][signature(chain, difficulty)])
            if difficulty == "hard":
                for clue in record["clues"]:
                    clue["length"] = None
            pool.append(record)
        retained = len(set(selected) & set(preserved))
        stats[difficulty] = {
            "selected": len(selected), "retained": retained, "new": len(selected) - retained,
            "starts": len({chain[0] for chain in selected}),
            "edges": len({pair for chain in selected for pair in edges(chain)}),
            "top_edges": Counter(pair for chain in selected for pair in edges(chain)).most_common(4),
            "multi": sum(len(groups[difficulty][signature(chain, difficulty)]) > 1 for chain in selected),
            "complete_paths": sum(map(len, groups[difficulty].values())),
            "early": sum(
                any(option[:-1] != chain[:-1] for option in groups[difficulty][signature(chain, difficulty)])
                for chain in selected
            ),
        }

    old_in, old_out = degrees(base)
    inc, out = degrees(merged)
    new_sinks = inc.keys() - out.keys()
    metrics = {
        "new_editorial_edges": len(new),
        "edges": sum(out.values()),
        "nodes": len(inc.keys() | out.keys()),
        "bridges": len(inc.keys() & out.keys()),
        "sinks": len(new_sinks),
        "opened_sinks": len((old_in.keys() - old_out.keys()) & out.keys()),
        "connected_starts": len((old_out.keys() - old_in.keys()) & inc.keys()),
        "levels": stats,
    }
    write("experimental_graph", {"version": 1, "trusted": merged, "candidates": {},
                                 "scope": "stage39_3_playtest"})
    # Existing scheduled puzzles must never fall back to different chains in the playtest.
    write("experimental_puzzles", [*pool, *production])
    write("metrics", metrics)
    continuity_file(base, merged)
    review_file(reviews, groups, author_windows)
    print(json.dumps(metrics, ensure_ascii=False))


if __name__ == "__main__":
    main()
