#!/usr/bin/env python3
"""python3 tests/test_scenes.py"""
import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / "outils"))
import scenes  # noqa: E402

EXEMPLE = RACINE / "projets" / "exemple-fictif"
STYLE = "---\nstatut: {}\nmoteur: code\n---\n\n# Style\nTRAIT-TEMOIN\n"


class Controle(unittest.TestCase):
    def setUp(self):
        self.faits = json.loads((EXEMPLE / "faits.json").read_text(encoding="utf-8"))
        self.plan = json.loads((EXEMPLE / "scenes.json").read_text(encoding="utf-8"))

    def refuse(self, morceau):
        err, _ = scenes.controler(self.faits, self.plan)
        self.assertTrue(any(morceau in e for e in err), err)

    def test_exemple_valide(self):
        self.assertEqual(scenes.controler(self.faits, self.plan)[0], [])

    def test_references_inconnues(self):
        s = self.plan["scenes"][0]
        s["lieu"], s["personnages"], s["faits"] = "lune", ["zorro"], ["F99"]
        for m in ("lieu inconnu", "personnage inconnu", "fait inconnu"):
            self.refuse(m)

    def test_narration_trop_longue(self):
        self.plan["scenes"][0]["narration"] = "mot " * 60
        self.refuse("narration trop longue")

    def test_scene_sans_bascule(self):
        self.plan["scenes"][0]["valeur"] = ["Calme", "calme."]
        self.refuse("rien ne bascule")

    def test_duree_totale(self):
        self.plan["film"]["duree_cible"] = 90
        self.refuse("durée totale")

    def test_durees_invalides(self):
        for d in (None, "6", 0, -2, True):
            self.plan["scenes"][0]["duree"] = d
            self.refuse("duree doit être")

    def test_nom_reel_accents_et_casse(self):
        self.faits["noms_reels"] = ["Hélène Dupré"]
        cle = next(iter(self.plan["personnages"]))
        self.plan["personnages"][cle] += " HELENE  DUPRE"
        self.refuse("nom réel")

    def test_nom_reel_pas_dans_un_autre_mot(self):
        self.faits["noms_reels"] = ["Gar"]
        self.assertEqual(scenes.controler(self.faits, self.plan)[0], [])

    def test_invention_exige_mention(self):
        self.plan["film"]["mention"] = ""
        self.refuse("mention obligatoire")

    def test_source_et_statut(self):
        self.faits["faits"][0].update(source="", statut="rumeur")
        self.refuse("source manquante")
        self.refuse("statut à choisir")

    def test_allegue_signale(self):
        self.faits["faits"][0]["statut"] = "allegue"
        self.assertTrue(any("allégué" in a for a in scenes.controler(self.faits, self.plan)[1]))

    def test_personnage_suivi(self):
        self.plan["film"]["personnage_suivi"] = "inconnu"
        self.refuse("personnage_suivi")

    def test_couleur_hors_style(self):
        self.plan["scenes"][0]["action"] += " Une veste dorée."
        self.assertTrue(any("doree" in a for a in scenes.controler(self.faits, self.plan)[1]))

    def test_plan_vide(self):
        self.plan = {}
        self.refuse("aucune scène")


class Export(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.r = Path(t.name)
        self.d = self.r / "projets" / "film"
        self.d.mkdir(parents=True)
        for n in ("faits.json", "scenes.json"):
            (self.d / n).write_bytes((EXEMPLE / n).read_bytes())

    def style(self, statut):
        (self.r / "style.md").write_text(STYLE.format(statut), encoding="utf-8")

    def lance(self, *a):
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()) as e:
            return scenes.main(list(a), self.r), e.getvalue()

    def test_refus_sans_style(self):
        self.style("a-definir")
        code, e = self.lance("moteur", "film")
        self.assertEqual(code, 1)
        self.assertIn("style", e)
        self.assertFalse((self.d / "moteur").exists())

    def test_brouillon_marque(self):
        self.style("a-definir")
        self.assertEqual(self.lance("moteur", "film", "--brouillon")[0], 0)
        t = (self.d / "moteur/instructions.md").read_text(encoding="utf-8")
        self.assertIn("BROUILLON", t)
        self.assertNotIn("TRAIT-TEMOIN", t)

    def test_export_complet(self):
        self.style("defini")
        self.assertEqual(self.lance("moteur", "film")[0], 0)
        plan = json.loads((self.d / "scenes.json").read_text(encoding="utf-8"))
        t = (self.d / "moteur/instructions.md").read_text(encoding="utf-8")
        self.assertIn("TRAIT-TEMOIN", t)
        self.assertNotIn("BROUILLON", t)
        self.assertIn("Personnage horloger (ROUGE #FF0000, suivi)", t)
        self.assertIn("Personnage cheffe (BLANC #FFFFFF)", t)
        self.assertEqual(t.count("(ROUGE"), 3)
        self.assertIn(plan["lieux"]["hall"], (self.d / "moteur/decors.md").read_text(encoding="utf-8"))
        for s in plan["scenes"]:
            self.assertIn(s["instructions"], t)
        n = json.loads((self.d / "moteur/narration.json").read_text(encoding="utf-8"))
        self.assertEqual([x["text"] for x in n["lines"]],
                         [s["narration"] for s in plan["scenes"] if s["narration"]])

    def test_export_refuse_scenes_invalides(self):
        self.style("defini")
        p = json.loads((self.d / "scenes.json").read_text(encoding="utf-8"))
        p["scenes"][0]["duree"] = 0
        scenes.ecrire_json(self.d / "scenes.json", p)
        self.assertEqual(self.lance("moteur", "film")[0], 1)

    def test_nouveau_sans_ecraser(self):
        self.assertEqual(self.lance("nouveau", "essai")[0], 0)
        self.assertEqual(self.lance("nouveau", "essai")[0], 1)
        self.assertEqual(self.lance("nouveau", "../dehors")[0], 1)
        self.assertEqual(self.lance("verifier", "essai")[0], 1)

    def test_json_casse(self):
        (self.d / "scenes.json").write_text("{", encoding="utf-8")
        code, e = self.lance("verifier", "film")
        self.assertEqual(code, 1)
        self.assertIn("illisible", e)


if __name__ == "__main__":
    unittest.main()
