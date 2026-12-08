
import csv

from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent

REVIEW_FILE = (
    ROOT
    / "data/processed/expanded_puzzle_review.csv"
)


APPROVED_CHAINS = {
    "easy": [
        "açık ara sıra dışı",
        "alışveriş merkezi yönetim kurulu",
        "ikinci el ele almak",
        "başa baş aşağı yukarı",
        "doğum günü geçmiş olsun",
        "özel ders kitabı okumak",
        "kişiye özel güvenlik görevlisi",
        "sabaha karşı oy vermek",
        "ince çizgi film müziği",
    ],

    "medium": [
        "çeyrek altın madeni para cezası",
        "sil baştan başa baş ağrısı",
        "ulu orta şekerli kahve makinesi",
        "kişiye özel kalem ucu ucuna",
        "ön kayıt kabul günü geçmiş",
    ],

    "hard": [
        "ileri geri vites kolu uzun vadeli",
        "limon tuzu kuru boya kutusu kapağı",
        "kaya tuzu kuru yük treni kaçırmak",
        "ilk çeyrek altın madeni para birimi",
        "ağzı sıkı denetim kurulu düzen kurmak",
        "atık su altı üstü kapalı oturum",
    ]
}


def main():

    targets = {
        (difficulty, " -> ".join(chain.split()))
        for difficulty, chains in APPROVED_CHAINS.items()
        for chain in chains
    }

    with REVIEW_FILE.open(
        encoding="utf-8-sig",
        newline=""
    ) as file:

        reader = csv.DictReader(
            file,
            delimiter=";"
        )

        fields = reader.fieldnames
        rows = list(reader)

    active_puzzles = {
        (row["difficulty"], row["chain"])
        for row in rows
        if row["active"] == "yes"
    }

    missing = targets - active_puzzles

    if missing:

        print("Missing puzzles:")

        for difficulty, chain in sorted(missing):
            print(difficulty, chain)

        raise RuntimeError(
            "Some selected puzzles were not found."
        )

    approved_count = 0
    skipped = 0

    for row in rows:

        key = (
            row["difficulty"],
            row["chain"]
        )

        if row["active"] != "yes":
            continue

        if key not in targets:
            continue

        # Never override a rejected puzzle.
        if row["status"] == "rejected":
            skipped += 1
            continue

        row["status"] = "approved"
        approved_count += 1

        print(
            f'APPROVED [{row["difficulty"]}]: '
            f'{row["chain"]}'
        )

    temporary_file = REVIEW_FILE.with_suffix(
        ".tmp"
    )

    with temporary_file.open(
        "w",
        encoding="utf-8-sig",
        newline=""
    ) as file:

        writer = csv.DictWriter(
            file,
            fieldnames=fields,
            delimiter=";"
        )

        writer.writeheader()
        writer.writerows(rows)

    temporary_file.replace(REVIEW_FILE)

    counts = Counter(
        row["difficulty"]
        for row in rows
        if row["status"] == "approved"
        and row["active"] == "yes"
    )

    print("\n===== APPROVAL SUMMARY =====")

    print("Selected puzzles approved:", approved_count)
    print("Previously rejected skipped:", skipped)

    for difficulty in ["easy", "medium", "hard"]:

        print(
            difficulty,
            counts[difficulty]
        )

    print("Total approved:", sum(counts.values()))

    print("\nInitial puzzle approval completed!")


if __name__ == "__main__":
    main()
