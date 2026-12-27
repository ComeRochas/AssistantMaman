# Lecteur des seules captures historiques. Aucun appel réseau, aucun import par le serveur.
import re
from collections import defaultdict
from classement import decision, marquer_conflits, SOURCES, SOURCE_ANAMNESE, masquer, Erreur
FRONTIERE = re.compile(r"(?<=[;!?…])\s+|(?<=\.)\s+(?=[A-ZÀ-Ü0-9])|[•]+")
def decouper(blocks):
    if not isinstance(blocks, list) or len(blocks) != len(SOURCES) or not all(isinstance(b, str) for b in blocks):
        raise Erreur("Sources non valides.")
    if sum(map(len, blocks)) > 95000:
        raise Erreur("Le dossier dépasse 95 000 caractères. Retirez les pages de trame vierges.")
    units = []
    for source, block in enumerate(blocks):
        for phrase in FRONTIERE.split(block):
            phrase = phrase.strip()
            if phrase:
                units.append({"id": len(units)+1, "source": source, "text": phrase})
    if not units:
        raise Erreur("Saisissez quelques observations.")
    return units


def preparer(units, prive):
    return [dict(id=u["id"], origine=SOURCES[u["source"]], texte=masquer(u["text"], prive)) for u in units]


def parties(unit, reponses, prive):
    """Aucune reconstruction par LLM. Toute lacune reste visible et bloquante."""
    source = unit["text"]
    masque = masquer(source, prive)
    if len(reponses) == 1 and reponses[0].get("extrait") in ("", masque):
        return [(source, reponses[0])]
    if source != masque:
        return [(source, {})]  # pas de calcul de positions sur une chaîne transformée
    debut, bouts = 0, []
    for r in reponses:
        citation = r.get("extrait", "")
        pos = source.find(citation, debut) if citation.strip() else -1
        if pos < 0:
            return [(source, {})]
        gap = source[debut:pos].strip()
        if re.search(r"\w", gap):
            bouts.append((gap, {}))
        bouts.append((citation.strip(), r))
        debut = pos + len(citation)
    reste = source[debut:].strip()
    if re.search(r"\w", reste):
        bouts.append((reste, {}))
    return bouts or [(source, {})]


def classer(blocks, *, ia, client):
    assert ia
    prive = {}
    units, choix_par_id = decouper(blocks), defaultdict(list)
    prive = prive or {}
    if ia:
        # Numérotation locale indépendante. Même un changement du nombre de notes
        # de séance ne modifie pas les données transmises pour l’anamnèse.
        for parents in (True, False):
            groupe = [u for u in units if (u["source"] == SOURCE_ANAMNESE) == parents]
            for debut in range(0, len(groupe), 85):
                originaux = groupe[debut:debut+85]
                lot = preparer(originaux, prive)
                mapping = {i:u["id"] for i,u in enumerate(originaux, 1)}
                for i,u in enumerate(lot, 1):
                    u["id"] = i
                result = client("sort", "", lot,
                                {})
                for r in result.get("extraits", []):
                    if r.get("id") in mapping:
                        choix_par_id[mapping[r["id"]]].append(r)
    rows = []
    for u in units:
        for quote, r in parties(u, choix_par_id[u["id"]], prive if ia else {}):
            ident = r.get("rubrique")
            ident, issue = decision(ident, r.get("statut"), quote, u["source"])
            rows.append(dict(id=f'n{len(rows)+1}', unit=u["id"], source=u["source"], quote=quote,
                             text=quote, section=ident, suggested=ident, issue=issue))
    for parents in (True, False):
        marquer_conflits([r for r in rows if (r["source"] == SOURCE_ANAMNESE) == parents])
    return rows
