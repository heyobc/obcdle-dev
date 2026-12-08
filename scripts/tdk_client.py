
import json
import time

from collections import Counter
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError, URLError

from score_relations import (
    normalize_turkish,
    is_valid_word,
    load_json
)


# ==========================================
# CONFIGURATION
# ==========================================

TDK_API_URL = "https://sozluk.gov.tr/gts"

TEST_WORDS = [
    "kalem",
    "göz",
    "el",
    "baş",
    "su",
    "yol",
    "çizgi",
    "kart"
]

REQUEST_TIMEOUT = 15
REQUEST_DELAY = 3

MAX_REQUESTS = 8


# ==========================================
# TDK CLIENT
# ==========================================

class TDKClient:

    def __init__(self):

        self.cache = {}
        self.request_count = 0
        self.last_request = 0

    def lookup(self, word):

        word = normalize_turkish(word)

        if word in self.cache:
            return self.cache[word]

        if self.request_count >= MAX_REQUESTS:

            raise RuntimeError(
                "Prototype request limit reached."
            )

        elapsed = time.monotonic() - self.last_request

        if elapsed < REQUEST_DELAY:
            time.sleep(
                REQUEST_DELAY - elapsed
            )

        url = TDK_API_URL + "?" + urlencode({
            "ara": word
        })

        request = Request(
            url,
            headers={
                "User-Agent": "OBCDLE-Prototype/0.1",
                "Accept": "application/json"
            }
        )

        self.request_count += 1

        try:

            self.last_request = time.monotonic()

            with urlopen(
                request,
                timeout=REQUEST_TIMEOUT
            ) as response:

                raw = response.read().decode(
                    "utf-8-sig"
                )

            data = json.loads(raw)

        except HTTPError as error:

            raise RuntimeError(
                f"TDK HTTP error: {error.code}"
            ) from error

        except URLError as error:

            raise RuntimeError(
                f"Connection error: {error.reason}"
            ) from error

        except json.JSONDecodeError as error:

            raise RuntimeError(
                "TDK returned a non-JSON response."
            ) from error

        if isinstance(data, dict):

            if "error" in data:

                self.cache[word] = []

                return []

            raise RuntimeError(
                "Unexpected TDK response format."
            )

        if not isinstance(data, list):

            raise RuntimeError(
                "Unexpected TDK response format."
            )

        entries = [
            item
            for item in data
            if isinstance(item, dict)
            and "madde" in item
        ]

        self.cache[word] = entries

        return entries


# ==========================================
# WORD INFORMATION
# ==========================================

def extract_word_information(entries):

    headwords = set()
    word_types = set()
    proper_name_flags = set()

    for entry in entries:

        headword = entry.get("madde")

        if isinstance(headword, str):

            headwords.add(
                normalize_turkish(headword)
            )

        flag = str(
            entry.get("ozel_mi", "")
        )

        if flag in {"0", "1"}:

            proper_name_flags.add(flag)

        for meaning in (
            entry.get("anlamlarListe") or []
        ):

            for feature in (
                meaning.get("ozelliklerListe") or []
            ):

                if str(feature.get("tur")) != "3":
                    continue

                name = feature.get("tam_adi")

                if name:

                    word_types.add(name)

    if proper_name_flags == {"1"}:

        proper_name = True

    elif proper_name_flags == {"0"}:

        proper_name = False

    else:

        proper_name = None

    return {
        "found": bool(entries),
        "entry_count": len(entries),
        "headwords": sorted(headwords),
        "word_types": sorted(word_types),
        "proper_name": proper_name
    }


# ==========================================
# COMPOUND EXTRACTION
# ==========================================

def extract_compounds(entries):

    compounds = set()

    for entry in entries:

        raw = entry.get("birlesikler")

        if not isinstance(raw, str):
            continue

        for phrase in raw.split(","):

            normalized = normalize_turkish(
                phrase
            )

            if normalized:

                compounds.add(normalized)

    return sorted(compounds)


# ==========================================
# RELATION EXTRACTION
# ==========================================

