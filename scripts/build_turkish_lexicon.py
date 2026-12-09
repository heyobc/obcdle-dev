"""Build local research pools from frozen Turkish lexical sources."""
from collections import Counter, defaultdict
import csv
from dataclasses import dataclass, field
import gzip
from itertools import combinations
import io
import json
import random
import re
import shutil
import tarfile
import unicodedata
import zipfile

from fetch_turkish_lexicon import CATALOG, RAW, ROOT, sha

OUT = ROOT / "data/processed/lexicon_42_6a"
ALPHABET = re.compile(r"[abcçdefgğhıijklmnoöprsştuüvyzâîû]+")
CIRCUMFLEX = set("âîû")
LOCALE = str.maketrans("Iİ", "ıi")
SEED = 426
ZEMBEREK_POS = re.compile(r"(?:\[|;\s*)P:([^;\]]+)")
BAD_POS = {"proper", "name", "propn", "abbrev", "abbreviation", "character", "prefix", "suffix", "symbol", "punct", "x"}
LIMITED = {"archaic", "obsolete", "dialectal", "regional", "slang", "offensive", "vulgar", "rare", "colloquial"}
POS_ALIASES = {
    "n": "noun", "v": "verb", "a": "adj", "punc": "punct", "postp": "adp",
    "adverb": "adv", "adjective": "adj", "pronoun": "pron", "conj": "conjunction",
    "sconj": "conjunction", "cconj": "conjunction", "num": "numeral", "intj": "interjection", "interj": "interjection", "part": "particle",
}
LEXICAL = {"kaikki", "morph", "zemberek", "hunspell"}
EXTRA_INPUTS = {
    "frequencywords": ("tr_50k.txt", "480192844e7fdfe9591bbf0b9cfbb96ed5751cfbba7024fd45d8cb7508e07d5c"),
    "leipzig": ("turkish_corpus.tar.gz", "7f4ba999f97ae0637c9ba1d49e09e317cd3e5c0700779b2ed1479f3d83319910"),
}


def normalize(text):
    prepared = unicodedata.normalize("NFC", text)
    word = unicodedata.normalize("NFC", prepared.translate(LOCALE).casefold())
    if ALPHABET.fullmatch(word) and ALPHABET.fullmatch(prepared.translate(LOCALE).lower()):
        return word, None
    if any(unicodedata.category(char) in {"Cc", "Cf"} for char in prepared):
        return None, "control_or_invisible"
    if any(char.isspace() for char in prepared):
        return None, "whitespace_or_multiword"
    if any(char.isdigit() for char in prepared):
        return None, "numeric"
    if any(unicodedata.category(char).startswith(("P", "S")) for char in prepared):
        return None, "punctuation_or_symbol"
    return None, "unsupported_characters"


def text(name):
    return (RAW / name).open(encoding="utf-8-sig")


def dictionary(name):
    with text(name) as stream:
        next(stream)
        for line in stream:
            entry = line.rstrip("\r\n")
            yield entry.split("/", 1)[0].split("\t", 1)[0]


@dataclass
class Evidence:
    pos: set = field(default_factory=set)
    lemmas: set = field(default_factory=set)
    forms: set = field(default_factory=set)
    labels: set = field(default_factory=set)
    strong: set = field(default_factory=set)
    headword_sources: set = field(default_factory=set)
    restricted: bool = False
    wiki_titles: set = field(default_factory=set)


class Lexicon:
    def __init__(self):
        self.raw = Counter()
        self.rejected = defaultdict(Counter)
        self.words = defaultdict(set)
        self.evidence = defaultdict(Evidence)
        self.frequency = defaultdict(dict)
        self.inflection = Counter()

    def add(self, source, raw):
        self.raw[source] += 1
        word, reason = normalize(raw)
        if reason:
            self.rejected[source][reason] += 1
        else:
            self.words[source].add(word)
        return word

    def lexical(self, source, raw, pos="", lemma="", forms=(), labels=(), wiki=False):
        word = self.add(source, raw)
        if not word:
            return
        entry = self.evidence[word]
        labels = set(labels)
        pos = pos.strip()
        pos = POS_ALIASES.get(pos, pos)
        if pos:
            entry.pos.add(pos)
        if lemma:
            normal, _ = normalize(lemma)
            if normal:
                entry.lemmas.add(normal)
        entry.labels.update(labels & LIMITED)
        entry.forms.update(forms)
        if wiki:
            entry.wiki_titles.add(raw)
        if pos in BAD_POS or labels & {"abbreviation", "misspelling", "error", "nonstandard", "no-gloss"}:
            entry.restricted = True
        elif raw == raw.lower() or raw == raw.translate(LOCALE).lower():
            entry.strong.add(source)
            if "lemma" in forms:
                entry.headword_sources.add(source)
        elif source != "ud-boun":
            entry.restricted = True

    def freq(self, source, raw, count):
        word = self.add(source, raw)
        if word:
            self.frequency[source][word] = max(count, self.frequency[source].get(word, 0))


