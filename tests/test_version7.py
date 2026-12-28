"""Contrats de la rédaction Python. Aucune connexion ni donnée de cabinet."""
import copy
import unittest

from classement import choix_local, decision
from openai_api import Erreur
from redaction import rediger, restituer
from trame import RUBRIQUES


class Version7(unittest.TestCase):
    def setUp(self):
        self.prive = dict(name="Élodie", surname="Dupont", prenomDirect=True, accord="f")
        self.notes = [dict(id="r1", text="Élodie Dupont apprend facilement.", section="ecole", source=1),
                      dict(id="r2", text="Très bonne mémoire.", section="ecole", source=1)]
        self.actuel = "Élodie a une très bonne mémoire et apprend facilement."
        self.ids = ["r1", "r2"]
        self.appels = []

    def simuler(self, version, autre=None):
        def client(tache, consigne, payload, schema):
            self.appels.append((tache, consigne, copy.deepcopy(payload), schema))
            if tache == "style":
                return {"phrases":payload["phrases"]}
            self.assertEqual(tache, "write")
            reponse = dict(phrases=[dict(texte=version, ids=self.ids)])
            if autre is not None:
                reponse["alternative"] = [dict(texte=autre, ids=self.ids)]
            return reponse
        return client

    def test_jalons_rapportes_et_communication_observee(self):
        self.assertNotIn("langage", RUBRIQUES)
        for t in ("Premiers mots à deux ans.", "Babillage dès 6 mois.", "Langage précoce."):
            self.assertEqual(choix_local(t, 1), "developpement")
            self.assertEqual(decision("communication", "fait", t, 1)[0], "developpement")
        self.assertEqual(choix_local("En séance, utilise le pointage.", 0), "communication")

    def test_reformulation_deux_variantes_un_appel_et_un_controle(self):
        autre = "Les apprentissages de Élodie sont faciles et sa mémoire est très bonne."
        resultat = rediger("ecole", self.notes, self.prive, ia=True, actuel=self.actuel,
                           client=self.simuler(self.actuel, autre))
        self.assertEqual([x[0] for x in self.appels], ["write", "style"])
        (_, consigne, demande, schema), (_, _, controle, _) = self.appels
        self.assertIn("MODE REFORMULATION", consigne)
        self.assertIn("alternative", schema["properties"])
        self.assertEqual(demande["texte_actuel"], self.actuel)
        self.assertEqual(demande["sujet"], {"prenom": "Élodie", "pronom": "elle"})
        self.assertEqual([n["id"] for n in demande["notes"]], self.ids)
        self.assertNotIn("Dupont", str(self.appels))
        self.assertNotIn("texte_actuel", controle)
        self.assertNotIn("alternative", controle)
        self.assertEqual(controle["phrases"][0]["ids"], self.ids)
        self.assertEqual(controle["phrases"][0]["texte"], resultat["text"])
        self.assertIn("d’Élodie", resultat["text"])

    def test_deux_copies_refusees_sans_audit(self):
        with self.assertRaisesRegex(Erreur, "différente"):
            rediger("ecole", self.notes, self.prive, ia=True, actuel=self.actuel,
                    client=self.simuler(self.actuel, self.actuel.upper().rstrip(".") + "!"))
        self.assertEqual(len(self.appels), 1)

    def test_masquage_y_compris_controle(self):
        self.prive["prenomDirect"] = False
        resultat = rediger("ecole", self.notes, self.prive, ia=True,
                           client=self.simuler("Les apprentissages de [SUJET] sont faciles et sa mémoire est très bonne."))
        self.assertEqual(len(self.appels), 2)
        for _, _, donnees, _ in self.appels:
            self.assertNotIn("Élodie", str(donnees))
            self.assertEqual(donnees["sujet"], {"pronom": "elle"})
            self.assertIn("[SUJET]", donnees["notes"][0]["texte"])
        self.assertIn("d’Élodie", resultat["text"])

    def test_elisions_et_consonnes(self):
        self.assertEqual(restituer("La famille de Anne dit que Anne lit.", "Anne"),
                         "La famille d’Anne dit qu’Anne lit.")
        self.assertEqual(restituer("Le jeu de [SUJET].", "Camille"), "Le jeu de Camille.")

    def test_aucun_melange_de_sources(self):
        self.notes[0]["source"] = 0
        with self.assertRaises(Erreur):
            rediger("ecole", self.notes, self.prive, ia=True, actuel=self.actuel,
                    client=self.simuler(self.actuel))
        self.assertFalse(self.appels)
