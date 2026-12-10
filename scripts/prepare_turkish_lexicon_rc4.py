"""Reconcile the local AI review with pinned RC3 source evidence."""
from collections import Counter, defaultdict
import csv
import json
from pathlib import PurePosixPath
import shutil
from xml.etree import ElementTree as ET
from zipfile import ZipFile

import prepare_turkish_lexicon_rc3 as rc3
from build_turkish_lexicon import normalize, sha, write_json

OUT = rc3.OUT.with_name("lexicon_production_rc4")
WORKBOOK = rc3.OUT / "local_review/OBCDLE_RC3_AI_On_Inceleme.xlsx"
VERSION = "2026-12-11-rc4"
NS = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
DECISIONS = {"Kabul", "Sadece Tahmin", "Belirsiz", "Ret"}
RESTORE = {"altın", "demir", "gerek", "gümüş", "insan", "litre", "metre", "pazar"}
REJECT_CHECK = {"boyle", "üçyüz", "sözet", "lerle"}
FUNCTION_WORDS = {"arada", "çünkü", "fakat", "lakin", "yirmi"}


def workbook_rows(path):
    """Read the annotated sheets by header and resolve all cell encodings used by Excel."""
    records = defaultdict(list)
    with ZipFile(path) as archive:
        workbook = ET.fromstring(archive.read("xl/workbook.xml"))
        relations = {node.get("Id"): node.get("Target")
                     for node in ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))}
        shared = []
        if "xl/sharedStrings.xml" in archive.namelist():
            root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            shared = ["".join(node.text or "" for node in item.findall(".//s:t", NS)) for item in root]
        sheets = workbook.findall("s:sheets/s:sheet", NS)
        for sheet in sheets:
            relpath = relations[sheet.attrib[REL]]
            part = relpath.lstrip("/") if relpath.startswith("/") else str(PurePosixPath("xl") / relpath)
            root = ET.fromstring(archive.read(part))
            header = None
            for row in root.findall("s:sheetData/s:row", NS):
                values = {}
                for cell in row:
                    col = cell.attrib["r"].rstrip("0123456789")
                    value = cell.findtext("s:v", default="", namespaces=NS)
                    if cell.get("t") == "inlineStr":
                        value = "".join(node.text or "" for node in cell.findall(".//s:t", NS))
                    elif cell.get("t") == "s":
                        value = shared[int(value)]
                    values[col] = value.strip()
                if header is None:
                    header = {value: col for col, value in values.items()}
                    if not {"Kelime", "AI karar önerisi", "AI inceleme gerekçesi"} <= header.keys():
                        break
                    continue
                raw_word = values.get(header["Kelime"], "")
                if not raw_word:
                    continue
                word, _ = normalize(raw_word)
                raw_decision = values.get(header["AI karar önerisi"], "")
                decision = "Ret" if raw_decision == "Ret önerisi" else raw_decision
                if not word or len(word) != 5 or decision not in DECISIONS:
                    raise ValueError(f"Invalid AI review at {sheet.get('name')}:{row.get('r')}")
                records[word].append({"sheet": sheet.get("name"), "row": int(row.get("r")),
                                      "original_word": raw_word, "decision": decision, "original_decision": raw_decision,
                                      "reason": values.get(header["AI inceleme gerekçesi"], "")})
    return records


def consensus(rows):
    values = {row["decision"] for row in rows}
    return next(iter(values)) if len(values) == 1 else "Çelişkili"


def inspect_package(directory):
    checks = {}
    for line in (directory / "SHA256SUMS").read_text(encoding="utf-8").splitlines():
        digest, name = line.split("  ", 1)
        if sha(directory / name) != digest:
            raise ValueError(f"Invalid SHA-256: {directory.name}/{name}")
        checks[name] = digest
    return checks


def source_evidence():
    names = ("ud-boun", "tr-wiktionary")
    lists = {name: rc3.word_list(rc3.OUT / name / "sekizle_guesses.txt") for name in names}
    wiki = rc3.word_list(rc3.OUT / "tr-wiktionary" / "master.txt")
    wiki_roots = rc3.word_list(rc3.OUT / "tr-wiktionary" / "headwords.txt")
    br, bp, observations, exact, genres, brisks = rc3.boun_evidence()
    wr, wp, usage, wrisks, ordinary = rc3.wiki_evidence(wiki, wiki_roots)
    return lists, br, bp, observations, exact, genres, brisks, wr, wp, usage, wrisks, ordinary


