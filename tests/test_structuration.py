"""Cas fictifs et appels simulés du classement sémantique."""
import unittest
from classement import classer, decouper, preparer
from openai_api import request_payload


def extraction(a, b, k, i=1, statut="fait"):
    return dict(id=i, debut=a, fin=b, rubrique=k, statut=statut)


def essai(texte, rs, prive=None, source=0):
    appels = []
    def client(*args):
        appels.append(request_payload(*args))
        return dict(extraits=rs)
    out = classer([texte if i == source else "" for i in range(5)], prive, True, client)
    return appels, out


class Structure(unittest.TestCase):
    def test_sans_frontieres_typographiques(self):
        ref = None
        for sep in (" ", " • ", "\n", "\r\n\n", "   "):
            s = sep.join("Marche seule saute bien crayon main gauche".split())
            appels, rows = essai(s, [extraction(1,2,"dynamique"), extraction(3,4,"dynamique"),
                                      extraction(5,7,"graphisme")])
            self.assertEqual(len(appels), 1)
            ref = ref or appels
            self.assertEqual(appels, ref)
            self.assertEqual([x["section"] for x in rows], ["dynamique","dynamique","graphisme"])
            self.assertTrue(all(x["quote"] in s for x in rows))
        self.assertEqual(len(decouper(["deux\nlignes","","","",""])),1)

    def test_plus_de_85_phrases_et_origines_distinctes(self):
        appels = []
        def client(t, p, data, schema):
            appels.append(data)
            return dict(extraits=[])
        blocks=["Mot. "*96, "Récit parental.", "Autre essai.", "Dernier.", ""]
        rows = classer(blocks, ia=True, client=client)
        self.assertEqual([len(x) for x in appels], [1,3])
        self.assertIn("96:Mot.",appels[1][0]["texte"])
        self.assertNotIn("parental",str(appels[1]))
        self.assertEqual(len(rows),4)
        self.assertTrue(all(x["section"]=="revoir" for x in rows))

    def test_masquage_avec_repere_compose(self):
        s="Lucie Martin du Lac 06 00 00 00 00\ndort bien"
        p={"name":"Lucie","mask":"Martin du Lac"}
        a,r=essai(s,[extraction(1,9,"famille"),extraction(10,11,"sommeil")],p,1)
        for t in ("Lucie","Martin","Lac","06","00"):
            self.assertNotIn(t,a[0]["input"])
        self.assertEqual(r[1]["quote"],"dort bien")
        self.assertEqual(r[1]["section"],"sommeil")
        txt=preparer(decouper(["",s,"","",""],documents=True),p)[0]["texte"]
        self.assertEqual(len(txt.split()),11)

    def test_mauvais_indices_sans_perte(self):
        s="marche seule puis saute"
        for rs in ([],[extraction(0,2,"dynamique")],[extraction(1,3,"dynamique"),extraction(3,4,"dynamique")],
                   [extraction(1,42,"dynamique")],[extraction(2,4,"dynamique")],[extraction(1,2,"dynamique")],
                   [extraction(1,3,"dynamique",2)],[extraction(1,False,"dynamique")]):
            _,r=essai(s,rs)
            self.assertEqual([(x["quote"],x["section"]) for x in r],[(s,"revoir")])

    def test_precision_normative_et_parentheses(self):
        for t in ("(contrôle visuel)", "fréquent pour son âge", "(geste avec appui)"):
            s="Tracé irrégulier "+t
            _,r=essai(s,[extraction(1,2,"graphisme"),extraction(3,len(s.split()),"revoir",statut="ambigu")])
            self.assertEqual([(x["quote"],x["section"],x["suggested"]) for x in r],[(s,"revoir","graphisme")])

    def test_suivi_courant_ou_bilan_specialise(self):
        _,r=essai("consultation pédiatrique chaque mois",[extraction(1,4,"soins")],source=1)
        self.assertEqual(r[0]["section"],"revoir")
        self.assertEqual(r[0]["suggested"],"soins")
        self.assertIn("Santé",r[0]["issue"])
        _,r=essai("bilan orthophonique documenté",[extraction(1,3,"soins")],source=1)
        self.assertEqual(r[0]["section"],"soins")

    def test_presence_famille_pendant_entretien(self):
        _,r=essai("à l’entretien joue avec son frère",[extraction(1,6,"entretien")])
        self.assertEqual(r[0]["section"],"entretien")
