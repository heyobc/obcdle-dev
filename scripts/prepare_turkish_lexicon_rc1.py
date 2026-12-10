"""Build the local BOUN-only RC1 and separate research review tables."""
from collections import Counter, defaultdict
import csv
import gzip
import json
import re
import shutil
from xml.etree import ElementTree as ET
from zipfile import ZipFile

import build_shared_turkish_lexicon as shared
from build_turkish_lexicon import CATALOG, RAW, CIRCUMFLEX, normalize, sha, write_json

OUT = shared.OUT.with_name("lexicon_production_rc1")
VERSION = "2026-12-11-rc1"
POS = {"NOUN", "ADJ", "VERB", "ADV", "PRON", "NUM", "ADP", "AUX", "CCONJ", "DET", "INTJ", "PART", "SCONJ"}
ANSWER_POS = {"NOUN", "ADJ", "VERB", "ADV", "PRON"}
NONWORDS = {"null", "_"}
NS = {"x": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def spelling(value):
    word, _ = normalize(value)
    return word if word and len(word) >= 2 and word not in NONWORDS else None


def eligible_analysis(pos, feats):
    return pos in POS and not {"Abbr=Yes", "Foreign=Yes", "Typo=Yes"} & set(feats.split("|"))


def choose_boun(splits):
    raw, headwords, real_forms = set(), set(), set()
    form_count, answer_count = Counter(), Counter()
    genres = defaultdict(set)
    for path in splits:
        genre = None
        with path.open(encoding="utf-8") as stream:
            for line in stream:
                if line.startswith("# sent_id = "):
                    genre = line.strip().split(" = ", 1)[1].split("_", 1)[0]
                fields = line.rstrip("\r\n").split("\t")
                if len(fields) != 10 or not fields[0].isdigit():
                    continue
                _, surface, lemma, pos, _, feats, *_ = fields
                word, root = spelling(surface), spelling(lemma)
                raw.update(value for value in (word, root) if value)
                if not root or not eligible_analysis(pos, feats):
                    continue
                headwords.add(root)
                if not word:
                    continue
                form_count[word] += 1
                if word != root and feats != "_":
                    # Retain annotated inflections only when a real token form is recorded.
                    if any(
                        f.partition("=")[0] in {"Case", "Number", "Person", "Mood", "Aspect", "VerbForm", "Tense"}
                        for f in feats.split("|")
                    ):
                        real_forms.add(word)
                if word == root and genre and pos in ANSWER_POS:
                    answer_count[word] += 1
                    genres[word].add(genre)
    master = headwords | {word for word in real_forms if form_count[word] >= 2}
    guesses = {word for word in master if len(word) == 5 and not CIRCUMFLEX.intersection(word)}
    answers = {word for word in guesses if answer_count[word] >= 5 and len(genres[word]) >= 2}
    return raw, master, guesses, answers


def workbook_decisions(path):
    by_word = defaultdict(set)
    relationship_ns = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
    with ZipFile(path) as book:
        wb = ET.fromstring(book.read("xl/workbook.xml"))
        rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(book.read("xl/_rels/workbook.xml.rels"))}
        strings = []
        if "xl/sharedStrings.xml" in book.namelist():
            strings = ["".join(t.text or "" for t in row.findall(".//x:t", NS))
                       for row in ET.fromstring(book.read("xl/sharedStrings.xml"))]
        for sheet in wb.findall("x:sheets/x:sheet", NS):
            if sheet.get("name") == "Özet":
                continue
            part = rels[sheet.get(relationship_ns + "id")]
            page = ET.fromstring(book.read(part.lstrip("/") if part.startswith("/") else "xl/" + part))
            for row in page.findall("x:sheetData/x:row", NS):
                values = {}
                for cell in row:
                    col = re.sub(r"\d+", "", cell.get("r", ""))
                    if col not in {"A", "O", "P"}:
                        continue
                    value = cell.findtext("x:v", default="", namespaces=NS)
                    values[col] = (strings[int(value)] if cell.get("t") == "s" else
                                   "".join(t.text or "" for t in cell.findall(".//x:t", NS)) or value)
                word, decision, note = (values.get(col, "").strip() for col in ("A", "O", "P"))
                if word and (decision or note) and row.get("r") != "1":
                    by_word[word].add((sheet.get("name"), decision, note))
    return by_word


