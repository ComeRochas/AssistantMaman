"""Injecter des phrases fictives au lieu d'appeler un modèle. Aucun appel réseau."""
from trame import ANAMNESE
import json
from pathlib import Path
from redaction import rediger


def mesurer():
    rows=json.loads((Path(__file__).parent/"tests"/"controle.json").read_text(encoding="utf-8"))
    results=[]
    for typ,section,note,txt,incorrect in rows:
        def fake(*args):
            return {"phrases":[{"texte":txt,"ids":["s1"]}]}
        res=rediger(section,[dict(id="s1",text=note,source=1 if section in ANAMNESE else 0,section=section)],ia=True,audit=False,client=fake)
        results.append((typ,incorrect,res["warnings"]))
    return results


def resume():
    test=mesurer()
    errors=[x for x in test if x[1]]
    clean=[x for x in test if not x[1]]
    return "\n".join(["Contrôles déterministes de rédaction, sans modèle",
        f"Erreurs signalées — {sum(bool(v) for _,_,v in errors)}/{len(errors)}",
        f"Fausses alertes — {sum(bool(v) for _,_,v in clean)}/{len(clean)}",
        "Erreurs non détectées — "+", ".join(t for t,_,v in errors if not v)])


if __name__=="__main__":
    print(resume())
