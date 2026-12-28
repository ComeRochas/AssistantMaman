# Rédiger un paragraphe dans Plume 9

## Ce que voit le modèle

La première requête traite en une fois tous les éléments validés d’une même rubrique. Elle contient son libellé, les observations avec leurs identifiants et leur provenance, le prénom et éventuellement le pronom, ainsi que deux passages de référence pour cette rubrique. Seules les notes de l’entretien peuvent alimenter une rubrique de l’anamnèse. Le modèle reçoit les consignes générales de `redaction.py` et celles de la rubrique dans `style.py`.

Chaque phrase produite indique ses sources. Une même phrase peut regrouper plusieurs constats. On conserve ainsi la possibilité de remonter aux observations sans imposer une succession de phrases isolées. Les consignes demandent de varier le sujet, de respecter les élisions et de distinguer ce que la famille rapporte de ce que la praticienne observe. Un exemple n’est jamais une preuve concernant l’enfant.

**Reformuler** ajoute le texte affiché et demande deux variantes au cours du même appel. Plume écarte les copies, y compris les changements de ponctuation seuls. L’utilisateur compare la proposition avec la version existante et décide de l’adopter. Pour ajouter une information clinique à reprendre dans une prochaine rédaction, la saisir dans Classement.

## Harmonisation du style

Dans **Réglages**, l’option **Harmoniser le style après rédaction** ajoute un appel par rubrique. Les deux appels utilisent par défaut `gpt-6.2-sol` avec un effort faible. Pour N rubriques assistées, on prévoit N appels sans harmonisation, 2 × N avec. Le classement et le bilan final sont comptés séparément. Les orientations sont rédigées à la main.

Cette passe reçoit les deux passages de la rubrique, les observations validées et la première proposition avec ses sources. Elle peut alléger la syntaxe, les enchaînements ou le rythme. Un texte déjà approprié peut rester inchangé. La réponse attendue contient uniquement des phrases avec leurs références.

Le programme vérifie que le nombre de phrases et les références restent identiques. Il compare notamment les mesures, les côtés, certains marqueurs de négation, d’incertitude ou d’attribution et la proportion de mots modifiés. Une retouche trop importante ou indisponible laisse la rédaction initiale en place. Après une retouche acceptée, **Avant harmonisation** montre la première version. **Restaurer** revient à la version précédente du paragraphe lors d’une nouvelle rédaction.

Les vérifications locales permettent de repérer des écarts. Elles peuvent rejeter une bonne formulation ou laisser passer un contresens. La praticienne reste responsable de la relecture.

## Références de style

Pour les 48 rubriques assistées, `styles_prives.json` fournit deux extraits distincts par rubrique. Chaque entrée précise sa provenance rédactionnelle. La version personnalisée comporte 89 passages adaptés de six bilans et 7 reconstitutions signalées, faute de deux passages utilisables pour chaque rubrique. Les reconstitutions concernent le puzzle du corps, l’imitation de postures, l’orientation spatiale et l’attention. Les extraits sont dépourvus de noms propres des patients. Le relais du site privé ajoute ces passages à la demande. Le navigateur ne télécharge pas la bibliothèque.

La version publique utilise les exemples fictifs de `style.py` et `styles_fictifs.json`. Les fichiers personnalisés restent privés. Le mode autonome fonctionne sans modèle. Les exemples de synthèses et de projets ont leur propre sélection, détaillée dans [Bilan final](Bilan-final.md).

## Code et essais

La version locale utilise `redaction.py`, `style.py`, `openai_api.py`. Le site assemble ces consignes dans `web/construire.py`, prépare les requêtes dans `web/serveur.js` et contrôle les propositions dans `web/navigateur.js`. Les deux chemins utilisent l’API Responses avec un schéma JSON strict et `store=false`. Le réglage interne `audit` est conservé pour relire les anciennes préférences. Il commande l’harmonisation. Les tests de la version 9 contrôlent les entrées, la conservation de la première version et le refus des modifications à risque.
