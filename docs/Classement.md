# Comment Plume classe les notes

## Ordre de relecture

**Toutes** affiche chaque extrait dans son ordre d’apparition, même en cas de doute, de déplacement ou de mise à l’écart. L’anamnèse vient en premier, suivie des notes libres, de la séance 1, de la séance 2, de la trame et des ajouts manuels hors entretien. Un ajout d’anamnèse est inscrit à la fin de l’entretien. Le menu permet de corriger la destination sans déplacer la fiche dans cette vue.

**À vérifier** suit le plan des destinations proposées, les extraits sans proposition viennent en dernier. **Classées** regroupe les extraits par rubrique. **Écartées** permet de retrouver les passages retirés.

Les premiers mots, les premières phrases et l’évolution du langage rapportés dans l’anamnèse rejoignent **Développement psychomoteur**. **Relation et communication** reste disponible pour les échanges observés en séance. À l’ouverture d’un ancien dossier, les textes à jour sont réunis et à relire. Les versions périmées restent accessibles dans **Notes → Anciens textes à comparer**.

## Corrections dans le classement

Chaque suggestion mentionne la partie et le paragraphe. **Organisation posturale** figure dans **Motricité globale**. Pour compléter l’anamnèse, choisissez un paragraphe de ce groupe dans **Ajouter une observation**. La saisie est inscrite dans le bloc Anamnèse. Une correction de la fiche y remplace la citation correspondante. Les observations des séances restent exclues des rubriques de l’anamnèse.

Les observations des réflexes archaïques rejoignent **Motricité globale → Organisation posturale**. Une formulation incertaine reste à vérifier. Les anciennes conclusions intermédiaires sont conservées hors document dans Notes. Les onglets permettent une consultation gratuite après reprise. Une nouvelle rédaction reprend chaque rubrique assistée pourvue de sources, même corrigée à la main. Après génération, **Restaurer** redonne accès au paragraphe précédent.

La page fixe de fin est extérieure au plan et aux schémas de sortie. Si un texte collé se termine par une copie complète de l’une des trois versions connues de cette annexe, Plume écarte cette copie du classement. Si le texte diffère, vérifiez les passages conservés afin d’éviter un doublon.

## De la dictée à l’API

Le bouton **Classer mes notes** utilise la dictée libre par défaut. Une reprise par titres reste possible sur demande pour un document déjà structuré. Sans IA, le moteur lexical local utilise la ponctuation et les puces. Un simple saut de ligne ne découpe pas une observation.

Avec l’IA, Plume envoie une requête pour l’anamnèse puis une autre pour les notes libres, les deux séances et la trame, si ces sources existent. Chaque document conserve son origine. Les appels sont indépendants. La seconde requête ignore l’anamnèse, et son schéma interdit toute rubrique de l’anamnèse. Dans l’autre sens, un élément de l’entretien peut alimenter le motif, les soins ou une observation directe. Aucun appel de rédaction n’est déclenché à cette étape.

Depuis la version 8, chaque lot de classement transmet le prénom renseigné après confirmation de l’aperçu. Le champ du nom de famille reste exclu des appels à OpenAI. L’aperçu présente les textes partiellement masqués. Les blancs, dont les retours à la ligne, et les puces rondes sont ramenés à de simples espaces. Le modèle reçoit des mots numérotés et peut définir une observation à cheval sur plusieurs lignes ou plusieurs observations dans la même phrase. La ponctuation et les abréviations restent visibles. Il peut aussi faire une erreur. Relisez en particulier les notes télégraphiques, les hypothèses, les changements d’épreuve et les formulations sans sujet.

## Contrat illustré par un exemple fictif

Le serveur appelle `POST https://api.openai.com/v1/responses`. Le modèle de classement par défaut est `gpt-6.3-astra`, avec `reasoning.effort` réglé sur `medium`, `store` à `false` et un schéma JSON strict dans `text.format`. Les notes de la personne sont fournies uniquement dans `input`, sous forme de tableau sérialisé. L’exemple ci-dessous en montre le contenu avant sérialisation.

```json
[{"id":1,"origine":"Notes libres","texte":"1:saute 2:seul 3:marche 4:avec 5:aide 6:(une 7:main) 8:œil 9:dominant 10:G"}]
```

Le modèle prend les deux décisions simultanément. Il délimite chaque fait et propose une rubrique. Une réponse possible est la suivante.

```json
{"extraits":[
  {"id":1,"debut":1,"fin":2,"rubrique":"dynamique","statut":"fait"},
  {"id":1,"debut":3,"fin":7,"rubrique":"dynamique","statut":"fait"},
  {"id":1,"debut":8,"fin":10,"rubrique":"lateralite","statut":"fait"}
]}
```

Les indices incluent le premier et le dernier mot. Chaque document recommence à 1. Les mots sont les groupes de caractères séparés par des espaces ou des puces. Ces indices diffèrent des tokens de facturation. L’application extrait les citations du texte original. Les deux premières observations ont la même destination et restent déplaçables séparément.

## Où modifier le comportement

| Emplacement | Rôle |
| --- | --- |
| `classement.py`, `CONSIGNES` | Définition d’un élément, vérification des frontières, exemple fictif, statut, confusions de rubrique à éviter. |
| `trame.py`, `PLAN` | Pour chaque rubrique, un code, un intitulé et une règle de classement sont joints à la consigne générale. Les expressions régulières restent locales. |
| `classement.py`, `DIRECTIVES` | Dernier paragraphe adapté au bloc parental ou aux séances. |
| `classement.py`, `schema_tri` | Structure de sortie fermée et liste autorisée de rubriques selon la source. |
| `web/serveur.js`, `preparerRequete` | Validation de l’origine et du consentement, numérotation des mots, requête du site privé. |
| `web/navigateur.js`, `classerWeb`, `plagesWeb`, `verifierWeb` | Envoi après confirmation, récupération des citations, détection des incohérences, attribution ou vérification. |
| `classement.py`, `classer`, `plages`, `decision` et `openai_api.py` | Parcours correspondant pour le lanceur Python. |
| `static/plume.js`, `aVerifier` et `static/etat.js` | Ordre de la file de vérification et ajustement manuel des extraits. |

## Contrôles et limites

Une réponse vide, hors limites ou chevauchante rend le document concerné vérifiable en entier. Un intervalle oublié reste visible avec un passage voisin en attente. Certaines précisions parenthétiques ou normatives isolées sont rattachées à leur observation. Deux destinations incompatibles lors de ce rattachement déclenchent une vérification. Ce contrôle n’identifie pas toutes les ambiguïtés sémantiques.

Le modèle propose un statut qualitatif. Une recommandation, une incertitude ou une synthèse peut avoir une destination correcte tout en restant à confirmer. Les choix cliniques, les passages de trame et les contradictions repérées doivent rester sous le contrôle de la praticienne. Les suivis médicaux courants classés en soins appellent une vérification avec la rubrique Santé. La vérification humaine porte aussi sur les observations classées automatiquement.

La précision des rubriques, le rappel des informations et l’exactitude des limites répondent à trois questions différentes. Une observation scindée en deux peut conserver sa bonne rubrique sans avoir les limites attendues. La conservation intégrale du texte ne garantit pas que tous les faits ont été individualisés. Le mode `store: false` n’est pas à lui seul une garantie de confidentialité. N’utiliser que des données autorisées et vérifier le masquage avant envoi.
