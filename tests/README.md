## Version 9

Les suites Python et JavaScript vérifient la reprise de l’historique, les retouches manuelles, la restauration, le reclassement des réflexes, la migration des anciens textes et l’absence des rubriques supprimées dans les exports. Les tests de rédaction vérifient les deux exemples de chaque rubrique, le maintien des sources et le repli en cas de réponse incohérente. L’option historique `--audit` active désormais l’harmonisation stylistique.

Pour tester une reprise, modifier à la main une phrase, rouvrir le classement enregistré, changer une observation et choisir **Valider et rédiger à nouveau**. Vérifier la nouvelle source, puis **Comparer avec la version précédente** et **Restaurer**. Répéter en ouvrant simplement l’onglet Bilan. Dans ce dernier cas, aucune requête ne doit partir.

Pour le bilan final, essayer d’abord sans consigne. Comparer les liens proposés aux passages cités et vérifier les limites et les contre-exemples. Une coïncidence temporelle ne doit pas devenir une causalité. Faire un second essai avec des consignes différentes pour chaque texte. Seule la consigne de la partie concernée doit être transmise. Les réponses simulées vérifient le parcours. La qualité clinique exige une appréciation humaine sur les sorties du modèle.

## Version 8

Les tests de `version8.test.js` et `test_version8.py` vérifient les trois demandes de l’étape finale sur données fictives, les deux consignes remplies ou vides, les références aux rubriques, l’absence des notes brutes, le prénom dès le classement, les validations successives et le changement d’indication. Les tests de reprise et d’export couvrent les documents et la conservation de la fiche en dehors du compte rendu. Les réponses aux appels sont simulées. La fidélité de la rédaction et la justesse des hypothèses nécessitent une évaluation humaine du modèle en ligne.

Pour un essai manuel, suivre [le parcours du bilan final](../docs/Bilan-final.md). Corriger la synthèse à la main et vérifier le texte transmis au projet. Passer ensuite à « Non indiqué » et vérifier que le projet est absent du PDF et du Word. Changer une phrase du bilan initial et contrôler que la validation précédente ne reste pas active.

## Version 7

Les tests de `version7.test.js` et `test_version7.py` utilisent des données fictives. Ils vérifient l’ordre et la destination des fiches, la migration des dossiers, les acquisitions langagières, les élisions, le masquage, les consignes, le nombre d’appels, la sélection d’une variante et le refus des copies. Les réponses d’OpenAI sont simulées, y compris pour le serveur web assemblé. Ces essais ne mesurent pas la qualité de la prose produite par le modèle en ligne.

Pour un essai manuel, alterner deux notes scolaires avec une note sur les premiers mots. Vérifier les trois cartes dans **Toutes**. Relire le paragraphe unique de scolarité avec ses deux sources. Modifier la formulation, puis vérifier sa présence dans l’aperçu de **Reformuler**. Accepter une proposition puis restaurer le texte précédent. Depuis la version 8, vérifier la présence du prénom et le filtrage du nom de famille dans l’aperçu.

## Version 6

Les tests de `version6.test.js`, `site.test.js` et `test_version6.py` couvrent les gestes de zoom simulés, les priorités de l’historique, le chiffrement, la séparation entre sessions, le prénom et la reprise des anciens dossiers. Les appels au modèle sont simulés. Pour un essai d’interface, créer un dossier fictif, le classer puis le rédiger. Accepter une proposition, modifier le texte, refuser une nouvelle proposition, attendre la fin de l’enregistrement et actualiser la page. Dans Historique, rouvrir le bilan et vérifier la correction. Les résultats d’API historiques ne mesurent pas la version 6.

Les tests de `edition.test.js` et de `test_annexe.py` vérifient les corrections d’anamnèse, les citations répétées, l’annulation, les propositions, le plan et l’annexe fixe. La suite couvre aussi la réouverture des dossiers de la version précédente et les exports.

Les tests de structuration sont dans `test_structuration.py` et `structure.test.js`. Ils utilisent des dossiers fictifs, des réponses simulées et le véritable code assemblé pour le site. Ils vérifient les limites, le masquage, les appels, le tri stable de la file, les corrections et les cas de réponse incomplète. Le moteur ne reçoit aucun découpage présumé. Les notes des anciennes séries, annotées séparément, sont reliées par des puces. L’IA ne voit ni ces puces ni les sauts de ligne. Le mode local conserve les puces comme ponctuation. Les évaluations alignent les mots de la source, indépendamment des identifiants de lignes.

