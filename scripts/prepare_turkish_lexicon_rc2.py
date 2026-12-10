"""Build independent CC BY-SA RC2 word lists and a local coverage audit."""
from collections import Counter, defaultdict
import gzip
import json
import re
import shutil
from urllib.parse import quote

import build_shared_turkish_lexicon as shared
import prepare_turkish_lexicon_rc1 as rc1
from build_turkish_lexicon import CATALOG, CIRCUMFLEX, RAW, dictionary, normalize, sha, write_json

OUT = rc1.OUT.with_name("lexicon_production_rc2")
EN = RAW.with_name("lexicon_42_6b5") / "en-turkish.postprocessed.jsonl"
EN_SHA = "4adb303b621cdc2d52c7748b137508a946fee7c5f51ffabf404f266f19ee6109"
VERSION = "2026-12-11-rc2"
COMMON = {"noun", "verb", "adj", "adv", "pron", "num", "det", "conj", "conjunction",
          "particle", "part", "adp", "prep", "postp", "intj", "interjection", "aux"}
EXCLUDED = {"abbreviation", "acronym", "initialism", "misspelling", "error", "nonstandard",
            "no-gloss", "brand", "trademark", "alt-of"}
SPECIAL = {"archaic", "obsolete", "dialectal", "regional", "slang", "offensive", "vulgar", "technical",
           "rare", "jargon", "dated", "historical"}
ORIGIN_FIELDS = {"source", "sources", "imported_from", "copyright", "attribution", "license"}
TURKISH_FORM_CATEGORIES = {"Türkçe çekimli adlar", "Türkçe çekimli eylemler", "Türkçe çekimli adıllar",
                           "Türkçe çekimli sıfatlar", "Türkçe çekimli zarflar"}
TEMPLATE_LEMMA = re.compile(
    r"^([^\s]+)\s+(?:sözcüğünün|kelimesinin|fiilinin|eyleminin|adının|zamirinin|adılının)\s"
)


def classify(item):
    if item.get("lang_code") != "tr" or item.get("pos") not in COMMON:
        return None
    title = item["word"]
    word, _ = normalize(title)
    if not word or len(word) < 2 or title != word or ORIGIN_FIELDS.intersection(item):
        return None
    tags = set(item.get("tags", []))
    if tags & EXCLUDED:
        return None
    headword, ordinary = False, False
    roots = set()
    inflected_category = any(isinstance(category, str) and category in TURKISH_FORM_CATEGORIES
                             for category in item.get("categories", []))
    for sense in item.get("senses", []):
        marks = tags | set(sense.get("tags", []))
        if marks & EXCLUDED or ORIGIN_FIELDS.intersection(sense):
            continue
        if "form-of" in marks or sense.get("form_of"):
            for base in sense.get("form_of", []):
                root, _ = normalize(base.get("word", ""))
                if root and root != word and len(root) >= 2:
                    roots.add(root)
        elif sense.get("glosses") and not sense.get("alt_of"):
            if inflected_category:
                for gloss in sense["glosses"]:
                    match = TEMPLATE_LEMMA.match(gloss)
                    if match:
                        root, _ = normalize(match[1])
                        if root and root != word:
                            roots.add(root)
            else:
                headword = True
                ordinary |= not bool(marks & SPECIAL)
    return word, title, headword, ordinary, roots


def scan(path, edition):
    pages = defaultdict(set)
    inflections = defaultdict(set)
    heads, ordinary, seen = set(), set(), set()
    read = gzip.open if path.suffix == ".gz" else open
    with read(path, "rt", encoding="utf-8") as stream:
        for line in stream:
            item = json.loads(line)
            if item.get("lang_code") != "tr" or not item.get("word"):
                continue
            token, _ = normalize(item["word"])
            if token:
                seen.add(token)
            result = classify(item)
            if result is None:
                continue
            word, title, headword, everyday, roots = result
            if headword or roots:
                pages[word].add(f"https://{edition}.wiktionary.org/wiki/{quote(title, safe='')}#Turkish"
                                if edition == "en" else f"https://tr.wiktionary.org/wiki/{quote(title, safe='')}")
            if headword:
                heads.add(word)
            if everyday:
                ordinary.add(word)
            if roots:
                inflections[word].update(roots)
    validated = {word: roots & heads for word, roots in inflections.items() if roots & heads}
    return heads, ordinary, validated, pages, seen


def counts(pools):
    return {k: len(v) for k, v in pools.items()}


def pools(master, answers):
    return {"master": master, "guesses": {w for w in master if len(w) == 5 and not CIRCUMFLEX.intersection(w)},
            "answers": answers, "harfles": {w for w in master if 2 <= len(w) <= 15}}