def exact_source_rows(words):
    matches = defaultdict(list)
    for split in ("train", "dev", "test"):
        filename = f"boun-{split}.conllu"
        sentence = ""
        with (rc3.RAW / filename).open(encoding="utf-8") as stream:
            for line in stream:
                if line.startswith("# sent_id = "):
                    sentence = line.strip().split(" = ", 1)[1]
                fields = line.rstrip("\r\n").split("\t")
                if len(fields) != 10 or not fields[0].isdigit():
                    continue
                idx, surface, lemma, pos, _, feats, *_ = fields
                word, _ = normalize(lemma)
                if word in words:
                    matches[word].append({"file": filename, "sentence_id": sentence, "token": idx,
                                          "surface": surface, "lemma": lemma, "pos": pos, "features": feats})
    return matches


def answer_candidate(word, decision, previous, sources, common_headword, exact, risks, blocked_usage):
    if decision != "Kabul":
        return False, "ai_not_answer" if decision != "Çelişkili" else "conflicting_ai_rows"
    if not sources:
        return False, "no_eligible_source"
    if risks & {"misspelling", "error", "nonstandard", "Typo=Yes", "brand", "trademark"}:
        return False, "explicit_spelling_or_brand_risk"
    if word in previous:
        return True, "rc3_answer_retained"
    if common_headword:
        return True, "verified_common_headword"
    if exact >= 2 and not blocked_usage:
        reason = "verified_boun_function_word" if word in FUNCTION_WORDS else "verified_repeated_boun_headword"
        return True, reason
    return False, "answer_needs_unmarked_headword_or_repeated_boun_usage"


