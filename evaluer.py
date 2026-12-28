"""Évaluation séparée sur des exemples exclusivement fictifs. Sans connexion par défaut."""
import argparse
from collections import Counter, defaultdict
from datetime import datetime
import json
from pathlib import Path
import re
import sys
import csv
from classement import classer
from openai_api import Erreur, options
from redaction import rediger, chiffres, cotes
from trame import RUBRIQUES, simple, PLAN, ANAMNESE

BASE = Path(__file__).resolve().parent / "tests"


def charger(prefix=""):
    for path in sorted((BASE/"cas").glob("*/attendu.json")):
        if not path.parent.name.startswith(prefix):
            continue
        rows = json.loads(path.read_text(encoding="utf-8"))
        assert all(r["section"] in RUBRIQUES or r["section"] == "revoir" for r in rows)
        assert [x["note"] for x in rows] == (path.parent/"notes.txt").read_text(encoding="utf-8").splitlines()
        yield path.parent.name, rows


def dictee(ia):
    exemples = json.loads((BASE/"dictee.json").read_text(encoding="utf-8"))
    phrases = [", ".join(x[0] for x in ligne)+"." for ligne in exemples]
    res = classer([" ".join(phrases),"","","",""],ia=ia)
    detail = []
    for i, ligne in enumerate(exemples,1):
        for note, attendu in ligne:
            # La dictée de stress est entièrement dans « Notes libres ».
            if attendu in ANAMNESE:
                attendu = "revoir"
            matches = [r for r in res if note in r["quote"]]
            pred = matches[0]["section"] if len(matches)==1 else "fragmenté"
            if matches and any(other != note and other in matches[0]["quote"] for other, _ in ligne):
                pred = "fusionné"
            detail.append(dict(note=note,attendu=attendu,obtenu=pred,correct=pred==attendu))
    return detail


def classement(rows, ia):
    blocks = [" • ".join(r["note"] for r in rows if r["source"] == i) for i in range(5)]
    out = classer(blocks, ia=ia)
    detail = []
    # Aligner par occurrence dans la source. Une unité du modèle ne porte plus
    # l'identifiant de la ligne du jeu artificiel. Signaler fusions et fragments.
    mots = lambda t: re.findall(r"\w+", t)
    for src in range(5):
        seq = [r for r in rows if r["source"] == src]
        preds = [r for r in out if r["source"] == src]
        ref = [w for r in seq for w in mots(r["note"])]
        obs = [w for r in preds for w in mots(r["quote"])]
        if ref != obs:
            raise ValueError("Mots perdus ou modifiés pendant le tri")
        def indexer(elements, cle):
            debut = 0
            for r in elements:
                fin = debut + len(mots(r[cle]))
                yield debut, fin, r
                debut = fin
        spans = list(indexer(preds, "quote"))
        for a,b,row in indexer(seq, "note"):
            dests = [(i,j,x) for i,j,x in spans if i < b and j > a]
            key = "fragmenté"
            if len(dests) == 1:
                i,j,x = dests[0]
                key = x["section"] if (i,j) == (a,b) else "fusionné"
            detail.append(dict(note=row["note"],attendu=row["section"],obtenu=key,
                           correct=key==row["section"],motifs=[x["issue"] for _,_,x in dests if x["issue"]]))
    return detail


def gold(rows):
    groups=defaultdict(list)
    for i,r in enumerate(rows,1):
        if r["section"]!="revoir":
            groups[r["section"]].append(dict(id="t"+str(i),section=r["section"],source=r["source"],text=r["note"]))
    return groups


def redaction(rows, ia, audit):
    # La clé de référence et les indicateurs ne sont jamais communiqués au modèle.
    out=[]
    groupes=gold(rows)
    for key in RUBRIQUES:
        if key not in groupes:
            continue
        facts=groupes[key]
        try:
            d=rediger(key,facts,ia=ia,audit=audit)
        except Erreur as ex:
            if "Phrase sans source" not in str(ex) and "Aucune phrase" not in str(ex):
                raise
            d=dict(text="",warnings=[str(ex)],phrases=[])
        txt=d["text"]
        src=" ".join(f["text"] for f in facts)
        refs=[r for r in rows if r["section"]==key]
        mots=[w for x in refs for w in x["attendus"] if w.strip()]
        manques=[w for w in mots if simple(w) not in simple(txt)]
        cit={z for ph in d["phrases"] for z in ph["ids"]}
        abr=re.findall(r"\b(?:md|mg|tb|bcp|endormt|qq|mvt|mvts|avt|yf|ok)\b",simple(txt))
        out.append(dict(rubrique=key,sources=src,reference=" ".join(x["reference"] for x in refs),
                        texte=txt,alertes=d["warnings"],indices=len(mots),indices_absents=manques,
                        sources_citees=len(cit),total_sources=len(facts),
                        chiffres_ok=chiffres(src)==chiffres(txt),cotes_ok=cotes(src)==cotes(txt),
                        avec_chiffres=bool(chiffres(src) or chiffres(txt)),
                        avec_cotes=bool(cotes(src) or cotes(txt)),abreviations=abr))
    return out


def evaluation(prefix="",etape="tout",ia=False,audit=False):
    data={}
    for nom,rows in charger(prefix):
        case=data[nom]={}
        if etape in {"tri","tout"}:
            case["classement"]=classement(rows,ia)
        if etape in {"redaction","tout"}:
            case["redaction"]=redaction(rows,ia,audit)
    if not prefix and etape in {"tri","tout"}:
        data["dictee"]={"continu":dictee(ia)}
    return data


