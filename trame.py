"""Plan ordonné. Chaque ligne lie la rubrique à son périmètre et à des indices locaux."""
import re
import unicodedata

SOURCES = ["Notes libres", "Anamnèse", "Séance 1", "Séance 2", "Trame à vérifier"]
PLAN = []
RUBRIQUES = {}
INDICES = {}
MANUEL = set()


def groupe(titre, court, lignes):
    items = []
    PLAN.append(dict(title=titre, label=court, items=items))
    for ligne in lignes.strip().splitlines():
        ident, nom, regle, indices = [x.strip() for x in ligne.split("|", 3)]
        manuel = ident.startswith("*")
        ident = ident.lstrip("*")
        if manuel:
            MANUEL.add(ident)
        item = dict(id=ident, label=nom, rule=regle, manual=manuel)
        assert ident not in RUBRIQUES
        items.append(item)
        RUBRIQUES[ident] = item
        INDICES[ident] = re.compile(r"\b(?:" + indices + r")")


groupe("Demande et contexte", "Demande", r"""
motif | Motif de la demande | Ce qui motive le bilan, demandeur et plainte initiale. | motif\b|demande (?:de |du )?bilan|adresse[e]? par|consulte pour
soins | Autres bilans et soins | Bilans, accompagnements déjà réalisés ou en cours. Garder la source. | ortho\b.*(?:fois|semaine|mois)|suivi (?:en |par |ortho|psy)|bilan (?:orl|orth|psy|opht)|consultation (?:orl|opht)|deja vu
""")
groupe("Anamnèse", "Anamnèse", r"""
famille | Environnement familial | Fratrie, lieu de vie et organisation familiale. | fratrie|vit (?:avec|chez)|garde alternee|soeur|frere|parents separes
naissance | Grossesse et naissance | Grossesse, terme, accouchement et période périnatale. | grossesse|a terme|naissance|cesarienne|accouchement|prematur|voie basse
sante | Santé générale | Antécédents et santé rapportés, sans diagnostic nouveau. | sante|otite|bronchio|hospitalis|rgo\b|rhinopharyng|anteced
alimentation | Alimentation | Tétées, diversification, textures et repas. | repas|aliment|allait|mange|biberon|diversif|tetee
sommeil | Sommeil | Endormissement, réveils et rythme de sommeil. | sommei|endorm|s.endort|reveils?|nuits?\b|sieste|coucher
developpement | Développement psychomoteur | Acquisitions motrices racontées, âges, déplacements précoces, vélo. | acquisition.*marche|a marche|marche (?:autonome |seul[e]? )?(?:a |vers )?\d+ ?(?:m\b|mois|an)|marche .{0,30}(?:vers |a )\d+ mois|debut.*marche|premiers pas|retournement|petit[e]? .*ramp|velo|(?:quatre|4) pattes (?:a |vers |des )?\d+ *(?:m\b|mois|an)
proprete | Maîtrise sphinctérienne | Propreté, continence, besoin d’aide aux toilettes. | proprete|continence|sphinct|toilett|accident.*(?:nuit|jour|urin)|encopre|enures
langage | Langage | Histoire des premiers mots et phrases. | langage|premiers mots|premieres phrases|a parle
sensoriel | Particularités sensorielles au quotidien | Réactions sensorielles décrites par l’entourage. | sensori|bruits?|odeurs?|etiquettes?|toler.*texture|sensib.*(?:son|touch|lumiere)
garde | Mode de garde | Crèche, assistante maternelle, séparations précoces. | creche|nounou|assistante maternelle|mode de garde
ecole | Scolarité | Adaptation scolaire, apprentissages et remarques de l’enseignant. | ecole|scolari|enseignant|maitresse|en classe|apprentissages|instit\b
social | Relations avec les pairs | Interactions avec les autres enfants, hors passation. | pairs|camarade|copain|copine|amities|recreation
loisirs | Activités extrascolaires | Sports et loisirs pratiqués habituellement. | extrascolaire|extra.scolaire|atelier (?:de |d.)?(?:peinture|theatre|dessin|artistique)|club|danse le|piscine
autonomie | Autonomie et vie quotidienne | Toilette et habillage rapportés, gestes du quotidien. | autonomie|autonome|s.habill|se lave|quotidien|aide.*habill|habillage (?:avec|sans) aide
jeumaison | Jeu à la maison | Jeux et intérêts habituels décrits par les proches. | joue (?:avec|a|souvent)|aime (?:jouer|les jeux)|jeux? (?:a la maison|de construction|prefere)
emotions | Expression et régulation émotionnelle | Émotions, apaisement et stratégies relatés par les proches. | emotion|frustration|colere|s.apais|pleurs|angoisse|se calme
""")
groupe("Observations transversales au cours du bilan", "Observations", r"""
entretien | Durant l’entretien | Ce que j’observe de l’enfant pendant la rencontre avec les parents. | (?:pendant|durant|a|lors de) l.entretien|durant la rencontre
passation | Au cours des épreuves | Relation, engagement, compréhension et disponibilité observés au fil des séances. | en seance|passation|durant (?:les|le) (?:epreuves|bilan)|cooper|investi|consignes?|souri|applique|se decourage|entre les epreuves|disponibilite
""")
groupe("Régulation tonique et posturale", "Tonus", r"""
fond | Tonus de fond | Ballant, extensibilité, détente passive et latéralité tonique à l’examen. | tonus (?:de )?fond|ballant (?:des? |du )?(?:poign|chevill|pied)|extensibil|mobi\w* passiv|lateralite tonique|relachement passif
soutien | Tonus de soutien | Résistance aux poussées, maintien axial lors du déséquilibre provoqué. | poussees?|tonus (?:de )?soutien|resist.*(?:tronc|assis)
action | Tonus d’action | Syncinésies en mouvement, marionnettes et diadococinésies. | syncin|diadoc|marionnettes|tonus d.action
*retenir_tonus | Ce que l’on retient | Conclusion tonique formulée par la praticienne. | retenir tonus
""")
groupe("Intégration du schéma corporel", "Schéma corporel", r"""
corps | Connaissance des parties du corps | Somatognosie, désignation ou dénomination et image du corps. | somatogn|parties du corps|nomme .*corps|designe .*coude|image du corps
dessin | Dessin du bonhomme | Contenu et organisation de la représentation humaine. | dessin (?:du |de |d.un )?(?:corps|bonhomme|lui|soi|personnage)|dessine (?:un |le |son )?(?:bonhomme|visage)|autoportrait|se dessine|bonhomme
puzzle | Puzzle du corps | Assemblage et orientation du corps humain uniquement. | puzzle (?:du |de |d.un )?(?:corps|corporel|garcon|fille|humain)
imitation | Imitation de gestes | Imitation des bras, mains et doigts, en miroir ou en direct. | imit.*(?:bras|doigt|main|geste|miroir)|gestes (?:des? |simples|complexes|en miroir)|reproduit .*gestes
postures | Imitation de postures | Postures du corps entier en miroir ou en vérité. | imit.*posture|postures? (?:en |statiques?)
gnosies | Gnosies tactiles digitales | Discrimination du doigt stimulé. | gnosie.*(?:tact|digit)|doigt.*(?:stimule|touche)|discrimination tactile|tactile digitale
*retenir_corps | Ce que l’on retient | Conclusion de la praticienne sur le schéma corporel. | retenir schema
""")
groupe("Modulation sensorielle", "Modulation sensorielle", r"""
modulation | Modulation sensorielle | Réactions sensorielles mises en évidence au bilan ou analyse sensorielle explicite. | modulation sensorielle|propriocept|pressions profondes|stimulations? (?:sensori|vestibul)|en seance.*bruit
""")
groupe("Compétences posturo-motrices et coordinations globales", "Motricité globale", r"""
posture | Organisation posturale | Posture habituelle observée, appuis au sol, axe, pieds, genoux. | assise? au sol|posture assise|position assise|appui palmaire|organisation posturale|tailleur|valgum|voute plantaire
dynamique | Coordinations motrices globales dynamiques | Ramper, quatre pattes, marche y compris sur ligne ou sur pointes, course et sauts observés. | march[e]? (?:sur|avant|arriere|ligne|en ligne|talons|pointes|spontan)|marche$|court\b|courir|course|sauts?|quadruped|(?:quatre|4) pattes|rampe|ramper|deplacement au sol|cloche.pied|parcours moteur
statique | Équilibre statique | Maintien immobile, appui unipodal, équilibre sur pointes à l’arrêt. | equilibre (?:stat|sur|pied|unip)|unipod|pieds joints.*(?:ferm|yf)|station sur|immobile sur|(?:tenir|tient|reste|appui) sur (?:un|1) pied|maintien sur|bipodal
ballon | Coordinations visuo-motrices | Lancer, réception, visée, rebond, balle, ballon ou sac lesté. | ball(?:on|e)s?\b|sac(?:het)? leste|attrap|lancer|rebond|shoot
dissociation | Dissociations motrices | Séquences segmentaires coordonnées et automatisation hors rythme imposé. | dissoc|tic.tac|escrimeur|animal prehist|arbre.riviere
*reflexes | Réflexes archaïques | Ne conserver que les constats explicitement choisis par la praticienne. | reflexe|moro|rtac|rtsc|babinski|galant
*retenir_global | Ce que l’on retient | Conclusion motrice explicite de la praticienne. | retenir (?:motricite )?globale
""")
groupe("Habiletés oculo-manuelles et motricité fine", "Motricité fine", r"""
dexterite | Dextérité digitale et praxies manuelles | Opposition, pince isolée, déliement, prono-supination, qualité des gestes symboliques. | oppos.*pouce|pouce[ /-]*(?:index|autres|doigts)|prono.?supi|delie.*digit|pince (?:fine|superieure)|gestes? mime|dexterite|coordinations? bi.?manuelle
oculo | Coordinations oculo-manuelles | Manipulations guidées par le regard, laçage, perles, cubes, jetons et puzzle ordinaire. | jetons?|tirelire|perles?|lacet|chevilles? a placer|cubes?|encast|transvas|devisser|vissage|puzzle|enfil|poursuite (?:visu|ocul)
graphisme | Graphisme et écriture | Posture au bureau pendant la trace, crayon, feuille, trajet, formes et écriture. | graphis|crayon|trace|stylo|feuille|ecriture|ecrit |suivi (?:de |du )?trajet|frises?|formes geometriques|copie (?:de |du )?(?:figure|triangle|carre)
habillage | Praxies de l’habillage | Habillage réellement observé en séance, boutons et fermetures. | praxies? .*habillage|bouton|fermeture eclair|enfile (?:son|sa|ses)|retire (?:son|sa|ses)
bucco | Praxies bucco-linguo-faciales | Mouvements volontaires des lèvres, des joues et de la langue. | bucco|gonfl.*joue|claqu.*langue|souffl.*(?:bougie|joue)|tir.*langue
*retenir_fin | Ce que l’on retient | Conclusion explicite sur la motricité fine. | retenir (?:motricite )?fine
""")
groupe("Latéralité", "Latéralité", r"""
lateralite | Latéralité | Préférences fonctionnelles manuelle, oculaire et pédestre évaluées. Ni repérage D/G, ni main du crayon seule. | lateralite|dominance|oeil (?:directeur|dominant)|prefer.*oeil (?:droit|gauche)|preference (?:manuelle|oculaire|pedestre)|usuelle? (?:manuelle|oculaire)|droitier|gaucher
""")
groupe("Organisation spatiale", "Espace", r"""
espace | Repères et ajustement à l’espace | Vocabulaire spatial, se placer, adapter ses pas ou reproduire un parcours. | reperes? (?:spat|dans l.espace)|notions? spat|nombre de pas|ajust.*(?:distance|pas)|placement.*chaise|adapt.*espace|vocabulaire spatial|repro.*parcours
orientation | Orientation spatiale | Droite et gauche sur soi, autrui ou objets, croisement, orientation sur plan. | droite (?:et |ou |/ ?)?gauche|d ?/ ?g|sur (?:(?:l[ae] )?plan|soi|autrui)|(?:droite|gauche) sur (?:lui|elle|moi)|orientation|ligne mediane|reversibilite|plan (?:reussi|echoue)|(?:2|3|trois) objets
""")
groupe("Organisation temporelle", "Temps", r"""
temps | Repères temporels | Temps social, jours, mois, chronologie et routines comme repères. | jours (?:de la )?semaine|reperes? (?:de temps|temp)|temps social|chronologie|hier.*demain|saisons|mois de l.annee
rythme | Organisation rythmique | Tempo, frappes, synchronisation sur métronome et rythmes reproduits. | rythm|tempo\b|metronome|frappes?|synchronisation.*marche
""")
groupe("Régulation tonico-émotionnelle", "Régulation émotionnelle", r"""
regulation | Régulation tonico-émotionnelle | Émotions et stratégies corporelles observées en séance, hors récit parental. | tonico.emotion|en seance.*(?:apaise|colere|emotion)|apaisement en seance
""")
groupe("Relation et communication", "Communication", r"""
communication | Relation et communication | Modalités d’échange, pointage et langage observés et spécifiquement évalués. | pointage|communication|langage (?:expressif|receptif)|attention conjointe
""")
groupe("Fonctions exécutives et attentionnelles", "Attention", r"""
attention | Attention et fonctions exécutives | Épreuve dédiée d’attention, d’inhibition, de flexibilité ou de planification. | attention (?:auditive|selective|visuelle|soutenue)|inhibition|flexibilite mentale|fonctions? executiv
""")
groupe("Activité ludique", "Jeu en séance", r"""
jeu | Activité ludique | Jeu libre et scénarios directement observés en séance. | jeu libre|jeu spontane|jeu en seance|cache.cache|en seance.*joue|scenario
""")
groupe("Synthèse et hypothèses de compréhension", "Synthèse", r"""
*synthese | Synthèse et hypothèses de compréhension | Texte de synthèse explicitement fourni par la praticienne. | synthese|hypothese de comprehension
""")
groupe("Projet de soin psychomoteur", "Projet de soin", r"""
*projet | Projet de soin psychomoteur | Objectifs et modalités de soin explicitement formulés par la praticienne. | projet de soin|axes? de (?:soin|travail)|je propose un suivi
*orientations | Orientations | Préconisations et orientations explicitement dictées. | recommand|je conseille|preconis|orientation vers
""")
groupe("Principes du bilan psychomoteur", "Annexe", r"""
*principes | Principes du bilan psychomoteur | Notice générale de la praticienne. | principes du bilan
*epreuves | Épreuves utilisées pour ce bilan | Liste confirmée par la praticienne, sans déduire une batterie d’un exercice. | epreuves utilisees|tests utilises|batteries utilisees
""")


SOURCE_ANAMNESE = 1
ANAMNESE = frozenset(r["id"] for r in PLAN[1]["items"])
for r in RUBRIQUES.values():
    r["anamnese"] = r["id"] in ANAMNESE


def simple(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.lower())
                   if not unicodedata.combining(c)).replace("œ", "oe").replace("’", "'")