def ingest(lex):
    for source, filename in (("hunspell-tdd", "tdd.dic"), ("hunspell-lo", "lo.dic")):
        for word in dictionary(filename):
            lex.add(source, word)
    for name in ("zemberek-master.dict", "zemberek-non-tdk.dict"):
        with text(name) as stream:
            for line in stream:
                line = line.strip()
                if not line or line.startswith(("#", "##")):
                    continue
                word = line.split(" [", 1)[0]
                pos = ZEMBEREK_POS.search(line)
                tags = pos[1].casefold().split(",") if pos else []
                part = "proper" if "prop" in tags else "abbrev" if "abbrv" in tags else tags[0] if tags else ""
                form = "derived_or_compound" if "A:Compound" in line else "lemma"
                lex.lexical("zemberek", word, part, word, (form,))
    for name in ("morph-noun.txt", "morph-verb.txt", "morph-adj.txt", "morph-proper.txt", "morph-adverbs.txt"):
        with text(name) as stream:
            for line in stream:
                fields = line.strip().split(maxsplit=1)
                if len(fields) != 2:
                    continue
                word, analysis = fields
                lemma, *tags = analysis.split(",")
                pos = "proper" if name == "morph-proper.txt" else (tags[0].lower() if tags else "")
                lex.lexical("morph", word, pos, lemma, ("lemma" if word == lemma else "inflected",))
    with gzip.open(RAW / "kaikki.jsonl.gz", "rt", encoding="utf-8") as stream:
        for line in stream:
            item = json.loads(line)
            if item.get("lang_code") != "tr":
                lex.rejected["kaikki"]["non_turkish"] += 1
                continue
            senses = item.get("senses", [])
            lemma = next((base["word"] for sense in senses for base in sense.get("form_of", []) if base.get("word")), "")
            labels = set.intersection(*(set(sense.get("tags", [])) for sense in senses)) if senses else {"no-gloss"}
            pos = item.get("pos", "")
            lex.lexical("kaikki", item["word"], pos, lemma or item["word"], ("inflected" if lemma else "lemma",), labels, True)
    for split in ("train", "dev", "test"):
        with text(f"boun-{split}.conllu") as stream:
            for line in stream:
                columns = line.rstrip("\r\n").split("\t")
                if len(columns) != 10 or not columns[0].isdigit():
                    continue
                _, word, lemma, pos, _, features, *_, misc = columns
                forms = set()
                if word != lemma and lemma != "_":
                    forms.add("inflected")
                if "Number=Plur" in features:
                    forms.add("plural")
                if "[psor]" in features:
                    forms.add("possessive")
                if re.search(r"Case=(?:Acc|Dat|Loc|Abl|Gen|Ins|Equ)(?:\||$)", features):
                    forms.add("case_marked")
                if "DerivedFrom=" in misc:
                    forms.add("derived")
                if "VerbForm=Fin" in features:
                    forms.add("finite_verb")
                lex.lexical("ud-boun", word, pos.lower(), lemma, forms or {"surface"})
                normal, _ = normalize(word)
                if normal and pos.lower() not in BAD_POS:
                    lex.inflection[normal] += 1
    with gzip.open(RAW / "tr-frequency-2026.tsv.gz", "rt", encoding="utf-8-sig") as stream:
        for row in csv.DictReader(stream, delimiter="\t"):
            lex.freq("shiberu", row["lemma"], float(row["per_million"]))
    for source, (name, expected) in EXTRA_INPUTS.items():
        path = ROOT / "data/raw" / name
        if sha(path) != expected:
            raise ValueError(f"{source}: legacy input does not match SHA-256")
        if source == "frequencywords":
            with path.open(encoding="utf-8") as stream:
                for line in stream:
                    word, count = line.strip().rsplit(maxsplit=1)
                    lex.freq(source, word, int(count))
        else:
            with tarfile.open(path) as archive:
                member = next(item for item in archive if item.name.endswith("-words.txt") and item.isfile())
                with io.TextIOWrapper(archive.extractfile(member), encoding="utf-8") as stream:
                    for line in stream:
                        _, word, count = line.rstrip("\r\n").split("\t")
                        lex.freq(source, word, int(count))
    with zipfile.ZipFile(RAW / "wiki-wordlist.zip") as archive:
        with io.TextIOWrapper(archive.open("tr_wordlist.csv"), encoding="utf-8-sig") as stream:
            for row in csv.DictReader(stream):
                lex.add("wiki-wordlist", row["word"])