def resume(data):
    flat=lambda k:[v for group in data.values() for v in group.get(k,[])]
    trie,style,libre=flat("classement"),flat("redaction"),flat("continu")
    lines=[]
    def ratio(quoi,a,b):
        lines.append(f"{quoi} — {a}/{b} ({100*a/b:.1f} %)".replace(".",",") if b else quoi+" — non applicable")
    if trie:
        lines.append("CLASSEMENT")
        ratio("Destination exacte, file de vérification incluse",sum(x["correct"] for x in trie),len(trie))
        obs=[x for x in trie if x["attendu"]!="revoir"]
        proposes=[x for x in trie if x["obtenu"] in RUBRIQUES]
        dang=[x for x in trie if x["attendu"]=="revoir"]
        ratio("Rappel sur les faits à classer",sum(x["correct"] for x in obs),len(obs))
        ratio("Précision des rubriques proposées",sum(x["correct"] for x in proposes),len(proposes))
        ratio("Passages sensibles mis en attente",sum(x["correct"] for x in dang),len(dang))
        for (att,obt),n in Counter((x["attendu"],x["obtenu"]) for x in trie if not x["correct"]).items():
            lines.append(f"  {att} → {obt} × {n}")
    if libre:
        ratio("Dictée continue, fait isolé ET bien classé",sum(x["correct"] for x in libre),len(libre))
    if style:
        lines.append("\nRÉDACTION À PARTIR DES BONNES RUBRIQUES")
        ratio("Observations citées par identifiant",sum(x["sources_citees"] for x in style),sum(x["total_sources"] for x in style))
        total=sum(x["indices"] for x in style)
        ratio("Indices lexicaux retrouvés",total-sum(len(x["indices_absents"]) for x in style),total)
        for k,txt in (("chiffres","Valeurs numériques conservées"),("cotes","Côtés conservés")):
            sub=[x for x in style if x["avec_"+k]]
            ratio(txt+" par rubrique",sum(x[k+"_ok"] for x in sub),len(sub))
        ratio("Rubriques avec abréviations résiduelles surveillées",sum(bool(x["abreviations"]) for x in style),len(style))
        ratio("Rubriques avec alerte",sum(bool(x["alertes"]) for x in style),len(style))
        lines.append("Ces mesures ne jugent ni la fidélité sémantique complète ni la qualité du style.")
    return "\n".join(lines)


def rapport(data,ia,audit):
    out = Path("resultats")/datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    out.mkdir(parents=True)
    mode="OpenAI" if ia else "Local · tri par règles, mise au propre sans modèle"
    meta={"mode":mode,"audit":bool(ia and audit),"modeles":{k:v for k,v in options().items() if k!="key"} if ia else {}}
    (out/"detail.json").write_text(json.dumps({**meta,"cas":data},ensure_ascii=False,indent=2),encoding="utf-8")
    (out/"scores.txt").write_text(mode+"\n"+resume(data)+"\n",encoding="utf-8")
    with (out/"relecture.csv").open("w",encoding="utf-8-sig",newline="") as fp:
        wr=csv.writer(fp,delimiter=";")
        wr.writerow(["Cas","Rubrique","Notes","Proposition","Référence possible","Alertes","Ajouts (nombre)",
                     "Omissions (nombre)","Contresens (nombre)","Style (1 à 5)","Commentaire"])
        for nom,cas in data.items():
            for d in cas.get("redaction",[]):
                wr.writerow([nom,d["rubrique"],d["sources"],d["texte"],d["reference"]," / ".join(d["alertes"]),"","","","",""])
    return out


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api",action="store_true",help="Envoie uniquement les cas fictifs à OpenAI. Payant.")
    parser.add_argument("--confirmer",action="store_true",help="Autorise les appels payants.")
    parser.add_argument("--audit",action="store_true",help="Ajoute une harmonisation du style par rubrique.")
    parser.add_argument("--etape",choices=["tri","redaction","tout"],default="tout")
    parser.add_argument("--cas",choices=[f"{n:02}" for n in range(1,9)],default=None)
    args=parser.parse_args()
    cas=list(charger(args.cas or ""))
    count=(sum(len({r["source"]==1 for r in rows}) for _,rows in cas)+int(args.cas is None) if args.etape!="redaction" else 0)
    if args.etape!="tri":count+=sum(len(gold(r)) for _,r in cas)*(1+int(args.audit))
    if args.api:
        print(f"Mode OpenAI, {count} appels payants prévus, hors reprises sur erreur.")
        if not args.confirmer:sys.exit("Ajoutez --confirmer pour les autoriser. Aucun envoi effectué.")
        if not options()["key"]:
            import getpass, os
            os.environ["OPENAI_API_KEY"]=getpass.getpass("Clé OpenAI pour ce test : ").strip()
    try:
        data=evaluation(args.cas or "",args.etape,args.api,args.audit)
    except Erreur as e:
        sys.exit(f"Évaluation interrompue, aucun score complet. {e}")
    print("Mode OpenAI" if args.api else "Mode local sans modèle",resume(data),sep="\n")
    print("Détail et grille de relecture dans",rapport(data,args.api,args.audit))


if __name__=="__main__":
    main()
