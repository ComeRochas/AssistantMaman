# Plume 2 • Essais du 26 décembre 2026

Les 117 réponses recueillies par l’API Responses portent uniquement sur des données fictives. Les textes des bilans, les images des fiches, les noms et le dossier de référence sont restés hors des appels. Résultats du moteur Python. Aucun envoi payant depuis le site privé. Une exécution par condition, sauf les réessais ciblés. Ces essais de développement ne mesurent pas la fiabilité en cabinet.

## Classement

Le score exige une destination identique à la référence. Une abstention injustifiée compte comme une erreur, même lorsque la rubrique suggérée est la bonne. La précision compte les seules affectations automatiques. Les lignes marquées « à vérifier » nécessitent une décision avant la rédaction.

| Condition | Exact sur 162 | Rappel des faits classables | Précision des affectations | Attentes justifiées | Dictée, séparation et rubrique |
| --- | ---: | ---: | ---: | ---: | ---: |
| Astra 6.3, version initiale | 157/162 | 136/141 | 136/137 | 21/21 | 24/24 selon l’ancienne règle |
| Astra 6.3, blocs isolés | 161/162 | 140/141 | 140/140 | 21/21 | 24/24 |
| Sol 6.2, blocs isolés | 161/162 | 140/141 | 140/140 | 21/21 | 22/24 |
| Sans API, règles actuelles | 156/162 | 135/141 | 135/135 | 21/21 | 24/24 |

Les modèles ont reçu les notes et les critères de classement, sans étiquettes de référence. Six cas recomposés d’après des motifs des bilans, un cas d’incohérences et un cas de formulations moins courantes. Les cas 01 à 08 ont respectivement 20, 20, 20, 16, 16, 20, 20 et 30 notes. Les deux modèles corrigés classent parfaitement les sept premiers, puis 29/30. Sur les 141 faits classables, l’étiquette brute proposée par Astra passe de 140 à 141 bonnes suggestions. Le statut de prudence bloque encore une proposition. Les décisions brutes et les contrôles sont séparés dans classement.csv.

La dictée de stress associe deux faits par phrase. Quatre faits parentaux saisis hors Anamnèse doivent désormais rester en attente. Sol fusionne deux faits pourtant tous deux destinés à cette file. Cette petite différence motive le choix d’Astra pour le tri, sans établir de supériorité générale.

### Diagnostic et corrections

| Observation | Première décision | Changement et résultat |
| --- | --- | --- |
| Temps social non testé, attention auditive non évaluée ou non passée | Trois renvois en attente | Conserver la non-passation telle quelle dans le domaine nommé, sans la convertir en échec. Les trois sont classées. |
| Préfère rester debout à table durant la séance | Posture | Distinguer une préférence pendant les tests d’une analyse des appuis. Affectation à Passation. |
| « ortho 1 fois par semaine depuis septembre » | Soins suggéré, libellé ambigu | Maintenir la relecture. Le mot ne permet pas de choisir une profession. La référence synthétique développe à tort l’abréviation sans confirmation. |
| « à quatre pattes vers 11 mois » | Bonne proposition du modèle mais contrôle local indécis | Le contrôle tient compte de l’âge d’acquisition et des nombres écrits en lettres. Le nouveau dossier passe de 47/48 à 48/48 après réessai Astra. Sol obtient 48/48 après correction. |

Les deux dossiers contradictoires contiennent les mêmes quatre extraits dans Anamnèse et des informations différentes ailleurs. Les lots d’anamnèse sont identiques, les quatre classements aussi. Ils comprennent le sommeil, le développement, l’observation pendant l’entretien et le motif. Aucune note extérieure n’est affectée aux 16 rubriques protégées. Les contrôles incluent aussi les mises en échec volontaires d’un faux client, les ajouts manuels et les sources modifiées.

## Rédaction et style

Les textes sont produits à partir du classement de référence pour isoler l’effet du rédacteur. Une consigne et un exemple fictif par sous-partie parmi 49. Dix rubriques de décision ou d’annexe sont laissées à la praticienne. Aucune copie intégrale d’un bilan dans les instructions.