def build():
    workbook_hash = sha(WORKBOOK)
    records = workbook_rows(WORKBOOK)
    original = json.loads((rc3.OUT / "manifest.json").read_text(encoding="utf-8"))
    top_hashes = inspect_package(rc3.OUT)
    for name, digest in original["source_manifests"].items():
        if inspect_package(rc3.OUT / name)["manifest.json"] != digest:
            raise ValueError(f"Unexpected source package: {name}")
    rc3.verify_inputs()  # Recheck the pinned raw evidence before using it.
    (lists, br, bp, observations, exact, genres, brisks, wr, wp, usage, wrisks, ordinary) = source_evidence()
    original_guesses = rc3.word_list(rc3.OUT / "sekizle_guesses.txt")
    original_answers = rc3.word_list(rc3.OUT / "sekizle_answers.txt")
    guesses, answers = set(original_guesses), set()
    diagnostics = exact_source_rows(REJECT_CHECK | FUNCTION_WORDS)
    joined, counts, differences = [], Counter(), Counter()
    for word in sorted(set(records) | original_answers, key=rc3.sort_key):
        items = records.get(word, [])
        decision = consensus(items) if items else "İncelenmedi"
        counts[decision] += 1
        sources = sorted(name for name, words in lists.items() if word in words)
        roles = sorted(br[word] | wr[word])
        flags = brisks[word] | wrisks[word]
        common = word in ordinary
        explanatory = {
            "boyle": "BOUN'daki Boyle kaydı bir soyadı ve ADV etiketi taşıyor. Standart böyle biçiminden ayrı.",
            "üçyüz": "Bağımsız sayı ifadesi üç yüz ayrı yazılır.",
            "sözet": "Birleşik çekim yerine söz et ayrı yazılır.",
            "lerle": "Bağımsız madde başı yerine ek dizisi görünümünde.",
        }
        removed = False
        if decision == "Ret" and word in REJECT_CHECK:
            # Specific source tokens were checked in context. The Boyle token is
            # a sports surname despite its upstream adverb annotation.
            removed = word in guesses and not common
            if removed:
                guesses.remove(word)
        direct = exact[word]
        if word in FUNCTION_WORDS:
            direct = max(direct, sum(row["surface"] == word and row["lemma"] == word
                                     and rc3.rc2.rc1.eligible_analysis(row["pos"], row["features"])
                                     for row in diagnostics[word]))
        answer, reason = answer_candidate(word, decision, original_answers, sources if word in guesses else [],
                                          common, direct, flags, bool(usage[word]) and word not in FUNCTION_WORDS)
        if answer:
            answers.add(word)
        if removed:
            reason = "specific_spelling_or_independent_word_issue"
        elif decision == "Ret" and word in REJECT_CHECK:
            reason = "not_in_guess_pool" if word not in guesses else "source_evidence_kept_for_guessing"
        elif decision in {"Belirsiz", "Çelişkili"}:
            reason = "held_for_human_review"
        if decision == "Kabul" and not answer:
            differences[reason] += 1
        joined.append({"word": word, "ai_decision": decision, "ai_rows": items, "human_decision": None,
                       "source_packages": sources, "pos": sorted(bp[word] | wp[word]), "forms": roles,
                       "usage": sorted(usage[word]), "risk": sorted(flags), "ordinary_wiki_headword": common,
                       "boun_lemma_count": observations[word], "boun_exact_count": direct,
                       "checked_boun_tokens": diagnostics.get(word, []),
                       "boun_genres": len(genres[word]), "previous_answer": word in original_answers,
                       "previous_guess": word in original_guesses, "guess_candidate": word in guesses,
                       "answer_candidate": answer, "reason": reason,
                       "explicit_review_note": explanatory.get(word), "release_status": "candidate_not_approved"})
    assert answers <= guesses <= original_guesses and all(
        any(word in words for words in lists.values()) for word in answers
    )
    assert sha(WORKBOOK) == workbook_hash
    OUT.mkdir(parents=True, exist_ok=True)
    for name in lists:
        shutil.copytree(rc3.OUT / name, OUT / name, dirs_exist_ok=True)
    shared_files = [name for name in top_hashes if name.endswith("_harfles_metadata.jsonl.gz") or name == "ATTRIBUTION.md"]
    for name in shared_files:
        shutil.copyfile(rc3.OUT / name, OUT / name)
    rc3.shared.prior.write_words(OUT / "sekizle_guesses.txt", guesses)
    rc3.shared.prior.write_words(OUT / "sekizle_answers.txt", answers)
    local = OUT / "local_review"
    local.mkdir(exist_ok=True)
    with (local / "decision_ledger.jsonl").open("w", encoding="utf-8") as records_out:
        for item in joined:
            records_out.write(json.dumps(item, ensure_ascii=False) + "\n")
    with (local / "differences.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        fields = ("word", "ai_decision", "guess_candidate", "answer_candidate", "reason", "source_packages")
        writer = csv.writer(stream)
        writer.writerow(fields)
        for item in joined:
            if ((item["ai_decision"] == "Kabul" and not item["answer_candidate"])
                    or (item["ai_decision"] == "Ret" and item["guess_candidate"]) or item["ai_decision"] == "Çelişkili"):
                writer.writerow([" | ".join(item[key]) if isinstance(item[key], list) else item[key] for key in fields])
    selected = {**original["counts"], "guesses": len(guesses), "answers": len(answers)}
    hashes = {name: sha(OUT / name) for name in shared_files + ["sekizle_guesses.txt", "sekizle_answers.txt"]}
    write_json(OUT / "manifest.json", {"version": VERSION, "status": "candidate_not_approved",
                                     "license": "CC-BY-SA-4.0", "counts": selected, "files": hashes,
                                     "source_manifests": original["source_manifests"],
                                     "selection": "AI recommendations cross-checked against inherited source packages",
                                     "human_review": "pending"})
    hashes["manifest.json"] = sha(OUT / "manifest.json")
    (OUT / "SHA256SUMS").write_text("".join(f"{digest}  {name}\n" for name, digest in sorted(hashes.items())),
                                   encoding="utf-8")
    metrics = {"rc3": original["counts"], "rc4": selected, "workbook_sha256": workbook_hash,
               "ai_unique": len(records), "ai_rows": sum(map(len, records.values())), "ai_decisions": counts,
               "added_answers": len(answers - original_answers), "removed_answers": len(original_answers - answers),
               "retained_answers": len(original_answers & answers), "removed_guesses": sorted(original_guesses - guesses),
               "accepted_but_excluded": differences,
               "uncertain_in_guesses": sum(item["ai_decision"] == "Belirsiz" and item["guess_candidate"] for item in joined),
               "checks": [{k: item[k] for k in ("word", "ai_decision", "source_packages", "boun_exact_count",
                                              "ordinary_wiki_headword", "guess_candidate", "answer_candidate", "reason")}
                          for item in joined if item["word"] in RESTORE | REJECT_CHECK],
               "release_approved": 0}
    write_json(OUT / "local_metrics.json", metrics)
    print(json.dumps(metrics))


if __name__ == "__main__":
    build()
