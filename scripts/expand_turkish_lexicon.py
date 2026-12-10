"""Expand the frozen 42.6A research lexicon without changing its outputs."""
import csv
from collections import Counter, defaultdict
import gzip
import json
from pathlib import Path
import random
import shutil

import build_turkish_lexicon as base

OUT = base.OUT.with_name("lexicon_42_6b2")
COMMON_POS = {"noun", "adj", "verb", "adv", "pron", "adp", "conjunction", "interjection",
              "particle", "numeral", "num", "det", "aux", "ques"}
ANSWER_POS = {"noun", "adj", "adv", "verb", "pron"}
SPELLING = {"misspelling", "error", "nonstandard", "alternative-spelling", "obsolete-spelling"}
SPECIAL = {"archaic", "obsolete", "regional", "dialectal", "rare", "slang", "offensive", "vulgar",
           "technical", "dated", "historical"}


def wiki_evidence(words):
    evidence = defaultdict(set)
    with gzip.open(base.RAW / "kaikki.jsonl.gz", "rt", encoding="utf-8") as stream:
        for line in stream:
            item = json.loads(line)
            word, _ = base.normalize(item.get("word", ""))
            if word not in words:
                continue
            flags = evidence[word]
            if item.get("lang_code") != "tr":
                flags.add("foreign")
                continue
            flags.add("turkish")
            for sense in item.get("senses", []):
                tags = set(sense.get("tags", []))
                flags.update(tags & (SPELLING | SPECIAL | {"brand", "trademark", "no-gloss"}))
                if (item.get("pos") in COMMON_POS and sense.get("glosses")
                        and not tags & (SPELLING | {"no-gloss", "abbreviation", "brand", "trademark"})):
                    flags.add("ordinary_sense")
                    if not tags & SPECIAL and not sense.get("form_of"):
                        flags.add("unmarked_headword")
    return evidence


def decide(entry, flags, families, observed, surface_count):
    if not entry:
        return "C", "surface_without_dictionary_evidence"
    ordinary = "ordinary_sense" in flags
    lexical = families & {"kaikki", "morph", "zemberek"}
    typed = bool(entry.pos & COMMON_POS)
    if not ordinary and (flags & SPELLING or flags & {"brand", "trademark"}):
        return "D", "explicit_spelling_or_brand_marker_without_ordinary_sense"
    if entry.restricted and not entry.strong:
        return "D", "restricted_type_without_common_entry"
    if entry.restricted and not ordinary and not (len(lexical) >= 2 and observed >= 2):
        return "B", "restricted_or_homograph_needs_disambiguation"
    if "foreign" in flags and "turkish" not in flags and not (len(lexical) >= 2 or observed >= 2):
        return "B", "foreign_homograph_needs_turkish_evidence"
    if not entry.strong:
        return "C", "no_eligible_lexical_analysis"
    if typed and (len(lexical) >= 2 or ordinary and len(families) >= 2):
        return "A", "corroborated_lexical_entry"
    if typed and (ordinary and "kaikki" in entry.headword_sources or
                  "morph" in entry.headword_sources or
                  "zemberek" in entry.headword_sources and len(families) >= 2):
        return "A", "typed_dictionary_headword"
    if typed and "inflected" in entry.forms and (
        observed >= 2 or ordinary and surface_count >= 3
    ):
        return "A", "attested_inflection"
    if typed and observed >= 2 and surface_count >= 2 and "ud-boun" in entry.strong:
        return "A", "repeated_annotated_usage"
    return "B", "lexical_analysis_needs_more_evidence"


def answer_reason(entry, flags, frequency, families, observed, surface_count, subtitle_count=0):
    if (entry.restricted or entry.labels & SPECIAL or flags & (SPECIAL | SPELLING | {"brand", "trademark"})
            or "foreign" in flags and "turkish" not in flags):
        return None
    if not entry.pos & ANSWER_POS:
        return None
    frequent = frequency is not None and frequency >= 2
    if entry.headword_sources and ("unmarked_headword" in flags or len(families) >= 2):
        if frequent:
            return "frequent_unmarked_headword"
        if "unmarked_headword" in flags and surface_count >= 15 and subtitle_count > 0:
            return "headword_attested_in_news_and_subtitles"
    if (frequent and frequency >= 5 and "inflected" in entry.forms and observed >= 2
            and surface_count >= 5 and "ordinary_sense" in flags):
        return "frequent_attested_inflection"
    return None