def classify(word, entry, lex):
    families = entry.strong & LEXICAL
    if word in lex.words["hunspell-tdd"] or word in lex.words["hunspell-lo"]:
        families = families | {"hunspell"}
    frequency = lex.frequency["shiberu"].get(word)
    observed = lex.inflection[word] >= 2
    lexical = bool(entry.strong & {"kaikki", "morph", "zemberek"})
    if entry.restricted and not entry.strong:
        return "restricted_type", families, frequency
    corpus_count = lex.frequency["leipzig"].get(word, 0)
    listed_surface = "kaikki" in entry.strong and "inflected" in entry.forms and corpus_count >= 3
    if not (lexical and (len(families) >= 2 or observed or listed_surface) or
            "ud-boun" in entry.strong and observed and corpus_count >= 2):
        return "needs_evidence", families, frequency
    return "corroborated", families, frequency


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def row_json(file, value):
    file.write(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n")


def stratified(rows, count):
    sections = defaultdict(list)
    for row in rows:
        frequency = row["shiberu_per_million"]
        band = "unknown" if frequency is None else "high" if frequency >= 15 else "mid" if frequency >= 1 else "low"
        size = min(row["length"], 16)
        sections[row["status"], band, size].append(row)
    generator = random.Random(SEED)
    keys = sorted(sections)
    generator.shuffle(keys)
    for group in sections.values():
        generator.shuffle(group)
    picked = []
    while keys and len(picked) < count:
        for key in keys:
            picked.append(sections[key].pop())
            if len(picked) == count:
                break
        keys = [key for key in keys if sections[key]]
    return picked


def publish_candidates(lex):
    directory = OUT / "license_candidates"
    directory.mkdir(exist_ok=True)
    for source, license_file in (("morph", "morph-LICENSE.txt"), ("ud-boun", "boun-LICENSE.txt")):
        target = directory / source
        target.mkdir(exist_ok=True)
        words = sorted(word for word in lex.words[source] if source in lex.evidence[word].strong)
        (target / "word_candidates.txt").write_text("\n".join(words) + "\n", encoding="utf-8")
        shutil.copyfile(RAW / license_file, target / "LICENSE.txt")
        shutil.copyfile(RAW / ("morph-README.md" if source == "morph" else "boun-README.md"), target / "UPSTREAM.md")
        write_json(target / "status.json", {
            "status": "conditional_candidate_not_approved",
            "source": source,
            "words": len(words),
            "note": "Kaynak bazlı ilk eleme. Yayın ve oyun uygunluğu incelemesi bekliyor.",
        })


def build():
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    for source in catalog["sources"]:
        for file in source["files"]:
            if not file.get("sha256") or sha(RAW / file["name"]) != file["sha256"]:
                raise ValueError(f"{file['name']}: archival SHA-256 is missing or different")
    OUT.mkdir(parents=True, exist_ok=True)
    research = OUT / "research"
    research.mkdir(exist_ok=True)
    lex = Lexicon()
    ingest(lex)
    # Keep frequency-only entries compact and distinct from corroborated words.
    all_words = set().union(*lex.words.values())
    statuses, lengths, pos, forms, harfles = Counter(), Counter(), Counter(), Counter(), Counter()
    answers, guesses, review, surface_sample = [], [], [], []
    sampling = random.Random(SEED)
    source_names = sorted(lex.words)
    with (research / "master.jsonl").open("w", encoding="utf-8") as master, \
         (research / "review.jsonl").open("w", encoding="utf-8") as review_file, \
         gzip.open(research / "unconfirmed_surface.tsv.gz", "wt", encoding="utf-8") as corpus:
        for word in sorted(all_words):
            entry = lex.evidence.get(word)
            sources = [source for source in source_names if word in lex.words[source]]
            if not entry:
                statuses["unconfirmed_surface"] += 1
                corpus.write(f"{word}\t{','.join(sources)}\n")
                seen = statuses["unconfirmed_surface"]
                index = seen - 1 if seen <= 20 else sampling.randrange(seen)
                if index < 20:
                    sample = {"word": word, "length": len(word), "status": "unconfirmed_surface",
                              "sources": sources, "pos": [], "forms": [], "usage_labels": [],
                              "shiberu_per_million": lex.frequency["shiberu"].get(word)}
                    if index == len(surface_sample):
                        surface_sample.append(sample)
                    else:
                        surface_sample[index] = sample
                continue
            status, families, frequency = classify(word, entry, lex)
            playable = len(word) == 5 and not CIRCUMFLEX.intersection(word)
            guess_candidate = status == "corroborated" and playable
            answer_candidate = (guess_candidate and bool(entry.headword_sources) and len(families) >= 2
                                and not entry.labels and not entry.restricted and frequency is not None and frequency >= 2
                                and bool(entry.pos & {"noun", "adj", "adv", "verb", "pron"}))
            row = {
                "word": word, "length": len(word), "status": status, "sources": sources, "source_count": len(sources),
                "dictionary_families": sorted(families), "pos": sorted(entry.pos), "lemmas": sorted(entry.lemmas),
                "forms": sorted(entry.forms), "usage_labels": sorted(entry.labels),
                "proper_or_other_excluded_sense": entry.restricted, "wiktionary_titles": sorted(entry.wiki_titles),
                "shiberu_per_million": frequency, "leipzig_count": lex.frequency["leipzig"].get(word),
                "keyboard_compatible": not CIRCUMFLEX.intersection(word),
                "game_policy": {"sekizle_guess_candidate": guess_candidate, "sekizle_answer_candidate": answer_candidate,
                                "harfles_length_candidate": status == "corroborated" and 2 <= len(word) <= 15},
                "release_status": "research_only",
            }
            statuses[status] += 1
            if status == "corroborated":
                row_json(master, row)
                lengths[len(word)] += 1
                pos.update(entry.pos or {"unknown"})
                forms.update(entry.forms or {"unknown"})
                if 2 <= len(word) <= 15:
                    harfles[len(word)] += 1
                if guess_candidate:
                    guesses.append(row)
                if answer_candidate:
                    answers.append(row)
            else:
                review.append(row)
                row_json(review_file, row)
    for name, items in (("sekizle_guesses", guesses), ("sekizle_answers", answers)):
        (research / f"{name}.txt").write_text("".join(row["word"] + "\n" for row in items), encoding="utf-8")
    for name, items, size in (("answers", answers, 200), ("guesses", guesses, 200), ("review", review, 100)):
        with (research / f"sample_{name}.csv").open("w", encoding="utf-8-sig", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=["word", "length", "status", "sources", "pos", "forms", "usage_labels", "shiberu_per_million"])
            writer.writeheader()
            sample = stratified(items, size - len(surface_sample)) + surface_sample if name == "review" else stratified(items, size)
            for row in sample:
                writer.writerow({key: " | ".join(row[key]) if isinstance(row[key], list) else row[key] for key in writer.fieldnames})
    assert {row["word"] for row in answers} <= {row["word"] for row in guesses}
    overlaps = Counter(word for words in lex.words.values() for word in words)
    publish_candidates(lex)
    metrics = {
        "seed": SEED, "unique_union": len(all_words), "statuses": dict(statuses),
        "sources": {source: dict(raw=lex.raw[source], clean_unique=len(words), exclusive=sum(overlaps[word] == 1 for word in words),
                                rejected=dict(lex.rejected[source])) for source, words in sorted(lex.words.items())},
        "pairwise_overlap": {f"{first}/{second}": len(lex.words[first] & lex.words[second])
                             for first, second in combinations(source_names, 2)},
        "master_lengths": dict(sorted(lengths.items())), "pos": dict(pos), "forms": dict(forms),
        "harfles_lengths": dict(sorted(harfles.items())),
        "harfles_candidate_total": sum(harfles.values()),
        "sekizle_guesses": len(guesses), "sekizle_answers": len(answers),
        "review_total": len(all_words) - statuses["corroborated"], "license_held": len(all_words),
        "corroborated_release_held": statuses["corroborated"],
        "approved_release_words": 0,
    }
    write_json(OUT / "metrics.json", metrics)
    print(json.dumps({key: metrics[key] for key in ("unique_union", "statuses", "sekizle_guesses", "sekizle_answers", "review_total")}))


if __name__ == "__main__":
    build()
