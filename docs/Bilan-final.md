# De la relecture au bilan final

Après avoir corrigé les paragraphes de **Bilan**, marquez chaque rubrique comme relue. Les deux consignes en bas de page sont facultatives. On peut les laisser vides. Un fait nouveau doit être ajouté au bilan et relu. Les consignes servent à choisir les points à mettre en lumière, la nuance et le ton.

## Trois demandes distinctes

Le site et le lanceur utilisent par défaut `gpt-6.3-astra` avec un effort de raisonnement moyen pour les trois tâches. Les appels emploient l’API Responses, un format JSON strict et `store=false`.

| Demande | Contenu transmis | Résultat |
| --- | --- | --- |
| Analyse | Corps relu et corrigé avec identifiants, prénom, pronom, âge et classe si renseignés | Fiche consultable, reliée aux rubriques |
| Synthèse | Même corps relu et contexte, fiche, consigne de synthèse si renseignée, trois synthèses de référence | Paragraphes avec leurs rubriques d’appui |
| Projet | Corps relu, contexte, fiche, synthèse effectivement validée, indication de suivi, consigne du projet si renseignée, deux projets de référence | Axes reliés à des besoins identifiés et aux rubriques correspondantes |

Chaque demande part d’une liste explicite de champs autorisés. Les notes brutes, les extraits écartés, les textes archivés et les anciennes conclusions sont exclus. L’analyse se fait sans les consignes, afin de séparer les observations et les priorités rédactionnelles. Aucune synthèse antérieure ne sert de source à la nouvelle. Le projet utilise le texte de la synthèse validée, y compris ses corrections manuelles.

## Lire la fiche

L’encadré **Analyse clinique intermédiaire** relie les conclusions à des passages du bilan. Il distingue observations, éléments rapportés, résultats et hypothèses. Les repères précisent les ressources, fragilités, stratégies, compensations et retentissements. Les contrastes, interactions, rapprochements avec l’histoire développementale et hypothèses donnent lieu à une formulation courte avec ses appuis et ses limites. Un rapprochement avec l’anamnèse exige au moins une source de l’entretien parental et une rubrique d’observation. Le modèle peut laisser une liste vide.

La synthèse se construit autour des liens qui éclairent le motif. Par exemple, une réussite chiffrée et un geste peu fluide peuvent coexister. La rédaction doit indiquer dans quelles conditions cette différence est observée et dans quelles autres conditions l’enfant est à l’aise. Les contre-exemples bornent les hypothèses. La fréquence des paragraphes par domaine et leur ordre sont libres. Les données qui ne justifient aucun rapprochement gardent une place distincte. La relecture vérifie en particulier les nuances, les contradictions, les sources et l’absence de causalité ou de diagnostic ajoutés.

## Sélection des exemples

La bibliothèque personnalisée de `exemples_prives.json` contient six couples de textes adaptés et désidentifiés. Les quatre premiers thèmes ordonnés de la fiche ont des poids décroissants de 5 à 2. La sélection double la somme des poids trouvés et ajoute un point par type de lien commun avec l’exemple. Elle transmet uniquement la partie demandée des meilleurs exemples. L’analyse initiale n’en reçoit aucun. Le modèle doit en tirer la manière d’écrire, de hiérarchiser ou de nuancer une hypothèse. Les observations et les objectifs de ces exemples ne constituent jamais des données du bilan courant. En l’absence du fichier privé, le programme utilise des exemples génériques et le signale dans l’aperçu. La bibliothèque n’est pas incluse dans le code public du navigateur.

## Corriger et reprendre

- Vérifiez la proposition, modifiez-la au besoin, puis cliquez sur **Valider la synthèse**. La génération du projet reste bloquée jusque-là. **À discuter** garde une formulation conditionnelle. **Suivi envisagé** autorise une formulation affirmative. **Non indiqué** écarte le projet de l’export.
- Si le corps du bilan change, la fiche doit être recalculée et les textes revus. Une correction de la synthèse entraîne une nouvelle validation du projet. Les textes restent disponibles. Une nouvelle proposition se compare à l’ancienne avant remplacement.
- Une fiche en cours et à jour peut être réutilisée. Après réouverture d’une sauvegarde, le bouton de génération de la synthèse refait l’analyse du corps relu. Les onglets permettent une consultation sans appel. Si la synthèse a été écrite à la main et qu’il n’y a pas de fiche, la génération du projet commence par l’analyse.
- Le texte d’un axe doit renvoyer à un besoin et partager au moins une de ses sources. Des références valides ne garantissent pas la justesse du rapprochement. Vérifiez le contenu sur les passages cités.
- Seuls les textes du document sont exportés. La fiche, les consignes, les vigilances, les références internes et les versions antérieures sont réservées au dossier de travail. Le mode autonome permet une rédaction manuelle.
