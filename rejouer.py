"""Rejeu hors réseau des sorties de classement et rédaction enregistrées sur cas fictifs."""
import json
from pathlib import Path
from unittest.mock import patch
import evaluer
import sys
sys.path.insert(0,str(Path(__file__).parent/"tests"))
from captures_v2 import classer
from redaction import rediger, chiffres, cotes
from trame import ANAMNESE

F=Path(__file__).parent/"tests"
LECTURE=json.loads((F/"mesures-api/reponses.json").read_text(encoding="utf-8"))

def client_rejeu(calls):
    restant=list(calls)
    def client(task,prompt,inputs,schema):
        emetteur=restant.pop(0)
        assert emetteur["task"]==task and emetteur["inputs"]==inputs, "Lot différent de la capture"
        return emetteur["answer"]
    return client,restant

def tri(rows,calls):
    client,reste=client_rejeu(calls)
    with patch.object(evaluer,"classer",lambda b,ia:classer(b,ia=True,client=client)):
        out=evaluer.classement(rows,True) if rows else evaluer.dictee(True)
    assert not reste
    return sum(x["correct"] for x in out),len(out)

def main():
    cas={n[:2]:ref for n,ref in evaluer.charger()}
    supplement=json.loads((F/"inedit.json").read_text(encoding="utf-8"))
    for v in ("v2","sol"):
        serie=LECTURE[v]
        notes=[tri(rows,serie[n]) for n,rows in cas.items()]
        score=tuple(map(sum,zip(*notes)))
        dictee=tri([],serie["dictee"])
        complement=tri(supplement,serie["defi3"])
        print(v,"tri",score,"dictée",dictee,"complément avec les règles actuelles",complement)
        assert score==(161,162) and dictee==((24,24) if v=="v2" else (22,24)) and complement==(48,48)
    cas_1=evaluer.gold(cas["01"])
    controles=0
    for k,facts in cas_1.items():
        name="ecrit-01-"+k
        serie=LECTURE["v3"] if name in LECTURE["v3"] else LECTURE["v2"]
        client,reste=client_rejeu(serie[name])
        # Les captures historiques n’ont ni exemples par rubrique ni passe de style.
        # Comparer la requête historique et contrôler à part l’entrée du second appel.
        def premiere(task,prompt,inputs,schema):
            assert task=="write" and len(inputs["exemples_de_style"])==2
            origine={j:v for j,v in inputs.items() if j!="exemples_de_style"}
            return client(task,prompt,origine,schema)
        out=rediger(k,facts,ia=True,audit=False,client=premiere)
        client("audit","",dict(**serie[name][0]["inputs"],phrases=out["phrases"]),{})
        assert not reste
        ref=" ".join(x["text"] for x in facts)
        assert {x["id"] for x in facts}=={i for ph in out["phrases"] for i in ph["ids"]}
        assert chiffres(ref)==chiffres(out["text"]) and cotes(ref)==cotes(out["text"])
        controles+=len(facts)
    assert controles==19
    print(len(cas_1),"rubriques rédigées relues par le code,",controles,"sources citées")
    controle=[]
    for nom,x in json.loads((F/"mesures-api/isolation.json").read_text(encoding="utf-8")).items():
        client,reste=client_rejeu(LECTURE["v2"][nom])
        out=classer([" • ".join(b.splitlines()) for b in x["blocs"]],ia=True,client=client)
        assert not reste
        assert all(r["source"]==1 for r in out if r["section"] in ANAMNESE)
        controle.append([(r["section"],r["text"]) for r in out if r["source"]==1])
    assert len(controle)==2 and controle[0]==controle[1]
    print("Anamnèse identique malgré des observations de séances différentes.")
if __name__=="__main__":
    main()
