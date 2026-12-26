"""Contrôles lexicaux complémentaires. Signaler un doute, jamais corriger un fait."""
import re
MOTIFS_SEMANTIQUES = [
    ["Moment de l’observation à vérifier",
     [r"entre (?:les |deux |2 )?(?:epreuves|activites|taches|exercices)|interclasse|pendant (?:les )?pauses",
      r"en fin de (?:seance|passation)|a la fin (?:de |des )?(?:la |l.)?(?:seance|passation|epreuves)",
      r"au debut|en debut de seance"]],
    ["Support ou matériel différent",
     [r"mur\w*",r"table\w*",r"chaise\w*",r"banc\w*",r"tapis",r"barre\w*",r"coussin\w*",r"ballon\w*",r"cerceau\w*"]],
    ["Généralisation d’une observation ponctuelle",
     [r"toujours|systematiquement|constamment|exclusivement|habituellement|a chaque fois|en permanence",
      r"preference|preferentiellement|dominance|dominant\w*|droitie\w*|gauche[r]\w*"]],
    ["Partie du corps ou cible du geste à vérifier",
     [r"coudes?",r"genoux?",r"nuque",r"menton",r"oreilles?",r"nez",r"talons?",r"chevilles?",r"epaules?",
      r"poignets?",r"orteils?",r"pouces?",r"index",r"auriculaire",r"annulaire",r"front",r"joues?",r"hanches?",
      r"trous?",r"cible\w*"]]
]
def vigilance(a,b):
    for message,motifs in MOTIFS_SEMANTIQUES:
        def present(t):
            return {i for i,r in enumerate(motifs) if re.search(r"\b(?:"+r+r")\b",t)}
        x,y=present(a),present(b)
        if (y-x) or (message.startswith("Moment") and x-y):
            yield message
