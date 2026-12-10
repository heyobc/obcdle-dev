"""Regression tests for shared lexicon recovery decisions."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build_shared_turkish_lexicon import recovery_reason


class SharedLexiconTests(unittest.TestCase):
    def record(self, **fields):
        record = dict(word="binit", confidence="B", flags=["foreign"], pos=["noun"],
                      forms=["lemma"], families=["morph"], lemmas=["binit"],
                      frequencywords_count=0, boun_observations=0, leipzig_count=0,
                      reason="foreign_homograph_needs_turkish_evidence")
        record.update(fields)
        return record

    def test_foreign_homograph_does_not_override_turkish_headword(self):
        self.assertEqual(recovery_reason(self.record(), ["morph"]), "typed_morph_headword")
        self.assertIsNone(recovery_reason(self.record(), []))

    def test_restricted_type_and_spelling_signals_still_need_common_sense(self):
        self.assertIsNone(recovery_reason(self.record(pos=["noun", "name"]), ["morph"]))
        self.assertIsNone(recovery_reason(self.record(flags=["misspelling"]), ["morph"]))
        self.assertIsNone(recovery_reason(self.record(confidence="D"), ["morph"]))

    def test_inflection_needs_distinct_lemma_and_usage(self):
        record = self.record(word="biner", forms=["inflected"], lemmas=["binmek"],
                             flags=["ordinary_sense"], boun_observations=2)
        self.assertEqual(recovery_reason(record, []), "independently_attested_inflection")
        self.assertIsNone(recovery_reason({**record, "boun_observations": 1}, []))
