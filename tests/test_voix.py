"""python3 tests/test_voix.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "outils"))
from voix import sous_titres


def dits(*mots):
    return [{"mot": m, "t": i * 0.4, "fin": i * 0.4 + 0.35} for i, m in enumerate(mots)]


class SousTitres(unittest.TestCase):
    def test_garde_tout_le_texte(self):
        texte = "Qui est-ce ? Il l'avait réparée pendant quarante ans."
        g = sous_titres(texte, dits("Qui", "est", "ce", "Il", "l'avait", "réparée", "pendant", "quarante", "ans"))
        self.assertEqual(" ".join(x["texte"] for x in g).replace("\u00a0", " "), texte)

    def test_nombres_regroupes_par_la_voix(self):
        g = sous_titres("16 h 10. Plus de 1 750 signalements. 3 % ici.",
                        dits("16 h 10", "Plus", "de", "1 750 signalements", "3 %", "ici"))
        self.assertEqual([x["texte"].replace("\u00a0", " ") for x in g], ["16 h 10.", "Plus de 1 750 signalements.", "3 % ici."])
        self.assertAlmostEqual(g[1]["t"], 0.4)

    def test_refuse_un_texte_different(self):
        with self.assertRaises(ValueError):
            sous_titres("un deux trois", dits("un", "deux"))
        with self.assertRaises(ValueError):
            sous_titres("un deux", dits("un", "deux", "trois"))

    def test_ordre_sans_chevauchement(self):
        g = sous_titres("un deux trois quatre cinq six sept huit neuf dix", dits(*"un deux trois quatre cinq six sept huit neuf dix".split()))
        self.assertGreater(len(g), 1)
        for a, b in zip(g, g[1:]):
            self.assertLessEqual(a["fin"], b["t"])

    def test_coupe_a_la_fin_de_phrase(self):
        self.assertEqual([x["texte"] for x in sous_titres("Jamais. Rien.", dits("Jamais", "Rien"))], ["Jamais.", "Rien."])


if __name__ == "__main__":
    unittest.main()