def extract_relations(compounds):

    relations = set()

    rejected = Counter()

    for phrase in compounds:

        words = phrase.split()

        # Only complete two-word expressions.
        if len(words) != 2:

            rejected["not_two_words"] += 1

            continue

        first, second = words

        if not (
            is_valid_word(first)
            and is_valid_word(second)
        ):

            rejected["invalid_word"] += 1

            continue

        if not (
            2 <= len(first) <= 12
            and 2 <= len(second) <= 12
        ):

            rejected["invalid_length"] += 1

            continue

        if first == second:

            rejected["repeated_word"] += 1

            continue

        relations.add(
            (first, second)
        )

    return relations, rejected


# ==========================================
# EXISTING GRAPH COMPARISON
# ==========================================

def load_existing_relations():

    records = load_json(
        "expanded_relation_scores.json"
    )

    return {
        (row["first"], row["second"]): row
        for row in records
    }


# ==========================================
# OFFLINE TESTS
# ==========================================

def test_extractors():

    example = [{
        "madde": "kalem",
        "ozel_mi": "0",

        "birlesikler": (
            "dolma kalem, "
            "kalem kutusu, "
            "kalemtıraş, "
            "kalem kalem, "
            "çok uzun ifade"
        ),

        "anlamlarListe": [
            {
                "ozelliklerListe": [
                    {
                        "tur": "3",
                        "tam_adi": "isim"
                    }
                ]
            }
        ]
    }]

    info = extract_word_information(example)

    compounds = extract_compounds(example)

    relations, rejected = extract_relations(
        compounds
    )

    assert info["found"] is True

    assert info["proper_name"] is False

    assert info["word_types"] == ["isim"]

    assert ("dolma", "kalem") in relations

    assert ("kalem", "kutusu") in relations

    assert ("kalem", "kalem") not in relations

    assert len(relations) == 2

    assert rejected["not_two_words"] == 2

    assert rejected["repeated_word"] == 1

    print("TDK extractor tests: PASSED")


# ==========================================
# MAIN
# ==========================================

def main():

    test_extractors()

    existing = load_existing_relations()

    client = TDKClient()

    statistics = Counter()

    all_relations = set()

    print("\n===== TDK CLIENT PROTOTYPE =====")

    print(
        "Existing relation records:",
        len(existing)
    )

    print(
        "Test vocabulary:",
        len(TEST_WORDS)
    )

    for word in TEST_WORDS:

        print(f"\n===== {word.upper()} =====")

        try:

            entries = client.lookup(word)

        except (
            RuntimeError,
            TimeoutError
        ) as error:

            print("Request failed:", error)

            statistics["failed_requests"] += 1

            print(
                "Stopping prototype requests."
            )

            break

        info = extract_word_information(
            entries
        )

        if not info["found"]:

            print("Dictionary entry not found.")

            statistics["not_found"] += 1

            continue

        statistics["found_words"] += 1

        print("Found:", info["found"])

        print(
            "Dictionary entries:",
            info["entry_count"]
        )

        print(
            "Word types:",
            info["word_types"]
        )

        print(
            "Proper name:",
            info["proper_name"]
        )

        compounds = extract_compounds(
            entries
        )

        relations, rejected = extract_relations(
            compounds
        )

        all_relations.update(relations)

        statistics["compound_occurrences"] += (
            len(compounds)
        )

        statistics.update(rejected)

        known = {
            pair
            for pair in relations
            if pair in existing
        }

        novel = relations - known

        print("Compounds found:", len(compounds))

        print("Valid relations:", len(relations))

        print("Already known:", len(known))

        print("New relation candidates:", len(novel))

        print("\nSample new relations:")

        for first, second in sorted(novel)[:5]:

            print(f"{first} -> {second}")

    known_relations = {
        pair
        for pair in all_relations
        if pair in existing
    }

    novel_relations = (
        all_relations - known_relations
    )

    known_statuses = Counter(
        existing[pair]["status"]
        for pair in known_relations
    )

    print("\n===== FINAL REPORT =====")

    print(
        "Requests sent:",
        client.request_count
    )

    print(
        "Words found:",
        statistics["found_words"]
    )

    print(
        "Unique extracted relations:",
        len(all_relations)
    )

    print(
        "Existing relations matched:",
        len(known_relations)
    )

    print(
        "New relation candidates:",
        len(novel_relations)
    )

    print(
        "Existing relation statuses:",
        dict(known_statuses)
    )

    print(
        "Other statistics:",
        dict(statistics)
    )

    print("\nTDK prototype completed.")

    print(
        "No dictionary data was saved "
        "or added to the game graph."
    )


if __name__ == "__main__":
    main()
