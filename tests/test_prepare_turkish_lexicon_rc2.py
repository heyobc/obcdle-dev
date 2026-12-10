"""Wiktionary entry and license-provenance filters."""
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from prepare_turkish_lexicon_rc2 import classify, scan


class MultiSourceLexiconTests(unittest.TestCase):
    def test_import_and_non_turkish_records_are_excluded(self):
        entry = {"word": "kalem", "pos": "noun", "lang_code": "tr", "senses": [{"glosses": ["pen"]}]}
        self.assertIsNone(classify({**entry, "lang_code": "en"}))
        self.assertIsNone(classify({**entry, "source": "External dictionaries"}))
        self.assertFalse(classify({**entry, "senses": [{"glosses": ["pen"], "tags": ["misspelling"]}]})[2])

    def test_inflection_requires_same_edition_lemma(self):
        def noun(word, sense):
            return {"word": word, "pos": "noun", "lang_code": "tr", "senses": [sense]}

        rows = [
            noun("kalem", {"glosses": ["pen"], "tags": ["regional"]}),
            noun("kalemi", {"form_of": [{"word": "kalem"}], "tags": ["form-of"]}),
            noun("defteri", {"form_of": [{"word": "defter"}], "tags": ["form-of"]}),
        ]
        with TemporaryDirectory() as directory:
            path = Path(directory) / "entries.jsonl"
            path.write_text("\n".join(map(json.dumps, rows)), encoding="utf-8")
            heads, ordinary, forms, pages, _ = scan(path, "tr")
        self.assertEqual(heads, {"kalem"})
        self.assertEqual(ordinary, set())
        self.assertEqual(forms, {"kalemi": {"kalem"}})
        self.assertEqual(pages["kalemi"], {"https://tr.wiktionary.org/wiki/kalemi"})

    def test_turkish_template_gloss_is_not_a_definition(self):
        entry = {"word": "kalemler", "pos": "noun", "lang_code": "tr",
                 "categories": ["Türkçe çekimli adlar"],
                 "senses": [{"glosses": ["kalem sözcüğünün yalın çoğul çekimi"]}]}
        self.assertEqual(classify(entry)[2:], (False, False, {"kalem"}))
