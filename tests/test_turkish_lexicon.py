import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from build_turkish_lexicon import Lexicon, classify, normalize, stratified


class LexiconTests(unittest.TestCase):
    def test_unicode_and_turkish_casing(self):
        self.assertEqual(normalize("IİŞÇĞÖÜÂÎÛ"), ("ıişçğöüâîû", None))
        self.assertEqual(normalize("I\u0307ZI\u0307N"), ("izin", None))
        self.assertEqual(normalize("hâl"), ("hâl", None))
        self.assertNotEqual(normalize("hâl"), normalize("hal"))
        self.assertEqual(normalize("ki\u200btap"), (None, "control_or_invisible"))
        self.assertEqual(normalize("ara sıra"), (None, "whitespace_or_multiword"))
        self.assertEqual(normalize("Ankara’da"), (None, "punctuation_or_symbol"))

    def test_duplicate_hunspell_is_a_single_family(self):
        lex = Lexicon()
        lex.add("hunspell-tdd", "kalem")
        lex.add("hunspell-lo", "kalem")
        category, families, _ = classify("kalem", lex.evidence["kalem"], lex)
        self.assertEqual(families, {"hunspell"})
        self.assertEqual(category, "needs_evidence")
        lex.lexical("kaikki", "kalem", "noun", "kalem", ("lemma",))
        self.assertEqual(classify("kalem", lex.evidence["kalem"], lex)[0], "corroborated")

    def test_frequency_does_not_validate_names(self):
        lex = Lexicon()
        lex.lexical("morph", "Ankara", "proper")
        lex.freq("shiberu", "Ankara", 200)
        self.assertEqual(classify("ankara", lex.evidence["ankara"], lex)[0], "restricted_type")

    def test_fixed_seed_samples(self):
        rows = [
            {"word": str(index), "length": 5, "status": "corroborated", "shiberu_per_million": index}
            for index in range(1, 35)
        ]
        first = stratified(rows, 10)
        self.assertEqual(first, stratified(rows, 10))
        self.assertEqual(len({item["word"] for item in first}), 10)


if __name__ == "__main__":
    unittest.main()