def local_candidates(lex):
    specs = {
        "morph": ("morph", "MIT", "upstream_provenance_review_pending"),
        "ud-boun": ("boun", "CC-BY-SA-4.0", "attribution_and_sharealike_review_pending"),
    }
    from_disk = base.OUT / "license_candidates"
    stats = {}
    for source, (prefix, license_id, condition) in specs.items():
        target = OUT / "license_candidates" / source
        # Reuse the previous source-only filter output. Never consult mixed decisions.
        words = read_set(from_disk / source / "word_candidates.txt")
        expected = {word for word in lex.words[source] if source in lex.evidence[word].strong}
        if words != expected:
            raise ValueError(f"{source}: source-only snapshot differs")
        target.mkdir(parents=True, exist_ok=True)
        for original, filename in (("LICENSE.txt", "LICENSE.txt"), ("README.md", "UPSTREAM.md")):
            shutil.copyfile(base.RAW / f"{prefix}-{original}", target / filename)
        write_words(target / "word_candidates.txt", words)
        stats[source] = {"source": source, "license": license_id, "condition": condition,
                         "release_status": "pending_review", "words": len(words),
                         "five": sum(len(word) == 5 for word in words),
                         "five_keyboard": sum(len(word) == 5 and not base.CIRCUMFLEX.intersection(word) for word in words),
                         "two_to_fifteen": sum(2 <= len(word) <= 15 for word in words)}
        base.write_json(target / "status.json", stats[source])
    return stats


def read_set(path: Path):
    return set(path.read_text(encoding="utf-8").splitlines())


def write_words(path, words):
    path.write_text("".join(word + "\n" for word in sorted(words)), encoding="utf-8")


def write_samples(directory, samples):
    columns = ("word", "lemmas", "pos", "frequency", "leipzig_count", "frequencywords_count",
               "boun_observations", "sources", "confidence", "reason",
               "answer_reason", "human_review", "release_status")
    for name, rows, requested in samples:
        groups = defaultdict(list)
        for row in rows:
            frequency = row["frequency"]
            band = "unknown" if frequency is None else "common" if frequency >= 2 else "low"
            groups[row["confidence"], row["reason"], band, tuple(row["families"])].append(row)
        rng = random.Random(4262)
        keys = sorted(groups)
        rng.shuffle(keys)
        for group in groups.values():
            rng.shuffle(group)
        with (directory / f"sample_{name}.csv").open("w", encoding="utf-8-sig", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=columns)
            writer.writeheader()
            for _ in range(min(len(rows), requested)):
                key = keys.pop(0)
                row = groups[key].pop()
                writer.writerow({col: " | ".join(row[col]) if isinstance(row[col], list) else row[col] for col in columns})
                if groups[key]:
                    keys.append(key)


