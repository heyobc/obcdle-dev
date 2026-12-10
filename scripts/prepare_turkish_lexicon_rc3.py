"""Optimize answer selection using only frozen BOUN and Turkish Wiktionary evidence."""
from collections import Counter, defaultdict
import csv
import gzip
import json
import random
import shutil

import build_shared_turkish_lexicon as shared
import prepare_turkish_lexicon_rc2 as rc2
from build_turkish_lexicon import CIRCUMFLEX, RAW, normalize, sha, write_json

OUT = rc2.OUT.with_name("lexicon_production_rc3")
VERSION = "2026-12-11-rc3"
ANSWER_TYPES = {"noun", "verb", "adj", "adv", "pron"}
RISK_TAGS = {"misspelling", "error", "nonstandard", "abbreviation", "acronym", "brand", "trademark"}
BOUN_POS = {"NOUN": "noun", "ADJ": "adj", "VERB": "verb", "ADV": "adv", "PRON": "pron"}
TURKISH_ORDER = {c: i for i, c in enumerate("abcçdefgğhıijklmnoöprsştuüvyz")}


def word_list(path):
    return set(path.read_text(encoding="utf-8").splitlines())


def boun_evidence():
    roles, tags = defaultdict(set), defaultdict(set)
    observations, exact = Counter(), Counter()
    genres = defaultdict(set)
    risks = defaultdict(set)
    for split in ("train", "dev", "test"):
        genre = None
        with (RAW / f"boun-{split}.conllu").open(encoding="utf-8") as stream:
            for line in stream:
                if line.startswith("# sent_id = "):
                    genre = line.strip().split(" = ", 1)[1].split("_", 1)[0]
                fields = line.rstrip("\r\n").split("\t")
                if len(fields) != 10 or not fields[0].isdigit():
                    continue
                _, surface, lemma, pos, _, feats, *_ = fields
                word, root = rc2.rc1.spelling(surface), rc2.rc1.spelling(lemma)
                if not rc2.rc1.eligible_analysis(pos, feats):
                    if word:
                        risks[word].update(set(feats.split("|")) & {"Abbr=Yes", "Typo=Yes"})
                        if pos == "PROPN":
                            risks[word].add("proper_name")
                    continue
                if not root:
                    continue
                roles[root].add("headword")
                tags[root].add(BOUN_POS.get(pos, pos.lower()))
                if word:
                    tags[word].add(BOUN_POS.get(pos, pos.lower()))
                    if word != root:
                        roles[word].add("inflected")
                if not word or pos not in BOUN_POS or not genre:
                    continue
                observations[root] += 1
                genres[root].add(genre)
                if word == root:
                    exact[root] += 1
    return roles, tags, observations, exact, genres, risks


def wiki_evidence(words, roots):
    roles, types, usage, risks = (defaultdict(set) for _ in range(4))
    ordinary = set()
    with gzip.open(RAW / "kaikki.jsonl.gz", "rt", encoding="utf-8") as stream:
        for line in stream:
            item = json.loads(line)
            if item.get("lang_code") != "tr" or not item.get("word"):
                continue
            word, _ = normalize(item["word"])
            if word not in words:
                continue
            if item.get("pos") in {"name", "proper", "propn", "abbrev"}:
                risks[word].add("proper_name_or_abbreviation")
            if item["word"] != word:
                continue
            flags = set(item.get("tags", []))
            for sense in item.get("senses", []):
                flags.update(sense.get("tags", []))
            risks[word].update(flags & RISK_TAGS)
            result = rc2.classify(item)
            if result is None:
                continue
            _, _, headword, unmarked, lemmas = result
            if headword:
                roles[word].add("headword")
                if unmarked and item["pos"] in ANSWER_TYPES:
                    ordinary.add(word)
            if lemmas & roots:
                roles[word].add("inflected")
            if headword or lemmas & roots:
                types[word].add(item["pos"])
                usage[word].update(flags & rc2.SPECIAL)
    return roles, types, usage, risks, ordinary


def answer_reason(word, previous, ordinary, observations, exact, genres, risks):
    name_only = {"proper_name", "proper_name_or_abbreviation"}
    blockers = risks - name_only if ordinary and exact >= 2 else risks
    if word in previous and not blockers:
        return "rc2_retained"
    if not ordinary or blockers:
        return None
    if exact >= 2 and observations >= 2:
        return "repeated_exact_common_headword"
    if exact >= 1 and observations >= 2:
        return "common_headword_with_exact_and_lemma_usage"
    if observations >= 3 and genres >= 2:
        return "common_headword_with_repeated_inflected_usage"
    return None