L’utilitaire de rejeu utilise un lecteur isolé dans `tests/captures_v2.py` pour les seules captures historiques. Il n’est jamais chargé dans le site ni dans le serveur local. Les mesures de la génération 2 ne décrivent pas les performances de la version 5. Aucune note réelle ni sortie d’un dossier clinique n’est livrée dans le code.

## Reprise des bilans

La commande `node --test tests/*.test.js` inclut les cas de reprise des titres, la séparation entre les sources, les options ambiguës, les trames, la pagination, les offsets du fichier PDF et l’absence de signature du brouillon. Reconstruire la démonstration après intervention sur le code web avec `python3 web/construire.py . --offline`.

Les relevés historiques sous mesures-api correspondent au moteur V2. Aucun bilan réel ni résultat individuel sur dossier réel n’est inclus dans le dépôt. Les cas de test de reprise sont fictifs.

# Mesurer le classement et la rédaction séparément

## Contenu

Le dossier cas contient huit sous-dossiers. Chacun a une version « notes.txt » pour un essai à la main et « attendu.json » pour l’exécution automatique. Le JSON donne, par observation, l’origine, la rubrique attendue, les notes télégraphiques, une rédaction possible et des fragments de mots à contrôler. Les sources 0 à 4 désignent les notes libres, l’anamnèse, les deux séances et la trame. Le script conserve ces origines. Coller notes.txt dans un seul onglet les supprime, ce qui rend l’exercice différent.

Les cas 01 à 06 reprennent des situations et des structures des six bilans. Les faits ont été sélectionnés, recomposés, abrégés, mélangés et parfois modifiés. Les références sont de nouvelles formulations. Ces extraits ne reconstituent pas la totalité de chaque dossier. Le cas 07 reproduit des risques de trame mixte, y compris les dénominateurs incompatibles, les remarques destinées à la séance suivante et les supports non attribués. Le cas 08 apporte 30 formulations différentes. Les 12 phrases de dictee.json relient deux observations distinctes à chaque fois. Le fichier controle.json contient des couples note et phrase proposée, avec une étiquette indiquant la présence d’une erreur.

## Exécuter sans réseau

