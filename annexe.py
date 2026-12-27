"""Annexes connues du cabinet, en dehors des rubriques de rédaction."""
import re
ANNEXE = {
  "titre": "PRINCIPES DU BILAN PSYCHOMOTEUR",
  "intro": "Le bilan psychomoteur est une évaluation, à un instant donné, des potentiels praxiques, sensoriels, kinesthésiques, émotionnels et relationnels d’une personne. Il s’agit d’une lecture du corps en situation dynamique et statique. Il se compose d’un entretien qui retrace l’anamnèse du sujet, puis d’une évaluation grâce à des épreuves et tests standardisés, couplés à une observation fine des interactions et de la dynamique globale du patient.",
  "legende": "Epreuves utilisés pour ce bilan :",
  "tests": [
    "Échelle NP-MOT Batterie d'évaluation des fonctions neuro-psychomotrices de l'enfant",
    "Échelle DF-MOT 13-48 mois Évaluation qualitative du développement moteur fonctionnel du jeune enfant",
    "Test M-ABC 2 Batterie d’évaluation de la performance motrice chez l’enfant",
    "Test EMG Évaluation de la motricité gnosopraxique distale",
    "Échelle BHK Évaluation rapide et étalonnée de l’écriture chez l’enfant",
    "Figure complexe de Rey",
    "Somatognosie Évaluation étalonnée de la connaissance du vocabulaire corporel (Bergès)",
    "Epreuve graphique d’organisation perceptive de Santucci / de Bender",
    "Items du Bilan de Marthe Vyl",
    "Observation clinique Évaluation qualitative des habiletés motrices, des compétences émotionnelles, des fonctions exécutives en situation libre ou dirigée",
    "Test de reconnaissance émotionnelle Évaluation étalonnée de l’identification émotionnelle (Unige)",
    "Questionnaire DCDQ-FE sur le développement de la coordination Dépistage du trouble développemental des coordinations (TDC)",
    "Test BMT-i Batterie d'évaluation des apprentissages et des fonctions cognitives"
  ],
  "mention": "Ce compte-rendu de bilan psychomoteur est une pièce du dossier médical. Conformément aux dispositions prévues par la loi du 4 Mars 2002, le patient ou son(ses) représentant(s) léga(ux)l en dispose(nt) librement. Nul n’est en droit de le consulter ou de l’obtenir sans avoir recueilli préalablement le consentement du patient ou de son(ses) représentant(s) léga(ux)l."
}

def gabarits():
    a = ANNEXE
    recente = a["tests"]
    huit = [recente[i] for i in (0, 1, 2, 3, 6, 7, 8, 9)]
    huit[5] = huit[5].replace("Santucci / de Bender", "Bender/Santucci")
    sept = [t.replace("Bender/Santucci", "Santucci") for t in huit if "DF-MOT" not in t]
    for tests in (recente, huit, sept):
        yield " ".join([a["titre"], a["intro"], a["legende"], *tests, a["mention"]])


def sans_annexe(texte):
    """Retirer uniquement la page type reconnue en fin de document. Ne modifier aucune citation."""
    debut = max((m.start() for m in re.finditer(r"\bPRINCIPES\s+DU\s+BILAN\s+PSYCHOMOTEUR\b", texte)), default=-1)
    if debut >= 0 and " ".join(texte[debut:].split()) in gabarits():
        return texte[:debut].rstrip()
    return texte