def boun_usage():
    frequency = Counter()
    genres = defaultdict(set)
    for split in ("train", "dev", "test"):
        genre = None
        with (RAW / f"boun-{split}.conllu").open(encoding="utf-8") as stream:
            for line in stream:
                if line.startswith("# sent_id = "):
                    genre = line.strip().split(" = ", 1)[1].split("_", 1)[0]
                fields = line.rstrip("\r\n").split("\t")
                if len(fields) != 10 or not fields[0].isdigit() or not genre:
                    continue
                _, surface, lemma, pos, _, feats, *_ = fields
                word = rc1.spelling(surface)
                if word and word == rc1.spelling(lemma) and pos in rc1.ANSWER_POS and rc1.eligible_analysis(pos, feats):
                    frequency[word] += 1
                    genres[word].add(genre)
    return {word for word, count in frequency.items() if count >= 3 and len(genres[word]) >= 2}


def verify_boun(directory):
    hashes = (directory / "SHA256SUMS").read_text(encoding="utf-8").splitlines()
    for line in hashes:
        digest, name = line.split("  ", 1)
        if sha(directory / name) != digest:
            raise ValueError(f"BOUN RC1 content changed: {name}")
    manifest = json.loads((directory / "manifest.json").read_text(encoding="utf-8"))
    for file in manifest["source"]["files"]:
        if sha(RAW / file["name"]) != file["sha256"]:
            raise ValueError(f"BOUN raw input changed: {file['name']}")
    return manifest


def write_wiki(package, wiki, heads, forms, pages, source, boun):
    package.mkdir(exist_ok=True)
    for name, words in (("master", wiki["master"]), ("headwords", heads), ("inflected_forms", forms.keys()),
                        ("sekizle_guesses", wiki["guesses"]), ("sekizle_answers", wiki["answers"])):
        shared.prior.write_words(package / f"{name}.txt", words)
    for n in range(2, 16):
        shared.prior.write_words(package / f"harfles_{n:02}.txt", (w for w in wiki["harfles"] if len(w) == n))
    with (package / "PAGE_ATTRIBUTION.tsv").open("w", encoding="utf-8", newline="\n") as stream:
        stream.write("word\twiktionary_pages\n")
        for word in sorted(wiki["master"]):
            urls = set(pages[word])
            for root in forms.get(word, ()):
                urls.update(pages[root])
            assert urls
            stream.write(f"{word}\t{' '.join(sorted(urls))}\n")
    with (package / "INFLECTION_LEMMAS.tsv").open("w", encoding="utf-8", newline="\n") as stream:
        stream.write("word\tlemmas\n")
        for word, roots in sorted(forms.items()):
            stream.write(f"{word}\t{' '.join(sorted(roots))}\n")
    shutil.copyfile(RAW / "LICENSE-CC-BY-SA-4.0.txt", package / "LICENSE.txt")
    (package / "ATTRIBUTION.md").write_text(
        "# Türkçe Wikisözlük · OBCDLE RC2\n\n"
        "Word and inflection records adapted from Turkish-language entries by the contributors of "
        "Türkçe Wikisözlük (https://tr.wiktionary.org/). PAGE_ATTRIBUTION.tsv links each included word "
        "and its source lemma pages to the contributors' revision histories. Source snapshot: 2026-10-02. "
        "Structured extraction: Kaikki/Wiktextract, 2026-11-03. "
        "https://kaikki.org/trwiktionary/rawdata.html\n\n"
        "Changes: selected common word classes, normalized NFC, retained only directly recorded "
        "inflection entries with a matched Turkish lemma, and split by game and word length. "
        "Definitions, examples, quotations, audio, images and outside source annotations are omitted.\n\n"
        "Sekizle answer subset also uses occurrence evidence from UD Turkish BOUN. "
        "See the sibling ud-boun/ATTRIBUTION.md for credits and its pinned source.\n\n"
        "Data adaptation: CC BY-SA 4.0. https://creativecommons.org/licenses/by-sa/4.0/\n",
        encoding="utf-8")
    files = {p.name: sha(p) for p in sorted(package.iterdir()) if p.name not in {"manifest.json", "SHA256SUMS"}}
    write_json(package / "manifest.json", {"version": VERSION, "status": "candidate_not_approved",
        "license": "CC-BY-SA-4.0", "source": source, "answer_selection_source": boun["source"],
        "counts": counts(wiki), "files": files})
    files["manifest.json"] = sha(package / "manifest.json")
    (package / "SHA256SUMS").write_text("".join(f"{v}  {k}\n" for k, v in sorted(files.items())), encoding="utf-8")