def sort_key(word):
    return tuple(TURKISH_ORDER[char] for char in word)


def write_csv(path, words, rows):
    columns = ("word", "sources", "pos", "forms", "usage", "risk", "boun_lemma_count", "boun_exact_count",
               "boun_genres", "answer_reason", "human_decision")
    with path.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=columns)
        writer.writeheader()
        writer.writerows({"word": word, **rows[word], "human_decision": ""} for word in sorted(words, key=sort_key))


def sample_guesses(rows, count):
    strata = defaultdict(list)
    for word, row in rows.items():
        strata[row["pos"], row["forms"], row["usage"], bool(row["risk"])].append(word)
    generator = random.Random(4266)
    keys = sorted(strata)
    generator.shuffle(keys)
    for group in strata.values():
        group.sort(key=sort_key)
        generator.shuffle(group)
    result = []
    while keys and len(result) < count:
        for key in keys:
            result.append(strata[key].pop())
            if len(result) == count:
                break
        keys = [key for key in keys if strata[key]]
    return result


def verify_inputs():
    manifest = json.loads((rc2.OUT / "manifest.json").read_text(encoding="utf-8"))
    for name, digest in manifest["packages"].items():
        package = rc2.OUT / name
        if sha(package / "manifest.json") != digest:
            raise ValueError(f"RC2 manifest differs: {name}")
        for line in (package / "SHA256SUMS").read_text(encoding="utf-8").splitlines():
            check, filename = line.split("  ", 1)
            if sha(package / filename) != check:
                raise ValueError(f"RC2 file differs: {name}/{filename}")
    wiki = json.loads((rc2.OUT / "tr-wiktionary/manifest.json").read_text(encoding="utf-8"))
    for source in (wiki["source"], wiki["answer_selection_source"]):
        for file in source["files"]:
            if sha(RAW / file["name"]) != file["sha256"]:
                raise ValueError(f"Frozen file differs: {file['name']}")
    return manifest


