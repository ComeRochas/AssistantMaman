# Le bilan final dans Plume 8

## Parcours de la praticienne

1. Dans **Bilan**, corriger et marquer comme relue chaque rubrique utilisée. Si une observation a été volontairement écartée, vérifier qu’elle a aussi disparu du texte. Une rubrique vide et relue sera omise.
2. En bas de page, ouvrir **Préparer le bilan final**. Les deux champs sont facultatifs. On peut par exemple demander de « mettre en valeur les stratégies utilisées en classe » pour la synthèse, puis de « privilégier des objectifs progressifs » pour le projet. Un fait nouveau doit d’abord être ajouté dans la rubrique concernée, puis relu.
3. Choisir l’indication de suivi. Cliquer sur **Générer la synthèse**, contrôler le contenu de l’aperçu et confirmer l’envoi.
4. Dans **Bilan final**, déplier **Analyse clinique intermédiaire**. Vérifier les points de vigilance, les besoins repérés et les liens vers les rubriques du bilan. Relire le texte proposé, le modifier librement, puis cliquer sur **Valider la synthèse**.
5. Le cas échéant, choisir **Générer le projet**. Vérifier dans l’aperçu la version corrigée de la synthèse et la consigne du projet. Contrôler chaque axe, le modifier si besoin, puis choisir **Valider le projet** et exporter le document.

La rédaction à la main reste disponible, y compris sans IA. La validation engage la praticienne. Les contrôles techniques ne permettent pas de vérifier à eux seuls la justesse d’un lien clinique.

| Indication choisie | Effet |
| --- | --- |
| À discuter | Choix initial. La proposition reste conditionnelle. |
| Suivi envisagé | La proposition présente des axes de travail par ordre de priorité. |
| Non indiqué | Plume ne génère et n’exporte aucun projet. Un projet déjà écrit reste dans le dossier. Pour le reprendre, changer l’indication et le relire. |

Les orientations renseignées manuellement restent distinctes. Si la praticienne souhaite expliciter une absence d’indication, elle peut le faire dans le texte de la synthèse avant sa validation.

## Les appels à OpenAI

Un premier parcours complet utilise trois appels, hors nouvel essai. Les deux premiers suivent la confirmation de l’aperçu de la synthèse. Le troisième demande une action séparée après validation. Le réglage Python `PLUME_FINAL` vaut par défaut `gpt-6.3-astra`, avec un effort de raisonnement moyen. Le site privé utilise le même modèle. Les requêtes passent par l’API Responses avec `store: false` et un schéma JSON strict.

| Appel | Données envoyées | Réponse attendue |
| --- | --- | --- |
| Analyse | Rubriques non vides du bilan relu, prénom et, si renseignés, pronom, âge et classe | Repères classés par nature, besoins, rubriques sources, vigilances et thèmes principaux |
| Synthèse | Même bilan, même contexte, fiche d’analyse, consigne de synthèse et deux extraits de synthèses | Texte narratif en paragraphes avec rubriques sources et éventuelles vigilances |
| Projet | Même bilan, même contexte, fiche d’analyse, synthèse validée telle que corrigée, indication de suivi, consigne de projet et deux extraits de projets | Axes hiérarchisés associés chacun à un besoin et à ses rubriques sources, éventuelles vigilances |

Plume reconstruit ces demandes à partir des textes affichés et relus. Elle écarte les notes brutes, les fiches du classement, les versions précédentes et les textes de conclusion du corps du bilan. Les instructions propres à la synthèse et au projet ne sont jamais échangées. L’analyse se fait sans ces consignes et sans exemples.

Les [consignes communes et les trois consignes spécifiques](../conclusions.py) distinguent observations, propos rapportés, résultats et hypothèses. Elles demandent de signaler les contradictions, les informations insuffisantes et les demandes incompatibles avec le bilan. L’analyse doit hiérarchiser les besoins et les ressources. La synthèse relie les faits pertinents en évitant de répéter le plan. Le projet reste centré sur les besoins étayés et laisse les décisions de suivi à la praticienne.

## Les modèles de style

Sur le site privé, six paires d’extraits courts ont été adaptées à partir des bilans de référence. Les identifiants et les détails personnels distinctifs ont été retirés. Les rapports complets ne sont pas joints aux appels. Le serveur compare les thèmes de chaque exemple aux quatre premiers thèmes de l’analyse. Une correspondance rapporte respectivement 5, 4, 3 ou 2 points selon le rang du thème. Le serveur garde les deux meilleurs exemples et envoie uniquement le passage de la partie en cours. Les exemples servent à guider le ton, la progression et la formulation. Ils ne constituent pas une source de faits.

Le dépôt public contient uniquement des exemples fictifs. Conserver la version personnalisée de `exemples_prives.json`, les coordonnées et le paquet serveur privé hors du dépôt public.

## Corriger ou reprendre un dossier

- **Modifier le bilan** rend la fiche d’analyse obsolète. La prochaine génération recalculera cette fiche. Les textes précédents restent disponibles pour comparaison et doivent être validés à nouveau.
- **Modifier la synthèse ou sa consigne** impose de revoir le projet. Le texte du projet est conservé.
- **Modifier seulement la consigne du projet ou l’indication** préserve la synthèse validée.
- **Régénérer** réutilise la fiche si elle correspond au bilan actuel. Dans ce cas, un seul appel suffit pour la partie demandée. Comparer les versions avant de remplacer le texte. **Restaurer** permet de retrouver la proposition précédente après remplacement.
- **Consulter les sources** dans « Repères dans le bilan » avant de retoucher une proposition. Après une modification manuelle, les correspondances automatiques ne sont plus affichées pour ce texte.

Le [navigateur](../static/dossier-final.js) contrôle la relecture et la cohérence des versions. Le [relais du site](../static/final.js) limite les références possibles aux rubriques fournies. Un axe sans besoin référencé ou sans rubrique en commun avec ce besoin est refusé. Une valeur numérique absente du texte et de l’âge renseigné entraîne une alerte. Ces vérifications laissent passer des erreurs possibles, notamment des oublis, une inversion de sens ou une hypothèse insuffisamment étayée.

## Confidentialité et exports

Le prénom accompagne aussi le classement, la rédaction et la seconde lecture après confirmation. Le champ du nom de famille n’est pas communiqué au modèle. Le masquage dans le texte reste partiel. Contrôler les noms de tiers, les lieux, les coordonnées et tout autre détail identifiant dans chaque aperçu.

L’analyse, les liens, les consignes et les points de vigilance sont exclus du PDF, du Word et de l’impression. Ils peuvent être conservés dans le dossier de travail, son historique local et les sauvegardes chiffrées `.plume`. Ne partager avec les destinataires que le compte rendu vérifié. L’historique est accessible aux personnes qui disposent de la même session du navigateur.
