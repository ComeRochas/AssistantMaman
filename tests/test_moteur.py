import io
import json
import sys
import http.client
from pathlib import Path
import threading
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET
from zipfile import ZipFile
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))

import app
from classement import classer, decouper, TRI
from redaction import rediger
from openai_api import masquer, request_payload, decode, Erreur
from trame import PLAN, MANUEL, RUBRIQUES
from word import docx, CABINET
import evaluer


def blocs(txt,source=0):
    return [txt if i==source else "" for i in range(5)]


def faux_tri(*r):
    return lambda *args: {"extraits":[dict(id=i,debut=a,fin=b,rubrique=k,statut="fait") for i,a,b,k in r]}


def obs(txt,section="ballon",id="r1"):
    return {"text":txt,"section":section,"id":id,"source":2}


def auteur(txt,ids=("r1",),issues=()):
    def proposer(t,inst,p,s):
        if t=="style":
            return {"phrases":[] if issues else p["phrases"]}
        return {"phrases":[dict(texte=txt,ids=list(ids))]}
    return proposer


class Tri(unittest.TestCase):
    def tri(self,s):
        return [r["section"] for r in classer(blocs(s))]

    def test_ordre(self):
        self.assertEqual(len(RUBRIQUES),51)
        self.assertTrue({"projet","synthese","orientations"}.issubset(MANUEL))
        self.assertFalse({"principes","epreuves"}.intersection(RUBRIQUES))
        self.assertEqual(list(RUBRIQUES),[r["id"] for g in PLAN for r in g["items"]])
        self.assertLess(list(RUBRIQUES).index("ballon"),list(RUBRIQUES).index("oculo"))

    def test_ne_pas_detacher_le_doute(self):
        rows=classer(blocs("Sur le plan, 2 erreurs ?"))
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]["section"],"revoir")
        self.assertEqual(rows[0]["suggested"],"orientation")

    def test_equilibre(self):
        self.assertEqual(self.tri("Marche sur les pointes.\nÉquilibre sur pointes 6 s."),["dynamique","statique"])

    def test_jeu(self):
        self.assertEqual(self.tri("Jeux de construction à la maison.\nJeu libre en séance."),["revoir","jeu"])

    def test_lateralite(self):
        self.assertEqual(self.tri("D/G sur soi.\nŒil directeur G.\nCrayon MD."),["orientation","lateralite","graphisme"])

    def test_doigts(self):
        self.assertEqual(self.tri("Imitation des doigts en miroir.\nDoigt touché identifié.\nPouce index lent."),["imitation","gnosies","dexterite"])

    def test_habillage(self):
        self.assertEqual(self.tri("À la maison s’habille sans aide, en séance ferme les boutons."),["revoir","habillage"])

    def test_pas_detacher_condition(self):
        out=classer(blocs("Marche sur ligne, avec appui sur le bras."))
        self.assertEqual(len(out),1)
        self.assertIn("avec appui",out[0]["text"])

    def test_chiffres_non_coupes(self):
        self.assertEqual(len(decouper(blocs("Appui 3,5 s.\nPrécision 4/6.\nDurée 6.5 s."))),3)

    def test_aucun_remplissage_automatique(self):
        with self.assertRaises(Erreur):classer(blocs(" \n "))
        self.assertEqual(self.tri("RAS • Prénom s’habille seul • Tonus de fond : • Tester à nouveau ?"),["revoir"]*4)

    def test_trame_bloquee_meme_si_modele_confiant(self):
        r=classer(blocs("Équilibre stable",4),ia=True,client=faux_tri((1,1,2,"statique")))
        self.assertEqual(r[0]["section"],"revoir")

    def test_contradiction_plan(self):
        rows=classer(["","", "Orientation sur plan réussie.", "Sur plan 2 erreurs.", ""])
        self.assertEqual([r["section"] for r in rows],["revoir"]*2)

    def test_deux_options(self):
        self.assertEqual(self.tri("Pince fine mature ou immature à trancher"),["revoir"])

    def test_denominators(self):
        rows=classer(blocs("Imitation des mains 9/10\nImitation doigts 9/12"))
        self.assertTrue(all(r["section"]=="revoir" for r in rows))

    def test_reponse_inventee_et_oubli(self):
        out=classer(blocs("Jetons visée imprécise\nSommeil non abordé"),ia=True,
                    client=faux_tri((1,1,2,"oculo"),(55,3,9,"fond")))
        self.assertEqual([r["quote"] for r in out],["Jetons visée imprécise\nSommeil non abordé"])
        self.assertEqual([r["section"] for r in out],["revoir"])

    def test_couverture_partielle(self):
        out=classer(blocs("Crayon MD, pas de douleur, sommeil perturbé"),ia=True,
                    client=faux_tri((1,1,2,"graphisme"),(1,6,7,"sommeil")))
        self.assertEqual([r["section"] for r in out],["revoir","revoir"])
        self.assertEqual(out[0]["quote"],"Crayon MD, pas de douleur,")

    def test_modele_confond(self):
        out=classer(blocs("Attrape la balle facilement."),ia=True,client=faux_tri((1,1,4,"oculo")))
        self.assertEqual(out[0]["section"],"revoir")

    def test_pas_double(self):
        self.assertEqual(self.tri("Pieds joints YF stable.\nPieds joints YF stable."),["statique","revoir"])

    def test_masque_tri(self):
        def fake(t,ins,d,s):
            self.assertNotIn("Zélie",str(d))
            self.assertNotIn("Dupuis",str(d))
            return faux_tri((1,1,4,"sommeil"))()
        out=classer(blocs("Zélie Dupuis sommeil stable",1),{"name":"Zélie","surname":"Dupuis"},True,fake)
        self.assertIn("Zélie",out[0]["quote"])


