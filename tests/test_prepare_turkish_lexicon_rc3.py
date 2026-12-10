"""Answer evidence and stable cross-category review sampling."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from prepare_turkish_lexicon_rc3 import answer_reason, sample_guesses


class OptimizedLexiconTests(unittest.TestCase):
    def test_lemma_observations_can_support_a_headword(self):
        self.assertEqual(answer_reason("kalem", set(), True, 5, 0, 2, set()),
                         "common_headword_with_repeated_inflected_usage")
        self.assertIsNone(answer_reason("kalem", set(), True, 5, 0, 1, set()))
        self.assertIsNone(answer_reason("kalem", set(), False, 5, 0, 2, set()))

    def test_repeated_exact_form_is_independent_of_genre(self):
        self.assertEqual(answer_reason("kalem", set(), True, 2, 2, 1, set()),
                         "repeated_exact_common_headword")
        self.assertIsNone(answer_reason("kalem", {"kalem"}, True, 10, 8, 4, {"misspelling"}))
        self.assertEqual(answer_reason("kalem", set(), True, 2, 1, 1, set()),
                         "common_headword_with_exact_and_lemma_usage")
        self.assertEqual(answer_reason("kalem", {"kalem"}, True, 4, 2, 2, {"proper_name"}),
                         "rc2_retained")

    def test_fixed_sample_spans_distinct_categories(self):
        rows = {
            "kalem": {"pos": "noun", "forms": "headword", "usage": "", "risk": ""},
            "koşar": {"pos": "verb", "forms": "inflected", "usage": "", "risk": ""},
            "kapak": {"pos": "noun", "forms": "headword", "usage": "", "risk": ""},
        }
        selected = sample_guesses(rows, 2)
        self.assertIn("koşar", selected)
        self.assertEqual(len(set(selected)), 2)
        self.assertEqual(selected, sample_guesses(dict(reversed(list(rows.items()))), 2))
