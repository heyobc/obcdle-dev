"""Focused regressions for expansion confidence and answer selection."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build_turkish_lexicon import Evidence
from expand_turkish_lexicon import answer_reason, decide


class ExpansionTests(unittest.TestCase):
    def test_typed_single_source_headword_can_be_recovered(self):
        entry = Evidence(pos={"noun"}, strong={"morph"}, headword_sources={"morph"})
        self.assertEqual(decide(entry, set(), {"morph"}, 0, 0)[0], "A")

    def test_frequency_without_lexical_evidence_is_not_enough(self):
        self.assertEqual(decide(None, set(), set(), 0, 2000)[0], "C")

    def test_explicit_misspelling_needs_an_ordinary_sense(self):
        entry = Evidence(pos={"noun"}, strong={"kaikki", "morph"}, headword_sources={"morph"})
        self.assertEqual(decide(entry, {"misspelling"}, entry.strong, 0, 10)[0], "D")
        flags = {"misspelling", "ordinary_sense"}
        self.assertEqual(decide(entry, flags, entry.strong, 0, 10)[0], "A")
        self.assertIsNone(answer_reason(entry, flags, 10, entry.strong, 0, 10))

    def test_attested_inflection_can_be_guess_and_answer(self):
        entry = Evidence(pos={"verb"}, strong={"kaikki"}, forms={"inflected"})
        flags = {"ordinary_sense"}
        self.assertEqual(decide(entry, flags, entry.strong, 2, 5)[0], "A")
        self.assertEqual(decide(entry, flags, entry.strong, 0, 0)[0], "B")
        self.assertIsNotNone(answer_reason(entry, flags, 5, entry.strong, 2, 5))
        self.assertIsNone(answer_reason(entry, flags | {"dialectal"}, 5, entry.strong, 2, 5))

    def test_news_and_subtitles_support_an_unmarked_headword_without_shiberu(self):
        entry = Evidence(pos={"noun"}, strong={"kaikki"}, headword_sources={"kaikki"})
        flags = {"ordinary_sense", "unmarked_headword"}
        self.assertEqual(answer_reason(entry, flags, None, entry.strong, 0, 15, 1),
                         "headword_attested_in_news_and_subtitles")
        self.assertIsNone(answer_reason(entry, flags, None, entry.strong, 0, 15))


if __name__ == "__main__":
    unittest.main()
