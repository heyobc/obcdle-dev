"""Derive shared research pools from the completed 42.6B.2 decision ledger."""
from collections import Counter
from contextlib import ExitStack
import gzip
import json
from zipfile import ZipFile
from xml.etree import ElementTree as ET

import expand_turkish_lexicon as prior
from build_turkish_lexicon import CIRCUMFLEX, row_json, sha, write_json

OUT = prior.OUT.with_name("lexicon_42_6b3_1")
BAD_TYPES = {"proper", "name", "propn", "abbrev", "abbreviation"}
BAD_SENSES = {"misspelling", "error", "nonstandard", "brand", "trademark"}


def recovery_reason(record, license_tracks):
    if record["confidence"] != "B":
        return None
    flags, pos, forms = (set(record[key]) for key in ("flags", "pos", "forms"))
    families = set(record["families"])
    if not pos & prior.COMMON_POS or pos & BAD_TYPES and "ordinary_sense" not in flags:
        return None
    if flags & BAD_SENSES and "ordinary_sense" not in flags:
        return None
    if record["reason"] == "restricted_or_homograph_needs_disambiguation" and "ordinary_sense" not in flags:
        return None
    word = record["word"]
    if "lemma" in forms and word in record["lemmas"]:
        if "morph" in license_tracks:
            return "typed_morph_headword"
        if "zemberek" in families and (record["frequencywords_count"] > 0 or record["boun_observations"] > 0
                                       or record["leipzig_count"] >= 3):
            return "zemberek_headword_with_attestation"
    if ("inflected" in forms and any(lemma != word for lemma in record["lemmas"])
            and ("ordinary_sense" in flags or "ud-boun" in license_tracks)):
        if (record["boun_observations"] >= 2
                or record["leipzig_count"] >= 3 and record["frequencywords_count"] > 0):
            return "independently_attested_inflection"
    return None


def workbook_risk_words(path):
    ns = {"x": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    with ZipFile(path) as archive:
        workbook = ET.fromstring(archive.read("xl/workbook.xml"))
        sheets = workbook.findall("x:sheets/x:sheet", ns)
        sheet = next(s for s in sheets if s.attrib["name"] == "Riskli Cevap Adayları")
        rel_id = sheet.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
        relations = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
        part = next(rel.attrib["Target"] for rel in relations if rel.attrib["Id"] == rel_id)
        part = part.lstrip("/") if part.startswith("/") else "xl/" + part
        tree = ET.fromstring(archive.read(part))
        shared = []
        if "xl/sharedStrings.xml" in archive.namelist():
            strings = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            shared = ["".join(t.text or "" for t in item.findall(".//x:t", ns)) for item in strings]
        words = set()
        for row in tree.findall("x:sheetData/x:row", ns)[1:]:
            cell = row.find(f"x:c[@r='A{row.attrib['r']}']", ns)
            if cell is not None:
                word = (shared[int(cell.findtext("x:v", namespaces=ns))] if cell.get("t") == "s"
                        else "".join(t.text or "" for t in cell.findall(".//x:t", ns)))
                if word:
                    words.add(word)
    return words


def build():
    source = prior.OUT / "research"
    old = json.loads((prior.OUT / "metrics.json").read_text(encoding="utf-8"))
    workbook = prior.OUT / "OBCDLE_Turkish_Lexicon_Review.xlsx"
    workbook_hash = sha(workbook)
    risk_words = workbook_risk_words(workbook)
    old_answers = prior.read_set(source / "sekizle_answers.txt")
    assert len(risk_words) == 475 and risk_words <= old_answers
    licensed = {name: prior.read_set(prior.OUT / "license_candidates" / name / "word_candidates.txt")
                for name in ("morph", "ud-boun")}
    OUT.mkdir(parents=True, exist_ok=True)
    lengths, roles, confidence, recoveries, risk_evidence = (Counter() for _ in range(5))
    prior_review_five = rescued_review_five = 0
    guesses, answers = set(), set()
    with ExitStack() as stack:
        def output(name):
            return stack.enter_context(gzip.open(OUT / (name + ".jsonl.gz"), "wt", encoding="utf-8"))

        master = output("master")
        findings = output("review_findings")
        answer_review = output("answer_homograph_review")
        harfles = {n: output(f"harfles_{n:02}") for n in range(2, 16)}
        ledger = stack.enter_context(gzip.open(source / "decisions.jsonl.gz", "rt", encoding="utf-8"))
        for line in ledger:
            record = json.loads(line)
            word, size = record["word"], record["length"]
            tracks = [k for k, words in licensed.items() if word in words]
            reason = recovery_reason(record, tracks)
            if size == 5 and record["previous_status"] != "corroborated":
                prior_review_five += 1
                rescued_review_five += bool(reason)
            record["source_only_license_candidates"] = tracks
            record["release_status"] = "research_only"
            if word in risk_words:
                flags = set(record["flags"])
                evidence = ("documented_ordinary_turkish_sense" if "ordinary_sense" in flags
                            else "turkish_dictionary_and_usage_evidence")
                risk_evidence[evidence] += 1
                row_json(answer_review, {"word": word, "reason": evidence,
                                         "human_review": "pending", "sources": record["sources"],
                                         "release_status": record["release_status"]})
            if reason:
                recoveries[reason] += 1
                record["previous_confidence"] = record["confidence"]
                record["confidence"], record["reason"] = "A", reason
            confidence[record["confidence"]] += 1
            if record["confidence"] != "A":
                if record["confidence"] != "C" or size == 5:
                    row_json(findings, record)
                continue
            forms = set(record["forms"])
            record["dictionary_categories"] = [kind for condition, kind in (
                ("lemma" in forms, "headword"), ("inflected" in forms, "inflected"),
                (not forms & {"lemma", "inflected"}, "other_attested_form")) if condition]
            row_json(master, record)
            if size in harfles:
                lengths[size] += 1
                roles.update(record["dictionary_categories"])
                row_json(harfles[size], record)
            if size == 5 and not CIRCUMFLEX.intersection(word):
                guesses.add(word)
                if word in old_answers:
                    answers.add(word)
    assert prior_review_five == 108_051 and answers == old_answers and answers <= guesses
    assert sha(workbook) == workbook_hash
    for key, words in (("sekizle_guesses", guesses), ("sekizle_answers", answers)):
        prior.write_words(OUT / f"{key}.txt", words)
    metrics = {"previous": {key: old[key] for key in ("master", "harfles", "guesses", "answers")},
               "master": confidence["A"], "harfles": sum(lengths.values()), "guesses": len(guesses),
               "answers": len(answers), "lengths": dict(sorted(lengths.items())), "harfles_categories": roles,
               "confidence": confidence, "recoveries": recoveries, "review_five": prior_review_five,
               "rescued_review_five": rescued_review_five, "homograph_review": risk_evidence,
               "source_only_capacity": {k: len(v) for k, v in licensed.items()}, "release_approved": 0}
    write_json(OUT / "metrics.json", metrics)
    print(json.dumps(metrics))


if __name__ == "__main__":
    build()
