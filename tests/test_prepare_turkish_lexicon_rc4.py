"""Regression tests for AI decision reconciliation and source gating."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from prepare_turkish_lexicon_rc4 import answer_candidate, consensus


class ReviewedLexiconTests(unittest.TestCase):
    def test_duplicate_review_rows_require_consensus(self):
        self.assertEqual(consensus([{"decision": "Kabul"}, {"decision": "Kabul"}]), "Kabul")
        self.assertEqual(consensus([{"decision": "Kabul"}, {"decision": "Ret"}]), "Çelişkili")

    def test_ai_acceptance_requires_verified_source_and_quality(self):
        self.assertFalse(answer_candidate("kalem", "Kabul", set(), [], True, 5, set(), False)[0])
        self.assertFalse(answer_candidate("kalem", "Kabul", set(), ["ud-boun"], True, 5,
                                          {"misspelling"}, False)[0])
        self.assertTrue(answer_candidate("kalem", "Kabul", set(), ["ud-boun"], True, 5, set(), False)[0])

    def test_uncertainty_does_not_add_an_answer(self):
        self.assertFalse(answer_candidate("kalem", "Belirsiz", {"kalem"}, ["ud-boun"],
                                          True, 5, set(), False)[0])
        self.assertTrue(answer_candidate("çünkü", "Kabul", set(), ["ud-boun"], False,
                                         5, set(), False)[0])