def build():
    for source in json.loads(base.CATALOG.read_text(encoding="utf-8"))["sources"]:
        for file in source["files"]:
            if base.sha(base.RAW / file["name"]) != file["sha256"]:
                raise ValueError(f"{file['name']}: frozen hash differs")
    old_research = base.OUT / "research"
    old_guesses = read_set(old_research / "sekizle_guesses.txt")
    old_answers = read_set(old_research / "sekizle_answers.txt")
    old_nonanswers = old_guesses - old_answers
    baseline = json.loads((base.OUT / "metrics.json").read_text(encoding="utf-8"))
    lex = base.Lexicon()
    base.ingest(lex)
    universe = set().union(*lex.words.values())
    flags = wiki_evidence(universe)
    research = OUT / "research"
    research.mkdir(parents=True, exist_ok=True)
    sample_groups = {name: [] for name in ("guesses", "answers", "borderline", "rejected")}
    counts, review_five, lengths, sources, decisions = (Counter() for _ in range(5))
    legacy_changes = {"guesses": Counter(), "answers": Counter()}
    guesses, answers, harfles = set(), set(), set()
    recovered = recovered_five = legacy_a = frequent_extra = admitted_frequent_extra = 0
    with gzip.open(research / "decisions.jsonl.gz", "wt", encoding="utf-8") as ledger, \
         gzip.open(research / "master.jsonl.gz", "wt", encoding="utf-8") as master:
        for word in sorted(universe):
            entry = lex.evidence.get(word)
            previous, families, frequency = (base.classify(word, entry, lex) if entry else
                                             ("unconfirmed_surface", set(), lex.frequency["shiberu"].get(word)))
            source_names = sorted(source for source, pool in lex.words.items() if word in pool)
            observed = lex.inflection.get(word, 0)
            surface_count = lex.frequency["leipzig"].get(word, 0)
            subtitle_count = lex.frequency["frequencywords"].get(word, 0)
            signals = flags.get(word, set())
            confidence, reason = decide(entry, signals, families, observed, surface_count)
            accepted = confidence == "A"
            compatible = len(word) == 5 and not base.CIRCUMFLEX.intersection(word)
            answer = (answer_reason(entry, signals, frequency, families, observed, surface_count, subtitle_count)
                      if accepted and compatible else None)
            row = {"word": word, "length": len(word), "confidence": confidence, "reason": reason,
                   "previous_status": previous, "sources": source_names, "families": sorted(families),
                   "lemmas": sorted(entry.lemmas) if entry else [], "pos": sorted(entry.pos) if entry else [],
                   "forms": sorted(entry.forms) if entry else [], "flags": sorted(signals),
                   "frequency": frequency, "leipzig_count": surface_count, "frequencywords_count": subtitle_count,
                   "boun_observations": observed,
                   "answer_reason": answer, "human_review": "pending", "release_status": "research_only"}
            counts[confidence] += 1
            decisions[reason] += 1
            if len(word) == 5 and previous != "corroborated":
                review_five[confidence] += 1
            base.row_json(ledger, row)
            if accepted:
                base.row_json(master, row)
                lengths[len(word)] += 1
                if previous == "corroborated":
                    legacy_a += 1
                else:
                    recovered += 1
                    recovered_five += compatible
                    sources.update(source_names)
                if 2 <= len(word) <= 15:
                    harfles.add(word)
                if compatible:
                    guesses.add(word)
                    if word not in old_guesses:
                        sample_groups["guesses"].append(row)
                if answer:
                    answers.add(word)
                    if word not in old_answers:
                        sample_groups["answers"].append(row)
            if word in old_guesses and not accepted:
                legacy_changes["guesses"][reason] += 1
            if word in old_answers and not answer:
                legacy_changes["answers"][reason if not accepted else "answer_editorial_gate"] += 1
            if word in old_nonanswers and frequency is not None and frequency >= 2:
                frequent_extra += 1
                admitted_frequent_extra += bool(answer)
            if confidence in {"B", "C"} and len(word) == 5:
                sample_groups["borderline"].append(row)
            elif confidence == "D":
                sample_groups["rejected"].append(row)
    assert answers <= guesses
    assert len(universe) == baseline["unique_union"]
    assert sum(review_five.values()) == 108_051, "42.6A review snapshot differs"
    for name, words in (("sekizle_guesses", guesses), ("sekizle_answers", answers), ("harfles", harfles)):
        write_words(research / f"{name}.txt", words)
    sizes = {"guesses": 200, "answers": 200, "borderline": 100, "rejected": 100}
    write_samples(research, [(name, sample_groups[name], size) for name, size in sizes.items()])
    metrics = {"confidence": counts, "review_five": review_five, "lengths": lengths, "recovery_sources": sources,
               "decision_reasons": decisions, "historical": {"master": baseline["statuses"]["corroborated"],
                   "guesses": len(old_guesses), "answers": len(old_answers), "harfles": baseline["harfles_candidate_total"]},
               "master": counts["A"], "guesses": len(guesses), "answers": len(answers), "harfles": len(harfles),
               "recovered": recovered, "recovered_five_keyboard": recovered_five, "legacy_master_retained": legacy_a,
               "new_guesses": len(guesses - old_guesses), "new_answers": len(answers - old_answers),
               "legacy_changes": legacy_changes, "frequent_extra": frequent_extra,
               "admitted_frequent_extra": admitted_frequent_extra,
               "license_candidates": local_candidates(lex), "release_approved": 0,
               "sample_rows": {name: min(len(sample_groups[name]), size) for name, size in sizes.items()}}
    base.write_json(OUT / "metrics.json", metrics)
    print(json.dumps(metrics, sort_keys=True))


if __name__ == "__main__":
    build()
