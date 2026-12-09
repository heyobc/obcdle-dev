"""Regenerate the local playtest from a complete Stage 39.4 linguistic review."""

import csv
import hashlib
import json
from collections import Counter, defaultdict

from build_chain_playtest import DATA, LABELS, LENGTHS, ROOT, contiguous, diversify, edges
from build_chain_playtest import editorial_chains, graph_edges, paths, plausible_guesses, read, signature
from generate_puzzles import create_puzzle

BASELINE = "stage39_3_experimental_graph"
SCOPE = "stage39_4_playtest"


def write(name, value):
    (DATA / f"stage39_4_{name}.json").write_text(
        json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8",
    )


def reviewed_edges(expected):
    source = DATA / f"{BASELINE}.json"
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    accepted, held = set(), {}
    with (DATA / "stage39_4_linguistic_review.csv").open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file, delimiter=";"):
            pair = row["onceki"], row["sonraki"]
            if pair in accepted or pair in held or row["graph_sha256"] != digest:
                raise ValueError(f"Duplicate or out-of-date linguistic decision: {pair!r}")
            if row["karar"] == "deneysel_kabul":
                accepted.add(pair)
            elif row["karar"] == "karantina" and row["kategori"] and row["gerekce"]:
                held[pair] = {"category": row["kategori"], "reason": row["gerekce"]}
            else:
                raise ValueError(f"Invalid linguistic decision: {pair!r}")
    if accepted | held.keys() != expected:
        raise ValueError("Every baseline edge must have exactly one linguistic decision.")
    return accepted, held


def intersects(chain, held):
    return any(pair in held for pair in edges(chain))


def write_review(deck, groups, authored):
    lines = [
        "# OBCDLE — Sıkı dil incelemesi oyun testi",
        "",
        "Bu seçki Stage 39.4 deney havuzunda kalan editoryal taslakları gösterir. "
        "Araştırma kaynaklarına dayanan zincirlerin tamamı yerel oyun havuzunda kalır. "
        "Örnekler yapay zekâ incelemesinden geçti. İnsan incelemesi ve yayın onayı bekleniyor.",
        "",
        "Her çiftin tam biçimini ve yönünü kontrol et. İki kelime kendi başına doğal ve yaygın bir ifade "
        "oluşturmalı. Eksik üçüncü sözcüğe veya belirli bir cümle bağlamına dayanan çifti işaretle.",
        "",
    ]
    for difficulty, level in deck.items():
        lines.extend((f"## {LABELS[difficulty]}", ""))
        shortlist = [chain for chain in level if chain in authored[difficulty]][:20]
        if not shortlist:
            lines += ["Bu düzeyde yerel seçkide kalan, baştan sona editoryal yazılmış zincir bulunmadı.", ""]
        for index, chain in enumerate(shortlist, 1):
            alternatives = [alt for alt in groups[difficulty][signature(chain, difficulty)] if alt != chain]
            public = [" → ".join(alt) for alt in alternatives if alt in authored[difficulty]]
            alt_text = " / ".join(public) or ("Yerel havuzda var." if alternatives else "Tek yol.")
            lines += [
                f"{index}. **{' → '.join(chain)}**",
                f"   - Alternatif {alt_text}",
                "   - İnceleme durumu insan incelemesi bekliyor.",
            ]
        lines.append("")
    (ROOT / "docs/PUZZLE_PLAYTEST_REVIEW.md").write_text("\n".join(lines), encoding="utf-8")


def main():
    baseline = read(BASELINE)["trusted"]
    accepted, held = reviewed_edges(graph_edges(baseline))
    cleaned = defaultdict(list)
    for previous, following in sorted(accepted):
        cleaned[previous].append(following)

    old_deck = [puzzle for puzzle in read("stage39_3_experimental_puzzles")
                if puzzle["source"] == "stage39_3_playtest"]
    affected = []
    for puzzle in old_deck:
        removed = [{"pair": pair, **held[pair]} for pair in edges(puzzle["solution"]) if pair in held]
        if removed:
            affected.append({"id": puzzle["id"], "difficulty": puzzle["difficulty"],
                             "solution": puzzle["solution"], "removed_edges": removed})

    # Production-only paths remain in the separately loaded Daily pool.
    original_paths = {tuple(p["solution"]) for p in read("puzzles_playable")}
    authored_chains = editorial_chains()
    old_paths = {p["difficulty"]: set() for p in old_deck}
    for puzzle in old_deck:
        old_paths[puzzle["difficulty"]].add(tuple(puzzle["solution"]))
    all_groups, all_authored, deck, compiled, metrics = {}, {}, {}, [], {}
    for difficulty, length in LENGTHS.items():
        groups = defaultdict(list)
        for chain in paths(cleaned, length):
            groups[signature(chain, difficulty)].append(chain)
        all_groups[difficulty] = groups
        authored = {window for chain in authored_chains for window in contiguous(chain, length)
                    if not intersects(window, held)}
        all_authored[difficulty] = authored

        preferred = []
        for group in groups.values():
            available = [chain for chain in group if chain not in original_paths
                         and (difficulty != "easy" or max(map(len, chain)) <= 9)]
            if available:
                preferred.append(min(available, key=lambda chain: (
                    chain not in old_paths[difficulty],
                    chain not in authored,
                    chain,
                )))
        pressure = {chain: plausible_guesses(chain, cleaned, difficulty) for chain in preferred}
        tendency = {chain: abs(value - {"easy": 0, "medium": 1, "hard": 2}[difficulty])
                    for chain, value in pressure.items()}
        # Aim for variety, and stop as soon as the existing repetition rules exhaust the choices.
        selected = diversify(preferred, len(preferred), authored=authored, pressure=tendency)
        deck[difficulty] = selected
        for chain in selected:
            puzzle = create_puzzle(list(chain), difficulty)
            puzzle.update(
                id=f"{SCOPE}:{puzzle['id']}", source=SCOPE, review_status="approved",
                editorial_review="ai_pass_human_pending", distribution="pending_review",
                extra_clue_matches=pressure[chain],
                solution_count=len(groups[signature(chain, difficulty)]),
            )
            if difficulty == "hard":
                for clue in puzzle["clues"]:
                    clue["length"] = None
            compiled.append(puzzle)
        metrics[difficulty] = {
            "baseline": len(old_paths[difficulty]),
            "affected": sum(puzzle["difficulty"] == difficulty for puzzle in affected),
            "selected": len(selected),
            "retained": sum(chain in old_paths[difficulty] for chain in selected),
            "complete_paths": sum(map(len, groups.values())),
            "alternatives": sum(len(groups[signature(chain, difficulty)]) > 1 for chain in selected),
            "early_alternatives": sum(
                any(other[:-1] != chain[:-1] for other in groups[signature(chain, difficulty)])
                for chain in selected
            ),
        }
    report = {
        "baseline_edges": len(accepted) + len(held), "accepted_edges": len(accepted),
        "quarantined_edges": len(held), "by_reason": Counter(item["category"] for item in held.values()),
        "affected_puzzles": len(affected), "levels": metrics,
    }
    write("experimental_graph", {"version": 1, "trusted": cleaned, "candidates": {}, "scope": SCOPE})
    write("experimental_puzzles", compiled)
    write("affected_puzzles", affected)
    write("metrics", report)
    write_review(deck, all_groups, all_authored)
    print(json.dumps(report, ensure_ascii=False))


if __name__ == "__main__":
    main()
