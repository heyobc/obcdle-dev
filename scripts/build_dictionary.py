
import json
import re
import hashlib
import unicodedata
import xml.etree.ElementTree as ET

from pathlib import Path
from collections import Counter


ROOT = Path(__file__).resolve().parent.parent
INPUT = ROOT / "data/raw/kenet.xml"
OUTPUT = ROOT / "data/processed"

TURKISH_ALPHABET = "abcçdefgğhıijklmnoöprsştuüvyz"
WORD_PATTERN = re.compile(f"[{TURKISH_ALPHABET}]+")


def normalize_turkish(text):
    text = unicodedata.normalize("NFC", text)
    text = text.translate(str.maketrans({"I": "ı", "İ": "i"}))
    text = text.lower()
    return " ".join(text.split())


def is_valid_word(word):
    return bool(WORD_PATTERN.fullmatch(word))


def save_json(filename, data):
    path = OUTPUT / filename

    with path.open("w", encoding="utf-8") as file:
        json.dump(data, file, ensure_ascii=False, indent=2)


def build_dictionary():
    OUTPUT.mkdir(parents=True, exist_ok=True)

    print("Reading KeNet XML...")

    root = ET.parse(INPUT).getroot()

    words = set()
    phrases = set()
    pair_candidates = set()

    stats = Counter()

    for lemma in root.iter("Lemma"):
        stats["total_lemmas"] += 1

        raw_word = lemma.get("writtenForm", "")
        word = normalize_turkish(raw_word)

        if not word:
            stats["empty_entries"] += 1
            continue

        tokens = word.split()

        if not all(is_valid_word(token) for token in tokens):
            stats["invalid_entries"] += 1
            continue

        if len(tokens) == 1:
            words.add(word)
            stats["single_word_entries"] += 1

        else:
            phrases.add(word)
            stats["phrase_entries"] += 1

            if len(tokens) == 2 and tokens[0] != tokens[1]:
                pair_candidates.add(tuple(tokens))

    words = sorted(words)
    phrases = sorted(phrases)
    pair_candidates = sorted(pair_candidates)

    words_5 = [
        word for word in words
        if len(word) == 5
    ]

    length_distribution = Counter(
        len(word) for word in words
    )

    report = {
        "source": "Turkish WordNet KeNet",
        "source_sha256": hashlib.sha256(
            INPUT.read_bytes()
        ).hexdigest(),
        "total_lemmas": stats["total_lemmas"],
        "empty_entries": stats["empty_entries"],
        "invalid_entries": stats["invalid_entries"],
        "unique_words": len(words),
        "unique_five_letter_words": len(words_5),
        "unique_phrases": len(phrases),
        "two_word_pair_candidates": len(pair_candidates),
        "duplicate_word_entries": (
            stats["single_word_entries"] - len(words)
        ),
        "word_length_distribution": dict(
            sorted(length_distribution.items())
        )
    }

    save_json("words.json", words)
    save_json("words_5.json", words_5)
    save_json("phrases.json", phrases)
    save_json("pair_candidates.json", pair_candidates)
    save_json("dataset_report.json", report)

    print("\n===== OBCDLE DATASET REPORT =====")

    for key, value in report.items():
        print(f"{key}: {value}")

    print("\nSample words:", words[:15])
    print("Sample 5-letter words:", words_5[:15])
    print("Sample phrases:", phrases[:10])
    print("Sample pairs:", pair_candidates[:10])

    print("\nDictionary successfully generated!")


if __name__ == "__main__":
    build_dictionary()
