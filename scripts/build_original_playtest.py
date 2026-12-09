"""Build OBCDLE Original from its editorial text alone."""

import csv
import hashlib
import json
from collections import defaultdict

from build_chain_playtest import DATA, LABELS, LENGTHS, contiguous, edges, paths, signature
from generate_puzzles import create_puzzle
from validate_release_data import word

PREFIX = "obcdle_original_"
BATCH = "original-2026-12-09-01"
CREATED = "2026-12-09"
REVISION_BATCH = "original-2026-12-09-02"
CAPACITY_BATCH = "original-2026-12-09-03"


def save(name, value):
    (DATA / f"{PREFIX}{name}.json").write_text(
        json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8",
    )


def read_editorial(name):
    authored = defaultdict(set)
    topic = None
    source = DATA / f"{PREFIX}{name}.txt"
    for line in source.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line.startswith("# "):
            topic = line[2:]
        elif line:
            chain = tuple(line.split())
            if (not topic or len(chain) < 2 or len(chain) != len(set(chain))
                    or not all(word(item) and 2 <= len(item) <= 12 for item in chain)):
                raise ValueError(f"Invalid original draft: {line}")
            authored[chain].add(topic)
    return authored


def near(first, second):
    shared_three = set(contiguous(first, 3)).intersection(contiguous(second, 3))
    if shared_three and (first[0] == second[0] or len(first) == 4):
        return True
    return bool(set(contiguous(first, 4)).intersection(contiguous(second, 4)))


def one_word(first, second):
    return sum(a != b for a, b in zip(first, second, strict=True)) == 1


def select_daily(options, authored):
    triples = {chain: set(contiguous(chain, 3)) for chain in options}
    conflicts = {
        chain: {other for other in options if other != chain and (
            chain[0] == other[0] or triples[chain] & triples[other] or one_word(chain, other)
        )}
        for chain in options
    }
    remaining = set(options)
    selected = []
    while remaining and len(selected) < 30:
        chain = min(remaining, key=lambda item: (
            len(conflicts[item] & remaining), item not in authored, item,
        ))
        selected.append(chain)
        remaining.difference_update(conflicts[chain] | {chain})
    ordered = []
    edge_sets = {chain: set(edges(chain)) for chain in selected}
    while selected:
        chain = min(selected, key=lambda item: (
            sum(len(edge_sets[item] & edge_sets[previous]) * (4 - index)
                for index, previous in enumerate(reversed(ordered[-4:]))),
            item not in authored, item,
        ))
        selected.remove(chain)
        ordered.append(chain)
    return ordered