def build():
    previous = verify_inputs()
    names = ("ud-boun", "tr-wiktionary")
    source_words = {name: word_list(rc2.OUT / name / "master.txt") for name in names}
    src_guesses = {name: word_list(rc2.OUT / name / "sekizle_guesses.txt") for name in names}
    old_guesses = set.union(*src_guesses.values())
    old_answers = set.union(*(word_list(rc2.OUT / name / "sekizle_answers.txt") for name in names))
    br, bp, counts, exact, genres, boun_risks = boun_evidence()
    wiki_roots = word_list(rc2.OUT / "tr-wiktionary/headwords.txt")
    wr, wp, usage, wiki_risks, ordinary = wiki_evidence(source_words["tr-wiktionary"], wiki_roots)
    master = set.union(*source_words.values())
    all_five = {w for w in master if len(w) == 5}
    assert all_five - old_guesses == {w for w in all_five if CIRCUMFLEX.intersection(w)}
    rows, answers, rejected = {}, set(), set()
    reasons, risk_counts, assessment = Counter(), Counter(), Counter()
    for word in sorted(old_guesses, key=sort_key):
        flags = wiki_risks[word] | boun_risks[word]
        word_sources = [name for name in names if word in src_guesses[name]]
        evidence = wr[word] | br[word]
        if not evidence:
            flags.add("missing_headword_or_inflection_metadata")
        if not evidence and flags & {"misspelling", "error", "nonstandard", "Typo=Yes", "proper_name",
                                     "proper_name_or_abbreviation", "Abbr=Yes"}:
            rejected.add(word)
        reason = answer_reason(word, old_answers, word in ordinary, counts[word], exact[word], len(genres[word]), flags)
        if reason and word not in rejected:
            answers.add(word)
            reasons[reason] += 1
        else:
            status = ("identified_risk" if flags else "no_unmarked_turkish_headword" if word not in ordinary
                      else "insufficient_boun_usage")
            assessment[status] += 1
        risk_counts.update(flags)
        rows[word] = {"sources": " | ".join(word_sources), "pos": " | ".join(sorted(wp[word] | bp[word])),
                      "forms": " | ".join(sorted(evidence)), "usage": " | ".join(sorted(usage[word])),
                      "risk": " | ".join(sorted(flags)), "boun_lemma_count": counts[word],
                      "boun_exact_count": exact[word], "boun_genres": len(genres[word]), "answer_reason": reason or ""}
    guesses = old_guesses - rejected
    assert len(rows) == previous["counts"]["guesses"] and answers <= guesses
    OUT.mkdir(parents=True, exist_ok=True)
    for name, roles, pos in (("ud-boun", br, bp), ("tr-wiktionary", wr, wp)):
        shutil.copytree(rc2.OUT / name, OUT / name, dirs_exist_ok=True)
        # This derived metadata belongs to RC3. Copied RC2 checksums remain valid.
        with gzip.open(OUT / f"{name}_harfles_metadata.jsonl.gz", "wt", encoding="utf-8") as stream:
            for word in sorted(source_words[name]):
                if 2 <= len(word) <= 15:
                    stream.write(json.dumps({"word": word, "length": len(word),
                                            "forms": sorted(roles[word]), "pos": sorted(pos[word])},
                                            ensure_ascii=False, sort_keys=True) + "\n")
    shared.prior.write_words(OUT / "sekizle_guesses.txt", guesses)
    shared.prior.write_words(OUT / "sekizle_answers.txt", answers)
    directory = OUT / "local_review"
    directory.mkdir(exist_ok=True)
    write_csv(directory / "answers.csv", answers, rows)
    write_csv(directory / "guesses_sample_300.csv", sample_guesses({w: rows[w] for w in guesses}, 300), rows)
    write_csv(directory / "guess_risks.csv", {w for w in rows if rows[w]["risk"]}, rows)
    write_csv(directory / "all_guesses_assessment.csv", rows, rows)
    notice = (
        "# OBCDLE · Sözlük kaynakları ve lisans\n\n"
        "Sözlük verisi iki kaynaktan uyarlanmıştır. CC BY-SA 4.0 koşulları uygulanır. "
        "Dağıttığınız uyarlamalarda kaynakları gösterin, değişiklikleri belirtin ve aynı lisansı koruyun.\n\n"
        "- [Lisans metni](https://creativecommons.org/licenses/by-sa/4.0/)\n"
        "- [UD Turkish BOUN atfı ve katkıda bulunanlar](ud-boun/ATTRIBUTION.md)\n"
        "- [Türkçe Wikisözlük ve Kaikki atfı](tr-wiktionary/ATTRIBUTION.md)\n"
        "- [Kelime bazında Wikisözlük sayfaları ve madde geçmişleri](tr-wiktionary/PAGE_ATTRIBUTION.tsv)\n\n"
        "OBCDLE yazımları normalleştirdi, kelime türlerini ve çekimleri ayırdı, "
        "uzunluk listeleri oluşturdu ve BOUN kullanım kanıtına göre Sekizle cevaplarını seçti.\n"
    )
    (OUT / "ATTRIBUTION.md").write_text(notice, encoding="utf-8")
    files = {"ATTRIBUTION.md", "sekizle_guesses.txt", "sekizle_answers.txt",
             "ud-boun_harfles_metadata.jsonl.gz", "tr-wiktionary_harfles_metadata.jsonl.gz"}
    digests = {name: sha(OUT / name) for name in sorted(files)}
    rc3 = {**previous["counts"], "guesses": len(guesses), "answers": len(answers)}
    write_json(OUT / "manifest.json", {"version": VERSION, "status": "candidate_not_approved",
                                     "license": "CC-BY-SA-4.0", "counts": rc3, "files": digests,
                                     "source_manifests": previous["packages"]})
    digests["manifest.json"] = sha(OUT / "manifest.json")
    (OUT / "SHA256SUMS").write_text("".join(f"{digest}  {name}\n" for name, digest in sorted(digests.items())),
                                   encoding="utf-8")
    metrics = {"rc2": previous["counts"], "rc3": rc3, "answer_reasons": reasons, "nonanswer_reasons": assessment,
               "new_answers": len(answers - old_answers), "retired_answers": len(old_answers - answers),
               "guess_risk_words": sum(bool(r["risk"]) for r in rows.values()), "guess_risk_tags": risk_counts,
               "removed_guesses": len(rejected), "circumflex_five": len(all_five - old_guesses),
               "answer_bytes": (OUT / "sekizle_answers.txt").stat().st_size,
               "guess_bytes": (OUT / "sekizle_guesses.txt").stat().st_size, "release_approved": 0}
    write_json(OUT / "local_metrics.json", metrics)
    print(json.dumps(metrics))


if __name__ == "__main__":
    build()
