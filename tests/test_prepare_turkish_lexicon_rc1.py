"""RC1 selection uses one annotated source and preserves separate pool criteria."""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from prepare_turkish_lexicon_rc1 import choose_boun, eligible_analysis


class ProductionLexiconTests(unittest.TestCase):
    def test_annotated_common_type_required(self):
        self.assertFalse(eligible_analysis("PROPN", "_"))
        self.assertFalse(eligible_analysis("NOUN", "Number=Sing|Typo=Yes"))
        self.assertTrue(eligible_analysis("NOUN", "Number=Plur"))

    def test_answers_are_observed_headwords_with_genre_diversity(self):
        sample = []
        for index in range(5):
            genre = "news" if index < 4 else "bio"
            sample.extend((f"# sent_id = {genre}_{index}",
                           "1\tkalem\tkalem\tNOUN\t_\tNumber=Sing\t0\troot\t_\t_",
                           "2\tKilis\tKilis\tPROPN\t_\t_\t1\tnmod\t_\t_",
                           "3\tevlere\tev\tNOUN\t_\tCase=Dat|Number=Plur\t1\tnmod\t_\t_"))
        with TemporaryDirectory() as directory:
            path = Path(directory) / "fixture.conllu"
            path.write_text("\n".join(sample), encoding="utf-8")
            raw, master, guesses, answers = choose_boun([path])
        self.assertIn("kilis", raw)
        self.assertNotIn("kilis", master)
        self.assertIn("evlere", master)
        self.assertEqual(answers, {"kalem"})
        self.assertLessEqual(answers, guesses)