def summarize(puzzles, authored, metrics, quarantine):
    lines = [
        "# OBCDLE Original · Yerel insan incelemesi", "",
        "Köken kaydı bağımsız editoryal taslak. Yapay zekâ incelemesinden geçti. "
        "İnsan incelemesi ve dağıtım onayı bekleniyor.",
        "", "## Seçki özeti", "",
        "| Zorluk | Bulmaca | Başlangıç | Bağlantı | Benzer aile çifti | Tek kelime farkı olan çift |",
        "| --- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for level, label in LABELS.items():
        data = metrics["levels"][level]
        lines.append(f"| {label} | {data['curated']} | {data['starts']} | {data['unique_edges']} | "
                     f"{data['similar_families']} | {data['single_word_pairs']} |")
    lines.extend([
        "", "Aile kuralı, aynı başlangıçla paylaşılan üçlüleri ve zincir içinde ortak dörtlüleri "
        "kapsar. Dört kelimelik zincirlerde başlangıçtan bağımsız ortak üçlüler de aile sayılır.",
        "Klasik ve Sınırsız seçiminde benzerlik geçmişe göre değerlendirilir.",
        "Günlük seçkide başlangıç kelimeleri ve üç kelimelik zincir parçaları benzersizdir.",
        "", "## Kullanıcının verdiği örnekler", "",
        "- Düz çizgi, çizgi roman ve roman kahramanı bağımsız kullanımlardır.",
        "- İnce porselen ve porselen fincan doğal nitelemelerdir. Fincan tabağı yerleşik nesne adıdır.",
        "- Kara kış, kış uykusu ve uykusu kaçmak verilen yön ve eklerle kullanılır.",
        "- Rakip takım, takım elbise ve elbise giymek bağımsız kullanımlardır.",
        "- Zifiri karanlık, karanlık oda ve oda müziği yerleşik ifadelerdir.",
        "- Gönül gözü, gözü kapalı, kapalı gişe, gişe rekoru ve rekoru kırmak yerleşik ifadelerdir.",
        "", "## Günlük adayları", "",
    ])
    for puzzle in sorted((p for p in puzzles if "daily_order" in p), key=lambda p: p["daily_order"]):
        lines.append(f"{puzzle['daily_order']}. {' → '.join(puzzle['solution'])}")
    lines.extend(["", "## Karantina", ""])
    for index, ((first, second), reason) in enumerate(sorted(quarantine.items()), 1):
        lines.append(f"{index}. {first} → {second} · {reason} · İnsan incelemesi bekliyor")
    lines.extend(["", "## Bağlantılar", ""])
    for index, entry in enumerate(authored, 1):
        lines.append(f"{index}. {entry['onceki']} → {entry['sonraki']} · {entry['id']}")
    for level, label in LABELS.items():
        lines.extend(("", f"## {label}", ""))
        for index, puzzle in enumerate((p for p in puzzles if p["difficulty"] == level), 1):
            day = f" · Günlük aday {puzzle['daily_order']}" if "daily_order" in puzzle else ""
            lines.append(f"{index}. {' → '.join(puzzle['solution'])}{day}")
    (DATA / f"{PREFIX}review.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps(metrics, ensure_ascii=False))


def main():
    authored = defaultdict(set)
    batches = {}
    for name, batch in (("editorial", BATCH), ("revision", REVISION_BATCH), ("capacity", CAPACITY_BATCH)):
        for chain, categories in read_editorial(name).items():
            authored[chain].update(categories)
            for relation in edges(chain):
                batches.setdefault(relation, batch)
    with (DATA / f"{PREFIX}quarantine.csv").open(encoding="utf-8-sig", newline="") as file:
        quarantine = {
            (row["onceki"], row["sonraki"]): row["neden"]
            for row in csv.DictReader(file, delimiter=";")
        }
    provenance = defaultdict(set)
    for chain, categories in authored.items():
        for relation in edges(chain):
            provenance[relation].update(categories)
    if not quarantine or not quarantine.keys() <= provenance.keys():
        raise ValueError(f"Unknown quarantine keys: {quarantine.keys() - provenance.keys()}")
    graph = defaultdict(list)
    records, quarantined_records = [], []
    for first, second in sorted(provenance):
        key = hashlib.sha256(f"{first}\0{second}".encode("utf-8")).hexdigest()
        record = {
            "id": f"original-{key}", "onceki": first, "sonraki": second,
            "olusturulma_tarihi": CREATED,
            "yontem": "Bu parti için bağımsız yapay zekâ editoryal taslağı",
            "parti": batches[first, second], "kategori": ", ".join(sorted(provenance[first, second])),
            "yapay_zeka": "dil ön incelemesi tamamlandı", "insan": "bekliyor",
            "dagitim": "pending_review",
        }
        if (first, second) in quarantine:
            record.update(yapay_zeka="karantina", neden=quarantine[first, second])
            quarantined_records.append(record)
        else:
            graph[first].append(second)
            records.append(record)
    with (DATA / f"{PREFIX}quarantine_provenance.csv").open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, delimiter=";", fieldnames=list(quarantined_records[0]))
        writer.writeheader()
        writer.writerows(quarantined_records)
    with (DATA / f"{PREFIX}provenance.csv").open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, delimiter=";", fieldnames=list(records[0]))
        writer.writeheader()
        writer.writerows(records)

    puzzles, levels = [], {}
    for difficulty, length in LENGTHS.items():
        by_hint = defaultdict(list)
        for chain in paths(graph, length):
            if difficulty == "easy" and max(map(len, chain)) > 9:
                continue
            by_hint[signature(chain, difficulty)].append(chain)
        chosen = sorted({chain for group in by_hint.values() for chain in group})
        daily = select_daily(chosen, authored) if difficulty == "medium" else []
        daily_order = {chain: number for number, chain in enumerate(daily, 1)}
        for chain in chosen:
            puzzle = create_puzzle(list(chain), difficulty)
            puzzle.update(
                id=f"original:{puzzle['id']}", source="obcdle_original", review_status="original_local",
                editorial_review="ai_only", distribution="pending_review",
                solution_count=len(by_hint[signature(chain, difficulty)]),
            )
            if chain in daily_order:
                puzzle["daily_order"] = daily_order[chain]
            if difficulty == "hard":
                for clue in puzzle["clues"]:
                    clue["length"] = None
            puzzles.append(puzzle)
        pairs = [(a, b) for index, a in enumerate(chosen) for b in chosen[index + 1:]]
        levels[difficulty] = {
            "unique_edges": len({pair for chain in chosen for pair in edges(chain)}),
            "similar_families": sum(near(a, b) for a, b in pairs),
            "single_word_pairs": sum(one_word(a, b) for a, b in pairs),
            "complete_paths": sum(map(len, by_hint.values())), "clue_groups": len(by_hint),
            "curated": len(chosen), "starts": len({chain[0] for chain in chosen}),
            "alternate_puzzles": sum(len(by_hint[signature(chain, difficulty)]) > 1 for chain in chosen),
        }
    assert len({puzzle["id"] for puzzle in puzzles}) == len(puzzles)
    metrics = {
        "edges": len(records), "nodes": len({term for row in records for term in (row["onceki"], row["sonraki"])}),
        "new_edges": sum(row["parti"] == CAPACITY_BATCH for row in records),
        "quarantined_edges": len(quarantine),
        "editorial_drafts": len(authored), "levels": levels,
        "daily": sum("daily_order" in puzzle for puzzle in puzzles),
        "distribution_approved_edges": 0,
    }
    save("answer_graph", {"version": 1, "trusted": graph, "candidates": {}, "scope": "obcdle_original"})
    save("puzzles", puzzles)
    save("metrics", metrics)
    summarize(puzzles, records, metrics, quarantine)


if __name__ == "__main__":
    main()
