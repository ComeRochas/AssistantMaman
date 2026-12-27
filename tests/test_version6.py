import json
import unittest
from redaction import rediger
from trame import MANUEL, RUBRIQUES

class TestRedaction(unittest.TestCase):
    def test_six_conclusions_sans_prenom_transmis(self):
        sections = [k for k in RUBRIQUES if k.startswith('retenir_')]
        self.assertEqual(len(sections), 6)
        self.assertIn('synthese', MANUEL)
        def simule(tache, consigne, entree, schema):
            self.assertNotIn('Camille',json.dumps(entree))
            self.assertIn('[SUJET]',consigne)
            if tache=='audit':
                self.assertEqual(entree['phrases'][0]['texte'],'[SUJET] réussit.')
                return {'ecarts':[]}
            self.assertIn('aucune nouvelle conclusion',consigne)
            return {'phrases':[{'texte':"D'après les éléments recueillis, [SUJET] réussit.",'ids':['r1']}]}
        for k in sections:
            obs=dict(section=k,id='r1',source=5,text='Camille réussit.')
            resultat=rediger(k,[obs],{'name':'Camille'},ia=True,client=simule)
            self.assertEqual(resultat['text'],'Camille réussit.')
            self.assertEqual(resultat['mode'],'ia')