class Redaction(unittest.TestCase):
    def test_cloisonnement(self):
        with self.assertRaises(Erreur):
            rediger("sommeil",[obs("7/10")],ia=True,client=auteur("erreur"))

    def test_aucune_note(self):
        with self.assertRaises(Erreur):rediger("fond",[])

    def test_identifiant_invente(self):
        with self.assertRaises(Erreur):
            rediger("ballon",[obs("4/10")],ia=True,client=auteur("Essai",["autre"]))

    def test_chiffre_cote(self):
        d=rediger("ballon",[obs("Attrape 4/10 MD")],ia=True,client=auteur("L’enfant attrape 6/10 de la main gauche."))
        self.assertIn("Latéralité"," ".join(d["warnings"]))
        self.assertIn("score"," ".join(d["warnings"]))

    def test_negation(self):
        d=rediger("ballon",[obs("Ne lance pas la balle")],ia=True,client=auteur("L’enfant lance la balle."))
        self.assertIn("Négation"," ".join(d["warnings"]))

    def test_remontent_aide_et_nuance(self):
        d=rediger("ballon",[obs("Attrape parfois avec aide")],ia=True,client=auteur("L’enfant attrape la balle."))
        self.assertIn("Nuance"," ".join(d["warnings"]))
        self.assertIn("Aide"," ".join(d["warnings"]))

    def test_non_teste(self):
        d=rediger("ballon",[obs("Réception non testée")],ia=True,client=auteur("La réception est échouée."))
        self.assertTrue(d["warnings"])

    def test_mg(self):
        from redaction import local
        self.assertIn("10 mg",local("Dose 10 mg"))
        self.assertIn("main gauche",local("Crayon MG"))

    def test_synthese_sans_api(self):
        for k in MANUEL:
            d=rediger(k,[obs("Texte choisi.",k)],ia=True,client=lambda *_:self.fail("appel inattendu"))
            self.assertEqual(d["text"],"Texte choisi.")

    def test_oublis_et_lecture(self):
        d=rediger("ballon",[obs("lancer"),obs("réception",id="r2")],ia=True,
                  client=auteur("Le lancer est précis.",issues=["Précision non étayée"]))
        self.assertIn("r2",str(d["warnings"]))
        self.assertEqual(d["retouche"],"conserve")
        self.assertNotIn("Précision non étayée",str(d["warnings"]))

    def test_masque(self):
        text="Nora, 01/01/2020, Orme, 06 00 00 00 00, nom@exemple.invalid. 4/10"
        m=masquer(text,{"name":"Nora","mask":"Orme"})
        self.assertIn("4/10",m)
        for k in ("Nora","Orme","2020","06","@"):self.assertNotIn(k,m)

    def test_api(self):
        p=request_payload("sort","classe",[],TRI)
        self.assertFalse(p["store"])
        self.assertTrue(p["text"]["format"]["strict"])
        self.assertEqual(decode({"status":"completed","output":[{"type":"message","content":[
            {"type":"output_text","text":'{"extraits":[]}'}]}]}),{"extraits":[]})
        for result in [{"status":"incomplete"},{"status":"completed","output":[{"type":"message",
                "content":[{"type":"refusal"}]}]}]:
            with self.assertRaises(Erreur):decode(result)

    def test_export(self):
        out=docx({"name":"A & B","signature":"Une signature","mask":"NE PAS METTRE"},
                 {"sommeil":"Un rythme régulier.","fond":" ","motif":"Un premier entretien <test>","ignore":"SECRET"})
        with ZipFile(io.BytesIO(out)) as doc:
            for filename in doc.namelist():ET.fromstring(doc.read(filename))
            t="".join(ET.fromstring(doc.read("word/document.xml")).itertext())
            self.assertIn("A & B",t)
            self.assertIn(CABINET.get("signature","Une signature").splitlines()[0],t)
            self.assertNotIn("SECRET",t)
            self.assertNotIn("NE PAS",t)
            self.assertNotIn("Tonus",t)
            self.assertLess(t.index("premier"),t.index("régulier"))

    def test_donnees_de_regression(self):
        data=evaluer.evaluation()
        for k in list(data):
            if k.startswith("08"):continue
            for line in data[k].get("classement",[])+data[k].get("continu",[]):
                self.assertTrue(line['correct'],str(line))
            for line in data[k].get("redaction",[]):
                self.assertTrue(line["cotes_ok"] and line["chiffres_ok"])