def review(rc, raw, decisions):
    research_guesses = shared.prior.read_set(shared.OUT / "sekizle_guesses.txt")
    research_answers = shared.prior.read_set(shared.OUT / "sekizle_answers.txt")
    directory = OUT / "local_review"
    directory.mkdir(exist_ok=True)
    stats, risks = Counter(), Counter()
    with gzip.open(shared.OUT / "master.jsonl.gz", "rt", encoding="utf-8") as source:
        by_word = {row["word"]: row for row in map(json.loads, source)}
    pools = {"master": by_word.keys(), "guesses": research_guesses, "answers": research_answers,
             "harfles": {w for w in by_word if 2 <= len(w) <= 15}}
    missing = {}
    for name, words in pools.items():
        absent = words - rc[name]
        missing[name] = {"no_verified_source": len(absent - raw),
                         "verified_source_quality_or_pool_policy": len(absent & raw),
                         "overlap": len(words & rc[name]), "rc1_only": len(rc[name] - words)}
    alphabet = "abcçdefgğhıijklmnoöprsştuüvyz"
    order = {char: i for i, char in enumerate(alphabet)}
    order.update({char: order[plain] for char, plain in zip("âîû", "aiu")})
    def sort_key(word):
        return tuple(order[c] for c in word), word
    columns = ("word", "lemmas", "pos", "sources", "shiberu_per_million", "leipzig_count",
               "risk", "human_decisions", "human_notes", "rc1_source_match")
    for pool in ("answers", "guesses"):
        with (directory / ("research_answers.csv" if pool == "answers" else "research_guess_risks.csv")).open(
            "w", encoding="utf-8-sig", newline=""
        ) as stream:
            writer = csv.writer(stream)
            writer.writerow(columns)
            for word in sorted(pools[pool], key=sort_key):
                row = by_word[word]
                flags, pos = set(row["flags"]), set(row["pos"])
                markers = []
                if flags & {"misspelling", "error", "nonstandard", "alternative-spelling", "obsolete-spelling"}:
                    markers.append("spelling_signal")
                if pos & shared.BAD_TYPES or flags & {"brand", "trademark"}:
                    markers.append("proper_name_or_abbreviation_signal")
                if "inflected" in row["forms"] and "lemma" not in row["forms"] and (
                    not row["lemmas"] or all(lemma == word for lemma in row["lemmas"])
                ):
                    markers.append("inflection_without_distinct_lemma")
                if any(d[1] in {"Ret", "Belirsiz"} for d in decisions.get(word, ())):
                    markers.append("human_review_flag")
                if pool == "guesses":
                    risks.update(markers)
                    stats["guesses_checked"] += 1
                    if not markers:
                        continue
                stats[pool + "_rows"] += 1
                human = sorted(decisions.get(word, ()))
                # Keep manually entered strings as literal text when opened in a spreadsheet.
                literal = lambda s: "'" + s if s.startswith(("=", "+", "-", "@", "\t", "\r")) else s
                writer.writerow([word, " | ".join(row["lemmas"]), " | ".join(row["pos"]), " | ".join(row["sources"]),
                                 row["frequency"], row["leipzig_count"], " | ".join(markers),
                                 literal(" | ".join(f"{sheet}: {decision}" for sheet, decision, _ in human if decision)),
                                 literal(" | ".join(f"{sheet}: {note}" for sheet, _, note in human if note)),
                                 "yes" if word in rc[pool] else "no"])
    return {"review": stats, "risks": risks, "research_vs_rc1": missing,
            "human_review_words": len(decisions)}


def build():
    package = OUT / "ud-boun"
    package.mkdir(parents=True, exist_ok=True)
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    source = next(row for row in catalog["sources"] if row["id"] == "ud-boun")
    for file in source["files"]:
        if sha(RAW / file["name"]) != file["sha256"]:
            raise ValueError(f"{file['name']}: frozen input hash differs")
    raw, master, guesses, answers = choose_boun([RAW / f"boun-{split}.conllu" for split in ("train", "dev", "test")])
    assert answers and answers <= guesses
    lengths = {n: {w for w in master if len(w) == n} for n in range(2, 16)}
    rc = dict(master=master, guesses=guesses, answers=answers, harfles=set().union(*lengths.values()))
    for name, words in (("master", master), ("sekizle_guesses", guesses), ("sekizle_answers", answers),
                        *((f"harfles_{n:02}", words) for n, words in lengths.items())):
        shared.prior.write_words(package / f"{name}.txt", words)
    shutil.copyfile(RAW / "boun-LICENSE.txt", package / "LICENSE.txt")
    (package / "ATTRIBUTION.md").write_text(
        "# UD Turkish BOUN\n\n"
        "UD Turkish BOUN by Büşra Marşan, Furkan Akkurt, Utku Türk, Furkan Atmaca, Şaziye Betül Özateş, "
        "Gözde Berk, Seyyit Talha Bedir, Abdullatif Köksal, Balkız Öztürk Başaran, Tunga Güngör and Arzucan Özgür.\n\n"
        "The treebank was prepared by TABILAB at Boğaziçi University with texts from the Turkish National Corpus. "
        "See the pinned upstream README for contributor credits and references.\n\n"
        f"Upstream: https://github.com/UniversalDependencies/UD_Turkish-BOUN/tree/{source['version']}\n\n"
        "Reference: https://doi.org/10.1007/s10579-021-09558-0\n\n"
        "Changes for OBCDLE: selected word forms and lemmas from annotated tokens, normalized Turkish case and NFC, "
        "filtered by linguistic annotations and frequency within this treebank, and grouped by word length. "
        "No sentence text, research rankings or outside corpus metadata is included.\n\n"
        "This data adaptation is offered under CC BY-SA 4.0 subject to the license terms. "
        "https://creativecommons.org/licenses/by-sa/4.0/\n",
        encoding="utf-8")
    stats = {name: len(words) for name, words in rc.items()}
    manifest = {"version": VERSION, "status": "release_candidate_not_authorized_for_deployment",
                "license": "CC-BY-SA-4.0", "source": source, "counts": stats,
                "harfles_lengths": {n: len(words) for n, words in lengths.items()},
                "files": {path.name: sha(path) for path in sorted(package.iterdir()) if path.is_file()
                          and path.name not in {"manifest.json", "SHA256SUMS"}}}
    write_json(package / "manifest.json", manifest)
    hashes = {**manifest["files"], "manifest.json": sha(package / "manifest.json")}
    (package / "SHA256SUMS").write_text("".join(f"{digest}  {name}\n" for name, digest in sorted(hashes.items())),
                                       encoding="utf-8")
    workbook = shared.prior.OUT / "OBCDLE_Turkish_Lexicon_Review.xlsx"
    workbook_hash = sha(workbook)
    local = review(rc, raw, workbook_decisions(workbook))
    assert sha(workbook) == workbook_hash
    metrics = {"rc1": stats, "lengths": manifest["harfles_lengths"], "raw_boun": len(raw),
               "quality_excluded_boun": len(raw - master), **local, "release_approved": 0}
    write_json(OUT / "metrics.json", metrics)
    print(json.dumps(metrics))


if __name__ == "__main__":
    build()
