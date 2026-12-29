"""Parcours sur texte fictif sans appel facturé."""
import unittest
from copy import deepcopy
from classement import classer,decision,choix_local
from trame import RUBRIQUES,MANUEL,ANAMNESE
from redaction import rediger,retouche_sure
from style import EXEMPLES_STYLE,GUIDES
from openai_api import Erreur
from conclusions import preparer_fin,ARGUMENTS,CHAMPS,PROMPTS

class Passage(unittest.TestCase):
    def test_situations_et_limites(self):
        for k in ("analyse","synthese","projet"):
            self.assertIn("épreuve dirigée aux gestes spontanés",PROMPTS[k])
        for passage in ("dans une même situation","Retire les redites","N'impose jamais ce rapprochement"):
            self.assertIn(passage,PROMPTS["synthese"])

    def test_reflexes_et_doute(self):
        for note in ("Moro présent","RTAC encore présent","RTSC intégré","Réflexe d’agrippement peu réactif",
                     "Réflexes archaïques explorés","Réflexe de Gallant réactif","Réflexe de Galant réactif"):
            self.assertEqual(choix_local(note,0),"posture")
            self.assertEqual(decision("fond","fait",note,0)[0],"posture")
        self.assertEqual(decision("reflexes","fait","Observation isolée",0)[0],"posture")
        self.assertEqual(decision("posture","fait","Moro présent ?",0)[0],"posture")
        self.assertTrue(decision("posture","fait","Moro présent ?",0)[1])
        self.assertTrue(decision("posture","fait","RTAC présent",1)[1])
        self.assertNotEqual(choix_local("Réflexe de la toux",0),"posture")

    def test_deux_passages_de_la_rubrique_au_premier_et_au_second_appel(self):
        self.assertEqual(len(GUIDES),48)
        for k in set(RUBRIQUES)-MANUEL:
            appels=[]
            def modele(task,instructions,payload,schema):
                appels.append(task)
                self.assertEqual(payload["exemples_de_style"],EXEMPLES_STYLE[k])
                self.assertEqual(len({x["texte"] for x in payload["exemples_de_style"]}),2)
                self.assertNotIn("ecarts",schema["properties"])
                self.assertEqual(payload["notes"][0]["id"],"r1")
                if task=="style":
                    self.assertIn("phrases",payload)
                    self.assertIn("légèrement",instructions)
                return dict(phrases=[dict(texte="Le geste apparaît précis." if task=="style" else "Le geste est précis.",ids=["r1"])])
            f=dict(id="r1",source=1 if k in ANAMNESE else 0,text="Geste précis.",section=k)
            d=rediger(k,[f],ia=True,client=modele)
            self.assertEqual(appels,["write","style"])
            self.assertEqual(d["premiere"],"Le geste est précis.")
            self.assertEqual(d["text"],"Le geste apparaît précis.")

    def test_un_appel_si_desactive_et_repli_sur_erreur(self):
        def client(task,*a):
            if task=="style":
                if not flag:self.fail("style désactivé")
                raise Erreur("Indisponible")
            return dict(phrases=[dict(texte="Elle ajuste son geste.",ids=["r1"])])
        for flag in [False,True]:
            d=rediger("ballon",[dict(id="r1",source=0,text="Ajustement",section="ballon")],ia=True,audit=flag,client=client)
            self.assertEqual(d["text"],"Elle ajuste son geste.")
            self.assertEqual(d["retouche"],"indisponible" if flag else "simple")

    def test_pas_de_retouche_qui_change_une_mesure_un_cote_ou_une_negation(self):
        p=[dict(texte="Le pied gauche ne tient pas 7 secondes.",ids=["r1"])]
        for a,b in [("gauche","droit"),("ne tient pas","tient"),("7","8"),("secondes","minutes")]:
            self.assertFalse(retouche_sure(p,[dict(texte=p[0]["texte"].replace(a,b),ids=["r1"])]))
        self.assertFalse(retouche_sure(p,[dict(texte=p[0]["texte"],ids=["r2"])]))
        for a,b in [("précis","imprécis"),("stable","instable"),("correct","incorrect"),("hypotonique","hypertonique")]:
            def phrase(mot):
                return [dict(texte=f"Le geste est {mot}.",ids=["r1"])]
            self.assertFalse(retouche_sure(phrase(a),phrase(b)))
        self.assertFalse(retouche_sure(p,[]))

class Integrer(unittest.TestCase):
    def setUp(self):
        self.analyse={k:[] for k in CHAMPS}
        self.analyse.update(themes=["posture"],vigilances=[],reperes=[dict(texte="Pied stable.",categorie="Ressource",
            nature="Observation",sources=["posture"])])
        self.lien=dict(texte="Une aisance variable.",appuis="Deux situations distinctes.",limites="Une seule séance.",
                       sources=["developpement","posture"])
        self.p=dict(confirmed=True,relu=True,sujet={"prenom":"Camille"},task="synthese",consigne="",analyse=self.analyse,
            bilan=[dict(id="developpement",texte="Marche aisée."),dict(id="posture",texte="Pied stable.")])

    def test_chaque_lien_requiert_des_appuis_et_des_sources(self):
        for champ in ARGUMENTS:
            self.analyse[champ]=[deepcopy(self.lien)]
            t,c,d,s=preparer_fin(self.p)
            self.assertEqual(d["analyse"][champ][0]["limites"],self.lien["limites"])
            for mauvaise in [dict(appuis=""),dict(sources=["fond"]),dict(sources=[])]:
                self.analyse[champ]=[dict(self.lien,**mauvaise)]
                with self.assertRaises(Erreur):preparer_fin(self.p)
            self.analyse[champ]=[]
        for source in self.lien["sources"]:
            self.analyse["echos"]=[dict(self.lien,sources=[source])]
            with self.assertRaises(Erreur):preparer_fin(self.p)

    def test_sans_fil_impose_ni_consignes_ni_autre_partie(self):
        t,c,d,s=preparer_fin(dict(self.p,projet="Hors périmètre",notes="Hors périmètre"))
        self.assertEqual(d["consigne"],"")
        self.assertNotIn("Hors périmètre",str(d))
        self.assertEqual(len(d["exemples_de_style"]),3)
        self.assertIn("Aucun plan fixe",c)
        self.assertIn("contre-exemples",c)
        self.assertIn("conditions de réussite",str(CHAMPS))
        self.assertNotIn("420 mots",c)
        self.assertEqual(d["analyse"]["fils"],[])
