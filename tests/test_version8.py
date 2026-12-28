import copy
import unittest
from conclusions import EXEMPLES, conclure, preparer_fin, selection
from openai_api import Erreur, request_payload
from classement import preparer


class BilanFinal(unittest.TestCase):
    def setUp(self):
        self.p = dict(task="analyse",confirmed=True,relu=True,sujet={"prenom":"Nina","age":"7 ans","nom":"Caché"},
                      bilan=[dict(id="ecole",texte="Les apprentissages sont aisés.",brut="ignoré")],
                      ancienne="jamais transmis",blocks=["texte privé"])
        self.a = dict(fonctionnement=[],contrastes=[],echos=[],interactions=[],hypotheses=[],fils=[],reperes=[dict(categorie="Ressource",texte="Apprentissages aisés.",sources=["ecole"],nature="Observation")],
                      besoins=[dict(texte="Besoin cité",sources=["ecole"])],themes=["attention"],vigilances=[])

    def test_analyse_fondee_sur_le_seul_texte(self):
        t,c,d,s=preparer_fin(dict(self.p,analyse=self.a,consigne="ignorée",synthese="autre"))
        self.assertEqual(set(d),{"bilan","sujet"})
        self.assertEqual(d["sujet"],{"prenom":"Nina","age":"7 ans"})
        self.assertEqual(set(d["bilan"][0]),{"id","rubrique","texte"})
        payload=request_payload(t,c,d,s)
        self.assertFalse(payload["store"])
        self.assertTrue(payload["text"]["format"]["strict"])
        self.assertEqual(payload["reasoning"]["effort"],"medium")
        self.assertNotIn("ignoré",payload["input"])

    def test_deux_consignes_avec_et_sans(self):
        for consigne in ["","Priorité aux appuis"]:
            p=dict(self.p,task="synthese",analyse=self.a,consigne=consigne,synthese="version de travail")
            t,c,d,s=preparer_fin(p)
            self.assertEqual(d["consigne"],consigne)
            self.assertNotIn("version de travail",str(d))
            self.assertEqual(len(d["exemples_de_style"]),3)
            p.update(task="projet",validee=True,suivi="discuter",synthese="version revue")
            appels=[]
            conclure(p,lambda *args:appels.append(copy.deepcopy(args)))
            self.assertEqual(len(appels),1)
            self.assertEqual(appels[0][2]["synthese_validee"],"version revue")
            self.assertNotEqual(appels[0][2]["exemples_de_style"],d["exemples_de_style"])

    def test_refus_si_absence_de_validation(self):
        p=dict(self.p,task="projet",analyse=self.a,consigne="",synthese="S",suivi="envisage",validee=True)
        for diff in [dict(confirmed=False),dict(relu=False),dict(validee=False),dict(suivi="non"),dict(synthese=""),
                     dict(bilan=[dict(id="projet",texte="ancien projet")]),dict(analyse={}),dict(bilan=[])]:
            with self.assertRaises(Erreur):
                preparer_fin(dict(p,**diff))

    def test_references_hors_bilan(self):
        self.a["reperes"][0]["sources"]=["posture"]
        with self.assertRaises(Erreur):
            preparer_fin(dict(self.p,task="synthese",analyse=self.a,consigne=""))

    def test_exemples_distincts(self):
        self.assertEqual(len(EXEMPLES),6)
        for k in ("synthese","projet"):
            self.assertEqual(len(set(selection(["confiance"],k))),3 if k=="synthese" else 2)
            self.assertNotEqual(selection(["posture"],k),selection(["developpement"],k))

    def test_prenom_du_classement(self):
        d=preparer([dict(source=1,text="Nina Dupont dort bien.")],dict(name="Nina",surname="Dupont",prenomDirect=True),True)[0]
        self.assertEqual(d["sujet"],{"prenom":"Nina"})
        self.assertEqual(d["texte"],"1:Nina 2:[PERSONNE] 3:dort 4:bien.")

    def test_schemas_limites_au_bilan_actuel(self):
        for t, champs in [("analyse", ["reperes","besoins"]),("synthese",["paragraphes"]),("projet",["axes"])]:
            p=dict(self.p,task=t,analyse=self.a,consigne="",synthese="Relecture",suivi="discuter",validee=True)
            schema=preparer_fin(p)[3]["properties"]
            for champ in champs:
                self.assertEqual(schema[champ]["items"]["properties"]["sources"]["items"]["enum"],["ecole"])