class Local(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=app.ThreadingHTTPServer(("127.0.0.1",0),app.Handler)
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def requete(self,path,data=None,origin=None,token=app.TOKEN):
        port=self.server.server_port
        hdr={"Origin":origin or f"http://127.0.0.1:{port}","Content-Type":"application/json","X-Plume":token}
        c=http.client.HTTPConnection("127.0.0.1",port,timeout=4)
        c.request("POST" if data is not None else "GET",path,json.dumps(data) if data is not None else None,hdr)
        r=c.getresponse()
        b=r.read()
        c.close()
        return r.status,b

    def test_local(self):
        for path in app.MIME:
            self.assertEqual(self.requete(path)[0],200,path)
        with patch.dict("os.environ",{"OPENAI_API_KEY":"FAUSSE-CLE-TEST"}):
            self.assertNotIn(b"FAUSSE-CLE-TEST",self.requete("/api/config")[1])
        self.assertEqual(self.requete("/.env")[0],404)
        self.assertEqual(self.requete("/api/sort",{},origin="https://test.invalid")[0],403)
        self.assertEqual(self.requete("/api/sort",{},token="")[0],403)
        self.assertEqual(self.requete("/api/sort",dict(blocks=blocs("abc"),ai=True))[0],422)

    def test_parcours(self):
        data=dict(blocks=["Crayon MD.","Sommeil régulier.","Équilibre droit ?","",""],private={})
        self.assertEqual(self.requete("/api/preview",data)[0],200)
        code,raw=self.requete("/api/sort",data)
        rows=json.loads(raw)
        self.assertEqual(code,200)
        self.assertEqual(rows.pop()["section"],"revoir")
        textes={}
        for f in rows:
            k=f["section"]
            code,raw=self.requete("/api/write",dict(section=k,facts=[f],anamnese=data["blocks"][1]))
            self.assertEqual(code,200)
            textes[k]=json.loads(raw)["text"]
        code,raw=self.requete("/api/word",dict(identity={"name":"Test"},texts=textes))
        self.assertEqual(code,200)
        self.assertEqual(raw[:2],b'PK')

    def test_refus_texte_absent_du_bloc(self):
        for source in [0,1,2,3,4,5]:
            fait=dict(obs("Sommeil perturbé",section="sommeil"),source=source)
            for path,payload in [("write",dict(section="sommeil",facts=[fait])),
                                 ("preview",dict(parts={"sommeil":[fait]}))]:
                code,_=self.requete("/api/"+path,dict(**payload,anamnese="Sommeil régulier"))
                self.assertEqual(code,422)

class Isolation(unittest.TestCase):
    def test_modele_non_fiable(self):
        from trame import ANAMNESE
        for key in ANAMNESE:
            for src in [0,2,3,4]:
                r=classer(blocs("Texte inattendu",src),ia=True,client=faux_tri((1,1,2,key)))[0]
                self.assertEqual([r["section"],r["suggested"]],["revoir","revoir"])
                with self.assertRaises(Erreur):
                    rediger(key,[dict(obs("Test",section=key),source=src)],ia=True,client=lambda *_:self.fail("envoi"))
            with self.assertRaises(Erreur):rediger(key,[dict(obs("Ajout",section=key),source=5)])

    def test_sens_unique(self):
        appels=[]
        def espion(task,instr,data,schema):
            appels.append((data,schema))
            return faux_tri((1,1,2,"sommeil"),(1,3,7,"motif"))() if len(data)==1 else faux_tri((1,1,1,"motif"),(2,1,1,"passation"))()
        out=classer(["SECRET","Sommeil régulier\nDemande de bilan pour lenteur","SECRET","",""],ia=True,client=espion)
        self.assertEqual(len(appels),2)
        self.assertNotIn("SECRET",str(appels[0]))
        self.assertNotIn("Sommeil",str(appels[1][0]))
        self.assertEqual(appels[0][0][0]['id'],1)
        self.assertNotIn('"sommeil"',json.dumps(appels[1][1]))
        self.assertEqual([x['section'] for x in out][1:3],["sommeil","motif"])

    def test_doublon_externe_neutralise(self):
        a,b=classer(["Sommeil stable","Sommeil stable","","",""])
        self.assertEqual((a["section"],b["section"]),("revoir","sommeil"))

    def test_non_passation_gardee(self):
        def sans(*args):
            return dict(extraits=[dict(id=1,debut=1,fin=len(args[2][0]["texte"].split()),statut="sans",rubrique="attention")])
        r=classer(blocs("Attention auditive non évaluée",3),ia=True,client=sans)
        self.assertEqual(r[0]["section"],"attention")
        self.assertEqual(classer(blocs("Attention auditive non évaluée ?",3),ia=True,client=sans)[0]["section"],"revoir")

    def test_acquisition_et_observation(self):
        r=classer(["","À quatre pattes vers 11 mois","Se déplace à quatre pattes","",""])
        self.assertEqual([x["section"] for x in r],["developpement","dynamique"])

    def test_style_local_a_chaque_rubrique(self):
        from style import GUIDES,consigne
        self.assertEqual(set(GUIDES),set(RUBRIQUES)-MANUEL)
        self.assertEqual(len(set(consigne(k) for k in GUIDES)),len(GUIDES))
        self.assertNotIn(GUIDES['ballon'][2],consigne("sommeil"))
        self.assertNotIn(GUIDES['sommeil'][2],consigne("statique"))

    def test_pas_de_texte_edite_substitue(self):
        with self.assertRaises(Erreur):
            rediger("sommeil",[dict(obs("Sommeil perturbé","sommeil"),source=1,quote="Sommeil stable")])
