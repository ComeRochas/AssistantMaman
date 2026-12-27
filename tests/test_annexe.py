"""Contrôles du plan, des sources corrigées et de la dernière page du cabinet."""
import io
import json
from pathlib import Path
import unittest
from xml.etree import ElementTree as ET
import zipfile

from annexe import ANNEXE, gabarits, sans_annexe
from classement import TRI, TRI_SEANCES, decouper
from trame import PLAN, RUBRIQUES, ANAMNESE
from redaction import verifier_origine
from openai_api import Erreur
from word import W, docx, CABINET


class PlanEtAnnexe(unittest.TestCase):
    def test_schemas(self):
        for sch, inclus in [(TRI, True), (TRI_SEANCES, False)]:
            ids = sch["properties"]["extraits"]["items"]["properties"]["rubrique"]["enum"]
            self.assertTrue({"principes", "epreuves"}.isdisjoint(ids))
            self.assertEqual(set(ids) - {"revoir"}, set(RUBRIQUES) - (set() if inclus else ANAMNESE))
        groupes = {r["id"]: g["label"] for g in PLAN for r in g["items"]}
        self.assertEqual(groupes["posture"], "Motricité globale")
        self.assertEqual(groupes["soutien"], "Tonus")

    def test_origine_corrigee(self):
        texte = "Sommeil paisible."
        bloc = "Repas simples.\n• " + texte
        verifier_origine("sommeil", [dict(text=texte, source=1)], bloc)
        for src, citation in [(0, texte), (5, texte), (1, "Ancienne note.")]:
            with self.assertRaises(Erreur):
                verifier_origine("sommeil", [dict(text=citation, source=src)], bloc)

    def test_copie_navigateur(self):
        fichier = Path(__file__).resolve().parents[1] / "static" / "annexe.js"
        js = fichier.read_text(encoding="utf-8").split("export const annexeFixe=", 1)[1]
        self.assertEqual(json.JSONDecoder().raw_decode(js)[0], ANNEXE)
        self.assertEqual(len(ANNEXE["tests"]), 13)

    def test_exclusion_des_deux_annexes_uniquement_si_completes(self):
        for a in gabarits():
            texte = "Donnée de séance.\n" + a.replace(" ", "\n  ")
            self.assertEqual(sans_annexe(texte), "Donnée de séance.")
            for documents in [True, False]:
                u = decouper([texte,"","","",""], documents)
                self.assertEqual([x["text"] for x in u], ["Donnée de séance."])
            self.assertEqual(sans_annexe(texte + " Suite"), texte + " Suite")
            self.assertEqual(sans_annexe(texte[:-2]), texte[:-2])

    def test_word_section_unique_apres_signature(self):
        for signature in ("", "Signature fictive"):
            data = docx(dict(signature=signature), dict(fond="Tonus.", posture="Appui.", principes="Ancienne notice."))
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                self.assertIsNone(z.testzip())
                doc = ET.fromstring(z.read("word/document.xml"))
                self.assertIn("word/footer2.xml", z.namelist())
            ns = {"w": W}
            self.assertEqual(len(doc.findall(".//w:sectPr", ns)), 2)
            lignes = [p.text for p in doc.findall(".//w:t", ns)]
            titre = ANNEXE["titre"]
            self.assertEqual(lignes.count(titre), 1)
            self.assertLess(lignes.index("Tonus."), lignes.index("Appui."))
            self.assertLess(lignes.index("Appui."), lignes.index(titre))
            self.assertNotIn("Ancienne notice.", lignes)
            for partie in CABINET.get("signature",signature).splitlines():
                self.assertLess(lignes.index(partie), lignes.index(titre))
            self.assertEqual(" ".join(lignes[lignes.index(titre):]), next(gabarits()))
            self.assertGreaterEqual(len(doc.findall(".//w:rFonts[@w:ascii='Calibri']", ns)), 17)