Depuis le dossier Plume, remplacer python3 par py -3 sur Windows si nécessaire.

    python3 -m unittest discover -s tests -v
    python3 evaluer.py
    python3 tester_controles.py
    python3 rejouer.py
    node --test tests/*.test.js

Node 22 ou plus récent sert seulement aux tests d’interface. Aucun paquet à télécharger. Les tests Python couvrent notamment le serveur HTTP local, un enchaînement classement, rédaction et export Word, les sorties OpenAI simulées, la couverture des notes et les restrictions de circulation des données. Les tests JavaScript portent sur le rendu HTML généré, l’échappement, la conservation de l’état et le chiffrement. Ils ne simulent ni un microphone réel ni une navigation graphique complète.

## Évaluer les modèles avec sa propre clé

Le script lit la même configuration que l’application. Une clé peut aussi être saisie dans le terminal. Chaque commande sans --confirmer annonce d’abord son nombre d’appels sans les lancer. Ne placer que des cas fictifs dans ce dossier.

    python3 evaluer.py --api --cas 05 --etape tri --confirmer
    python3 evaluer.py --api --cas 05 --etape redaction --confirmer
    python3 evaluer.py --api --etape tri --confirmer
    python3 evaluer.py --api --etape redaction --audit --confirmer

Le tri du cas 05 utilise deux appels. Sa rédaction isolée sans harmonisation en demande 11. La suite intégrale avec harmonisation représente 277 appels prévus, hors éventuelles reprises. Les appels sont facturés par OpenAI. Il est possible de commencer par le classement seul, puis de choisir un seul dossier pour la rédaction. En cas d’échec API bloquant, l’exécution s’arrête au lieu d’attribuer un score aux réponses manquantes.

Chaque exécution terminée produit un dossier horodaté sous resultats avec scores.txt, detail.json et relecture.csv. Le classeur de relecture peut être ouvert dans Excel ou LibreOffice. Les références et les critères de mesure ne sont jamais communiqués au modèle. Pour comparer des modèles, changer une seule variable dans .env, conserver les mêmes cas et répéter les mesures. Les exécutions ne sont pas forcément identiques.

## Interpréter

1. **Classement.** Une bonne réponse donne exactement la rubrique attendue, y compris le renvoi volontaire en vérification. La précision compte les bons classements parmi les propositions effectives. Le rappel compte les bons classements parmi les observations réellement classables. Les refus excessifs baissent le rappel. Une fragmentation inattendue est comptée comme une erreur dans les cas atomiques. Pour la dictée liée, les deux mentions doivent être séparées et correctement affectées. Une reformulation qui remplace la citation originale n’est pas acceptée.
2. **Rédaction indépendante.** On donne au rédacteur le regroupement de référence, y compris les éléments que le classement automatique a ratés. Les passages censés rester en attente ne sont jamais transmis. On compte les sources citées, certains indices lexicaux, les nombres, les côtés, les abréviations et les alertes. Le contrôle par ensembles de nombres et de côtés peut manquer une inversion. Un même fragment de mot peut être présent dans deux expressions de sens opposé. En mode local le texte reste très proche de l’entrée. Un score lexical élevé est donc attendu et ne mesure pas la qualité du français.
3. **Contrôles de la rédaction.** tester_controles.py injecte des réponses simulées à la place du modèle et désactive la harmonisation. Il mesure la détection d’écarts connus et les fausses alertes. Il ne donne pas une fréquence d’hallucination des modèles.
4. **Relecture humaine.** Pour chaque rubrique dans relecture.csv, compter les informations sans source, omissions et contresens. Puis noter le style de 1 à 5. Une note de 1 exige une réécriture, 3 des corrections locales et 5 une reprise directe avec la voix de la praticienne. Examiner la neutralité, la clarté pour les parents, le respect des propos rapportés et les nuances d’aide ou de difficulté. Un contresens impose une correction même si le style a obtenu 5. Relever aussi le temps de correction par bilan.

## Mesures de la deuxième version

- [Essais avec les modèles, coûts et écarts observés](mesures-api/RESULTATS.md). La dictée de stress est placée dans Notes libres. La nouvelle règle attend donc la mise en vérification de quatre faits familiaux. Les textes de référence des huit cas atomiques n’ont pas changé.
- [Scores du mode local](mesures-locales/scores.txt) et [contrôles isolés](mesures-locales/detection.txt). Le tri hors ligne atteint 156/162. Il s’agit d’un moteur par règles développé sur ces cas.
- Le fichier inedit.json décrit 48 faits supplémentaires avec leur provenance. Le premier résultat précède une correction de la détection des acquisitions précoces. Les passages ultérieurs ne constituent plus une validation indépendante.
- Pour rejouer les sorties capturées sans clé, exécuter python3 rejouer.py. Le script contrôle la composition des lots et des extraits de rédaction, puis réapplique les règles actuelles. Il ne relance aucun modèle. Les captures n’incluent aucune clé.
- Pour mesurer de nouvelles versions, conserver un second corpus indépendant à l’écart du développement et étiqueter les observations avant tout test. Répéter les exécutions. Faire relire les propositions, présentées en ordre aléatoire, par la psychomotricienne.

## Essai manuel de bout en bout

1. Lancer l’exemple en mode local, vérifier que le doute sur le plan bloque la rédaction, le corriger ou l’écarter.
2. Déplacer une observation, annuler, puis remettre la rubrique correcte. Rédiger.
3. Modifier un paragraphe, revenir au classement puis au bilan. Vérifier la persistance du texte.
4. Changer une note source et réactualiser. Vérifier qu’une rubrique modifiée exige une décision et que les autres textes sont préservés.
5. Sauvegarder puis rouvrir le dossier avec le mot de passe. Relire, exporter en Word et vérifier l’absence de notes écartées.
6. Sur un dossier fictif séparé, tester le micro, puis l’API après examen de l’aperçu. Vérifier un refus d’envoi, la sélection d’une nouvelle formulation et la restauration de la version précédente.
