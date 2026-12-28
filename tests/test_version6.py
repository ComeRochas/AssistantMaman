import json
import unittest
from redaction import rediger
from trame import MANUEL, RUBRIQUES

class TestRedaction(unittest.TestCase):
    def test_les_six_anciennes_rubriques_sont_retires(self):
        sections = [k for k in RUBRIQUES if k.startswith('retenir_')]
        self.assertEqual(sections, [])
        self.assertNotIn("reflexes", RUBRIQUES)
        self.assertIn("synthese", MANUEL)
        def simule(tache, consigne, entree, schema):
            self.assertNotIn("Camille",json.dumps(entree))
            if tache=="style":
                self.assertEqual(entree["phrases"][0]["texte"],"[SUJET] réussit.")
                return dict(phrases=entree["phrases"])
            return dict(phrases=[dict(texte="D’après les éléments recueillis, [SUJET] réussit.",ids=["r1"])])
        for k in ["fond","dessin","dynamique","graphisme","espace","temps"]:
            obs=dict(section=k,id="r1",source=5,text="Camille réussit.")
            res=rediger(k,[obs],{"name":"Camille"},ia=True,client=simule)
            self.assertEqual(res["text"],"Camille réussit.")