def build():
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    source = next(s for s in catalog["sources"] if s["id"] == "kaikki")
    for file in source["files"]:
        if sha(RAW / file["name"]) != file["sha256"]:
            raise ValueError(f"Frozen file differs: {file['name']}")
    boun_dir = rc1.OUT / "ud-boun"
    boun_manifest = verify_boun(boun_dir)
    heads, ordinary, forms, pages, seen = scan(RAW / "kaikki.jsonl.gz", "tr")
    boun = pools(shared.prior.read_set(boun_dir / "master.txt"),
                 shared.prior.read_set(boun_dir / "sekizle_answers.txt"))
    wiki_master = heads | forms.keys()
    wiki_answers = {w for w in ordinary & boun_usage() if len(w) == 5 and not CIRCUMFLEX.intersection(w)}
    wiki = pools(wiki_master, wiki_answers)
    assert wiki["answers"] <= wiki["guesses"] and boun["answers"] <= boun["guesses"]
    research = {"guesses": shared.prior.read_set(shared.OUT / "sekizle_guesses.txt"),
                "answers": shared.prior.read_set(shared.OUT / "sekizle_answers.txt")}
    with gzip.open(shared.OUT / "master.jsonl.gz", "rt", encoding="utf-8") as stream:
        research["master"] = {json.loads(line)["word"] for line in stream}
    research["harfles"] = {w for w in research["master"] if 2 <= len(w) <= 15}
    union = {k: boun[k] | wiki[k] for k in wiki}
    raw_boun = rc1.choose_boun([RAW / f"boun-{split}.conllu" for split in ("train", "dev", "test")])[0]
    covered_input = raw_boun | seen
    english = {"status": "not_downloaded"}
    if EN.is_file():
        if sha(EN) != EN_SHA:
            raise ValueError("Frozen English Wiktionary audit input differs")
        en_heads, _, en_forms, _, en_seen = scan(EN, "en")
        en_master = en_heads | en_forms.keys()
        english = {"status": "audit_only_mixed_postprocessing", "source_sha256": EN_SHA,
                   "source_url": "https://kaikki.org/dictionary/Turkish/kaikki.org-dictionary-Turkish.jsonl",
                   "version": "enwiktionary 2026-10-01; extracted 2026-10-30",
                   "bytes": EN.stat().st_size, "headwords": len(en_heads), "validated_inflections": len(en_forms),
                   "text_bearing_headwords_pending_rights": len(en_heads), "candidates": counts(pools(en_master, set())),
                   "overlap_tr": len(en_master & wiki_master), "new_vs_rc2": len(en_master - union["master"]),
                   "observed_normalized": len(en_seen)}
    hunspell = {normalize(w)[0] for w in dictionary("tdd.dic")} - {None}
    metrics = {"rc1": counts(boun), "rc2": counts(union), "tr": counts(wiki), "tr_headwords": len(heads),
               "tr_validated_inflections": len(forms), "tr_text_bearing_headwords_pending_rights": len(heads),
               "tr_seen": len(seen), "overlap": {k: len(boun[k] & wiki[k]) for k in wiki},
               "unique_boun": {k: len(boun[k] - wiki[k]) for k in wiki},
               "unique_tr": {k: len(wiki[k] - boun[k]) for k in wiki},
               "recovered_research": {k: len(research[k] & (union[k] - boun[k])) for k in wiki},
               "research_unavailable_verified_source": len(research["master"] - covered_input),
               "research_excluded_quality": len((research["master"] & covered_input) - union["master"]),
               "lengths": {n: sum(len(w) == n for w in union["master"]) for n in range(2, 16)},
               "hunspell": {"entries": len(hunspell), "five": sum(len(w) == 5 for w in hunspell),
                            "supported_by_rc2": len(hunspell & union["master"]),
                            "same_dictionary": sha(RAW / "tdd.dic") == sha(RAW / "lo.dic"),
                            "same_affix": sha(RAW / "tdd.aff") == sha(RAW / "lo.aff")},
               "english": english, "published_glosses": 0, "release_approved": 0}
    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copytree(boun_dir, OUT / "ud-boun", dirs_exist_ok=True)
    write_wiki(OUT / "tr-wiktionary", wiki, heads, forms, pages, source, boun_manifest)
    write_json(OUT / "manifest.json", {"version": VERSION, "status": "candidate_not_approved", "counts": counts(union),
                                      "packages": {name: sha(OUT / name / "manifest.json")
                                                   for name in ("ud-boun", "tr-wiktionary")}})
    write_json(OUT / "local_metrics.json", metrics)
    print(json.dumps(metrics))


if __name__ == "__main__":
    build()