Sur le dossier 01, les 19 observations retenues sont citées dans les 18 sous-parties. Les nombres et les côtés concordent en tant qu’ensembles, contrôle qui ne garantit pas les bonnes associations. Deux alertes ont été produites. L’une appelle à vérifier la droite et la gauche. L’autre signale une précision non étayée sur le trou d’une perle. Après correction, la proposition est « Lors de l’enfilage de perles sur un lacet, la visée de l’enfant est précise. » Le terme technique « ballant » a aussi été rétabli et retesté. Voir redaction-01.csv.

Sur six paires de paragraphes dans style.csv, les débuts de phrase systématiques donnant le numéro de la séance disparaissent. L’approximation « vers 16 mois » est conservée et la rédaction distingue les côtés avec leurs durées. Il reste des répétitions et des alertes parfois inutiles. Le contrôle automatique de la séance et la reformulation de « pression » méritent notamment une relecture. Aucun score de ressemblance n’est attribué sans l’avis de la praticienne. Les colonnes de préférence et de retouches sont prévues pour elle.

Le test distinct de 30 phrases simulées a d’abord signalé 16/20 altérations et 2/10 textes fidèles. Les contrôles du moment, du support, des généralisations et de la cible ont été renforcés sur ces mêmes cas. Avec ces corrections, 20/20 altérations sont signalées et 2/10 textes fidèles reçoivent une alerte. Il s’agit d’une régression logicielle sur des erreurs connues. Aucun taux d’hallucination général ne peut être tiré de ces chiffres.

## Consommation observée

| Dossier 01 | Appels | Entrée | Sortie | Estimation USD |
| --- | ---: | ---: | ---: | ---: |
| Tri, Astra | 2 | 5 983 | 394 | 0,063624 |
| Rédaction, Sol | 18 | 13 302 | 752 | 0,034124 |
| Seconde lecture, Sol | 18 | 5 654 | 326 | 0,014568 |
| Total | 38 | 24 939 | 1 472 | 0,112316 |

Les appels du dossier 01 sont additionnés par étape. La rédaction reçoit le classement de référence, qui coïncide ici avec les résultats du tri. C’est un exemple court. Pour 30 sous-parties aussi brèves, en conservant la même charge de tri et le même coût moyen par rubrique, la projection est d’environ 0,145 USD pour 62 appels. Un texte long, plusieurs lots, une régénération et les reprises peuvent augmenter le coût. À titre d’hypothèse pour un dossier plus dense, 10 000 jetons en entrée et 4 000 en sortie avec Astra, puis 48 000 en entrée et 9 000 en sortie avec Sol donnent environ 0,426 USD hors cache.

Les huit tris isolés coûtent ensemble environ 0,512 USD avec Astra et 0,147 USD avec Sol. Pour l’ensemble des 117 appels des différentes séries, le décompte est de 197 006 jetons d’entrée et 19 722 de sortie pour une estimation de 1,515664 USD, hors taxes, majorations ou conditions de compte. Ce n’est pas une facture.

Prix standard par million de jetons, contexte court, dans l’ordre entrée ordinaire, cache lu, écriture 30 minutes, écriture 12 heures, sortie. Astra 6.3 vaut 8 / 0,40 / 10 / 20 / 40 USD et Sol 6.2 vaut 2 / 0,10 / 2,50 / 5 / 10 USD. On retranche les lectures et écritures du total d’entrée avant de tarifer séparément chaque catégorie. Le détail figure dans consommation.csv.

- [Tarifs OpenAI](https://developers.openai.com/api/docs/pricing)
- [Calcul du cache](https://developers.openai.com/api/docs/guides/prompt-caching)

## Fichiers et reproductibilité

Les séries v1, v2, v3 et sol désignent la première version, la version isolée, les trois réessais ciblés et le comparatif de classement avec Sol. reponses.json contient les données fictives des requêtes et les sorties structurées. La commande python3 rejouer.py réapplique les contrôles actuels aux réponses existantes, sans requête réseau. Les scores historiques des CSV correspondent au code de chaque passage. Voir le dossier parent pour lancer de nouvelles mesures.
