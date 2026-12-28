# Plume · Bilans psychomoteurs

Application de préparation et de relecture de bilans psychomoteurs. Le dépôt contient le code et des exemples fictifs. Ne jamais déposer une clé, un bilan nominatif ou un dossier de consultation sur GitHub.

## Choisir une version

| Version | Ouverture | Capacités |
| --- | --- | --- |
| Démonstration | Double-clic sur **Essayer-Plume.html** après extraction | Classement local, mise au propre sommaire, correction, exports PDF et Word et sauvegarde. Sans Python et sans IA. |
| Ordinateur avec API | Lanceur Mac ou Windows | Même interface, rédaction par modèle et vérifications complémentaires en Python, clé de session facultative. |
| Site privé | URL délivrée au propriétaire | Traitement dans l’onglet en mode local. Relais API activable avec un secret serveur et authentification. |

## Version 9

Après avoir ouvert une version de l’**Historique**, utilisez les onglets pour consulter les étapes disponibles sans appel au modèle. Pour produire une nouvelle version, passez par le bouton de l’étape. Depuis **Classement**, **Valider et rédiger à nouveau** reprend les observations validées, y compris pour les rubriques corrigées à la main. Le bouton **Restaurer** récupère le paragraphe précédent. Les textes libres sans observations restent disponibles. La réouverture d’un fichier chiffré démarre en mode local. Vérifiez le mode avant toute nouvelle rédaction.

L’option **Harmoniser le style après rédaction**, dans **Réglages**, autorise une deuxième passe par rubrique. Elle propose une retouche légère en s’appuyant sur les deux mêmes exemples que la première passe. Désactivez-la pour économiser un appel par rubrique. Les deux exemples restent disponibles dès la première rédaction.

Après relecture de toutes les rubriques, **Bilan** propose deux consignes facultatives et une indication de suivi. Choisir **Générer la synthèse** pour ouvrir **4 · Bilan final**. Consulter l’analyse dépliable, corriger la synthèse et la valider avant de générer le projet. Si le suivi est **Non indiqué**, le projet est omis. Les deux textes restent modifiables. L’analyse et les consignes restent hors du compte rendu.

Consulter [le guide du bilan final](docs/Bilan-final.md) pour les appels, les modèles de style, les vérifications, la reprise et les exports.

**Classement → Toutes** suit l’ordre des extraits de l’entretien, puis celui des observations de séance. Chaque fiche porte sa destination ou son statut. **Classées** suit le plan du bilan. Les acquisitions langagières rapportées rejoignent **Anamnèse → Développement psychomoteur**.

Dans **Notes**, renseignez **Pronom et accord** si vous souhaitez préciser « elle » ou « il ». Après confirmation de l’aperçu, le prénom est transmis dès le classement ainsi que pendant la rédaction, l’harmonisation et le bilan final.

Consultez [les appels et consignes de rédaction](docs/Redaction.md) pour le détail des entrées, des exemples, des réponses et de la reformulation.


Renseignez le prénom dans **Notes** pour pouvoir classer. Le cabinet et la signature sont intégrés dans la version personnalisée. La branche publique fonctionne sans coordonnées. Les fichiers `cabinet.json`, `exemples_prives.json`, `styles_prives.json`, `Essayer-Plume.html` reconstruit avec les coordonnées et le paquet serveur personnalisé sont à conserver dans un espace privé.

Dans **Bilan**, pincez le document ou utilisez **−** et **+** pour changer l’échelle de 45 à 150 %. Un clic sur le pourcentage rétablit 100 %. Le zoom n’affecte pas le fichier exporté. **Reformuler** utilise le texte affiché et toutes les observations validées de la rubrique. La première proposition qui recopie le texte ou n’en change que la ponctuation est écartée. Si les deux propositions sont des copies, Plume prévient la praticienne et conserve sa version. Comparez les deux versions avant de confirmer. L’annulation, une erreur réseau ou un délai dépassant deux minutes laissent la version actuelle en place. L’annulation de l’attente ne garantit pas l’arrêt de la facturation d’une requête déjà transmise.

Le plan compte 51 rubriques. Les observations des réflexes archaïques sont réunies avec **Motricité globale → Organisation posturale**. Les anciennes conclusions intermédiaires sont retirées du document. Leur texte est consultable dans **Notes → Textes des anciennes rubriques** après migration.

### Reprendre un bilan

Ouvrez **Historique** en haut de page. Les dix dernières versions sont proposées par prénom, étape, date et heure. La saisie actualise la version en cours. Les passages aux étapes suivantes créent des versions séparées. Toute modification d’une version rouverte démarre une nouvelle copie. Vérifiez la mention **Enregistré dans ce navigateur** avant de fermer l’onglet.

L’historique est activé par défaut dans le profil du navigateur, pour l’adresse utilisée et le compte connecté sur le site privé. La clé locale de chiffrement est conservée dans ce profil. Toute personne ayant accès à la même session peut consulter les versions. Désactivez la fonction dans **Réglages** sur un poste partagé. Pour supprimer les versions déjà enregistrées, utilisez **Historique**. Le nettoyage du navigateur ou une session privée peut faire disparaître ces copies. **Sauvegarder** crée un fichier protégé par le mot de passe de votre choix pour une conservation séparée ou un autre appareil.

### Classement et export

Dans **Classement**, cliquez sur **Ajouter une observation** et choisissez un paragraphe du groupe **Anamnèse**. La nouvelle note complète le bloc d’entretien. Modifiez le texte de chaque observation directement dans sa fiche. Le bouton en forme d’œil donne accès au texte initial. Le bouton **Annuler la dernière action** restaure aussi la note dans l’entretien.

Les propositions de la file **À vérifier** indiquent la partie et la rubrique, par exemple **Confirmer · Observations - Au cours des épreuves**. **Organisation posturale** ouvre la partie **Motricité globale**.

Plume ajoute automatiquement la page **Principes du bilan psychomoteur** après le bilan. Dépliez son aperçu dans **Bilan** pour vérifier la liste fixe des treize épreuves. Le PDF utilise un feuillet précomposé avec le texte du cabinet et les caractères Calibri du modèle. Word demande Calibri sur l’ordinateur qui ouvre le fichier. L’ancienne annexe d’un dossier enregistré reste accessible dans **Notes**, hors export.

Pour classer une dictée, vérifiez que le bouton en haut de la page affiche **OpenAI activé**. Renseignez **Anamnèse** puis **Notes libres**. Une dictée continue convient. Vous pouvez aussi distinguer les séances dans les autres onglets. Cliquez sur **Classer mes notes**, contrôlez l’aperçu masqué, puis confirmez. Pour reprendre un dossier déjà classé, ouvrez le classement puis choisissez **Reclasser avec OpenAI**. Seules les corrections encore rattachables à un extrait identique sont réutilisables.

La file **À vérifier** suit le plan affiché du bilan, à égalité dans l’ordre des sources. Les extraits sans proposition viennent en dernier. Utilisez le menu pour décider, même si Plume suggère une rubrique. Le bouton de découpage permet de scinder. Avec deux citations voisines non réécrites d’une même source classée par l’IA, il permet aussi de les réunir ou de déplacer la séparation. L’aperçu utilise l’ordre de la dictée d’origine, même si les deux éléments ont été classés dans des rubriques éloignées. Les éléments corrigés reviennent dans **À vérifier**. Ces corrections sont locales et sans appel payant.

Le [guide du classement](docs/Classement.md) explique le format de la requête, le rôle de chaque instruction, les contrôles et les limites des mesures. La version sans IA utilise toujours un lexique et la ponctuation. Elle n’offre pas la même compréhension du contexte.

## Reprendre un bilan déjà rédigé

Les trois versions repèrent les titres des textes déjà rédigés avant de proposer le tri habituel. Le découpage par titres est facultatif. Un texte sans titre ou sous un titre inconnu peut rester sous le dernier titre reconnu. Vérifier les frontières de chaque paragraphe, notamment les rubriques facultatives. Pour utiliser les titres, cochez explicitement la case proposée. Laissez-la décochée pour une dictée. **Conserver le texte** laisse les phrases en l’état. Le rapprochement des lignes modifie les espaces et les sauts de paragraphe.

Sur le site privé avec IA, **Réviser avec l’IA** applique une consigne de révision légère à chaque nouvelle rubrique. Chaque phrase peut être rattachée à plusieurs extraits de la rubrique. La révision doit préserver l’ordre général du texte. Les autres noms masqués peuvent disparaître. Utiliser **Restaurer** pour revenir à la version d’origine. Un crédit insuffisant interrompt la file et le mode de révision maintient la version d’origine des rubriques non traitées.

**Exporter en PDF** produit directement un A4, sans appel réseau. Les rubriques non relues imposent une mention de brouillon et la signature est omise. Les définitions en italique proviennent du modèle Word. La phrase d’ouverture de l’anamnèse est réutilisée si elle est reconnue. Le PDF utilise Carlito pour les paragraphes variables et Calibri pour le feuillet fixe. Les caractères non pris en charge sont signalés. L’impression standard et Word ont une disposition distincte. Les polices embarquées dans static/polices.js sont des sous-ensembles renommés de Carlito et Liberation Serif, sous licence SIL OFL 1.1.

## Règle de l’anamnèse

Les 15 rubriques du groupe Anamnèse ne peuvent recevoir que les extraits du bloc correspondant. Les deux ensembles de notes sont classés par des requêtes indépendantes et renumérotées. Le schéma des séances exclut les 15 rubriques. En sens inverse, la demande, les soins et les constats de l’entretien peuvent être classés à partir du bloc Anamnèse. La source est conservée. À l’étape 3, le modèle rédige une sous-partie à la fois. L’étape 4 se fonde sur le bilan relu et corrigé dans son ensemble.

Un extrait venu d’une autre zone ne peut pas être déplacé dans l’anamnèse par le menu. Si une information a été saisie au mauvais endroit, la déplacer dans le premier bloc sur la page Notes. Une retouche manuelle du document reste possible et relève de la signataire. Les corrections du classement sont reportées dans le bloc source de l’anamnèse. Si une source est modifiée ou supprimée, la rédaction antérieure correspondante est archivée hors document. À la réouverture d’un fichier de première génération, vérifier l’ancien entretien et reclasser les notes. Ne pas supprimer l’ancien fichier avant d’avoir vérifié la migration.

## Démarrage de la version Python

1. Décompresser l’archive et garder le dossier entier. Installer [Python 3.10 ou ultérieur](https://www.python.org/downloads/) avec la prise en charge TLS. Sur macOS, si l’installation Python en propose un, exécuter le programme « Install Certificates.command » en cas d’erreur de certificat. Ne jamais désactiver la vérification TLS.
2. Utiliser **Ouvrir.command** sur Mac ou **Ouvrir.bat** sur Windows. Sinon, dans un terminal ouvert dans le dossier Plume, exécuter la commande de la plateforme ci-dessous. Ne pas ouvrir directement static/index.html.
3. À la demande de clé, Entrée seule permet de tester le mode local si aucune clé n’est déjà configurée. Pour activer l’API, saisir la clé dans le terminal. Elle reste dans le processus pour cette session. Un navigateur récent est nécessaire. L’adresse locale complète est affichée dans le terminal. En cas de port occupé, un autre port est choisi automatiquement.
4. Garder la fenêtre du terminal ouverte. À la fin, sauvegarder, vérifier le téléchargement, fermer l’onglet puis arrêter le serveur avec Ctrl+C.

    python3 app.py --cle        # macOS et Linux
    py -3 app.py --cle          # Windows

Aucune installation pip ou npm pour l’application. Le bouton **Dicter** utilise la reconnaissance locale quand le navigateur et son module de français la permettent. Si elle est indisponible, une aide indique la dictée du système. La confidentialité de cette dernière dépend de ses propres réglages. Les fiches papier sont dictées ou retranscrites par la praticienne. Plume ne lit pas directement les photos, les fichiers Word ni les PDF. Import de texte brut UTF-8 uniquement.

## Premier essai

- **Notes.** Cliquer sur « Essayer un exemple ». Le mode local est activé pour ce dossier. La zone Anamnèse est indépendante des notes libres, de Séance 1 et de Séance 2. L’onglet Trame impose une validation de chaque extrait. Les zones d’identité sont séparées des observations. Le prénom est obligatoire. Compléter le nom si nécessaire pour faciliter le masquage dans les extraits.
- **Classement.** Examiner les lignes à vérifier. La mention interrogative de l’exemple peut être écartée. Utiliser le menu pour déplacer une observation et le bouton en forme d’œil pour retrouver l’original. Pour une note composite, placer le curseur à la séparation dans la fenêtre « Scinder », puis attribuer les deux extraits. Les données écartées restent consultables et récupérables.
- **Bilan.** « Valider et rédiger » remplit les nouvelles rubriques ou relance la rédaction après une reprise. La version locale développe quelques abréviations et conserve l’essentiel du texte brut. L’option OpenAI produit une proposition rédigée. Utiliser les réglages pour l’activer si une clé est présente. Pour un dossier commencé hors ligne, l’étape Classement permet de relancer le tri avec OpenAI. Pour un paragraphe déjà créé, « Reformuler » compare les deux versions avant remplacement.
- **Compléter.** « Ajouter une rubrique » permet d’insérer du texte libre dans l’ordre prévu. Pour une nouvelle rédaction avec le modèle, ajouter les observations dans le classement. Les orientations restent rédigées par la praticienne. Les réflexes rejoignent les observations posturales. Vérifiez que la liste fixe des épreuves convient au dossier avant transmission.
- **Relire.** Déplier les sources de chaque paragraphe. Après modification manuelle, la liste des observations du paragraphe remplace les anciennes correspondances phrase par phrase. Revenir au classement est possible. Si les faits changent, l’ancienne rédaction reste à comparer. Si la dernière observation est retirée, vider le paragraphe restant ou décider explicitement de le conserver. Un texte vide relu est omis à l’export.
- **Bilan final.** Une fois le bilan relu, préciser l’indication de suivi. Vérifier et valider la synthèse puis, si nécessaire, le projet de soin. La version hors ligne permet de les rédiger à la main.
- **Exporter.** Chaque rubrique doit être marquée relue pour la version finale. Les alertes sont des points de vigilance. Une intervention manuelle reste nécessaire. Le fichier Word est modifiable et l’impression permet de créer un PDF via le navigateur. Vérifier les en-têtes ajoutés par le navigateur lors de l’impression. Vérifier l’identité, la liste des tests, les bilans antérieurs, le motif, la cohérence de la synthèse, le projet de soin éventuel et la signature avant transmission.
- **Sauvegarder.** Cliquer régulièrement sur « Sauvegarder ». Un fichier .plume chiffré est téléchargé, avec les notes, les textes et la version précédente disponible. Un nouveau téléchargement crée une copie. Utiliser « Ouvrir » pour la reprendre avec le même mot de passe. Ce fichier reste utilisable même en cas d’effacement des données locales. Le mot de passe n’est pas récupérable. Une réouverture depuis un fichier revient en mode local.

## Traitement et sécurité

Le service Python écoute uniquement sur 127.0.0.1. Il ne dispose ni d’un système de comptes ni d’une base de données. Le code de l’application n’écrit pas de journal clinique. Le serveur vérifie l’origine et un jeton de session. Le navigateur enregistre également les versions chiffrées dans IndexedDB si l’historique est activé. La sauvegarde manuelle utilise Web Crypto, AES-GCM et PBKDF2-SHA256 avec un sel et un vecteur d’initialisation aléatoires. Le minimum de 12 caractères ne remplace pas une phrase de passe forte et distincte. Les exports PDF et Word, l’impression et les fichiers de test sont en clair. Éviter les postes partagés et les dossiers synchronisés non autorisés. Le système, les extensions de navigateur, les services de dictée et les logiciels de traitement de texte ont leurs propres politiques.

Pour essayer l’IA, utiliser des informations fictives. Avant tout dossier réel, examiner les obligations du cabinet, le traitement des données de santé de mineurs, les destinataires, les contrats, les transferts, l’hébergement et la conservation. Le caractère local de l’interface et le masquage ne suffisent pas à établir la conformité. Plume ne pose pas de diagnostic, n’étalonne pas d’épreuve et ne décide pas d’un soin.

En mode OpenAI, le classement envoie les extraits de toutes les zones de notes, même les passages de trame et les textes destinés à être écartés. La rédaction transmet les observations validées de la sous-partie, leurs origines et leurs identifiants. La reformulation ajoute le paragraphe affiché. L’harmonisation, activée par défaut, reçoit les sources et la proposition retenue. L’analyse et les rédactions finales utilisent le texte relu du bilan. Le prénom est inclus à toutes ces étapes. Le champ du nom de famille est exclu. Le filtre vise les termes à masquer, le nom de famille, les courriels, les numéros français et les dates numériques complètes. Ce filtre ne détecte pas toutes les variantes, les noms de tiers, les lieux, les adresses ou les indices indirects. Vérifier le texte prévisualisé et retirer les identifiants avant de confirmer. Le paramètre store est désactivé. Les journaux du fournisseur peuvent néanmoins contenir des données. Aucune certification de conformité n’est revendiquée.

## Configuration et appels

Les modèles par défaut sont modifiables dans les variables d’environnement ou dans une copie locale du fichier .env.example nommée .env. Préférer la saisie temporaire via le terminal. Une clé inscrite dans .env est en clair sur le disque. Ne jamais la versionner. Les variables déjà exportées ont priorité. Si un modèle n’est pas disponible sur le compte, choisir un modèle compatible avec Responses, les sorties structurées strictes et l’effort de raisonnement utilisé.

| Fonction | Modèle | Choix |
| --- | --- | --- |
| Classement | gpt-6.3-astra | Délimiter et classer dans le même appel, effort moyen. Un appel pour le bloc parental et un pour les autres sources. Seuls les lots renseignés sont envoyés. |
| Rédaction | gpt-6.2-sol | Un appel par sous-partie renseignée et non réservée, effort faible. Deux sous-parties au plus en parallèle. |
| Harmonisation | gpt-6.2-sol | Retouche légère de la proposition, avec les observations validées et deux passages propres à la rubrique. Effort faible. |
| Bilan final | gpt-6.3-astra | Analyse puis synthèse. Après validation, appel distinct pour le projet éventuel. Effort moyen. |

Le nombre d’appels est indiqué avant confirmation. Réessai unique sur certaines indisponibilités temporaires. Aucun remplacement silencieux d’un modèle indisponible. Pour réduire le coût, il est possible de sélectionner Sol pour le tri via PLUME_TRI et de comparer les scores. L’harmonisation peut également être désactivée. Les mesures des appels réalisés sur données fictives sont détaillées dans [le relevé](tests/mesures-api/RESULTATS.md).

### Pourquoi une étape de classement séparée

Dans la première version, certains champs obligatoires pouvaient recevoir une formulation en l’absence de constat. La rédaction se faisait à partir de valeurs reformulées. Une erreur d’extraction devenait alors difficile à identifier. Ici le modèle propose une rubrique et deux indices de mots. Le programme récupère le texte de la source. Une omission, un intervalle invalide, une ambiguïté ou un conflit détecté entraîne une demande de vérification. Un lot ne voit pas les autres lots. Les règles globales sur les doublons et quelques contradictions ne couvrent pas tous les cas.

Chaque phrase générée référence les observations autorisées. Les identifiants inconnus bloquent le paragraphe. Des règles signalent notamment les nombres modifiés, quelques différences de côté, de personne et d’unité, les négations et certaines interprétations. Une référence valide ne prouve pas qu’une phrase est exacte.

## Construire le site

    python3 web/construire.py dist/server
    python3 web/construire.py . --offline

La première commande assemble le Worker ES module dans dist/server/index.js. La seconde reconstruit Essayer-Plume.html. Les rôles, les exemples et les schémas viennent de Python. La version web exécute ses contrôles lexicaux dans le navigateur, avec des règles plus courtes pour la rédaction. Comparer les résultats avant de changer de version. Les anciens relevés de tests fictifs proviennent de la version Python précédente. Le site appelle uniquement le relais de même origine après aperçu et confirmation. Les exports du site sont préparés dans le navigateur. Vérifier les extraits prétraités et le prénom transmis dans l’aperçu.

Le Worker est prévu pour un site privé avec authentification ChatGPT. Le relais utilise l’identité fournie par la plateforme et le secret serveur OPENAI_API_KEY. Ne pas déployer sur un serveur qui relaie un en-tête d’identité fourni par l’appelant. Ne pas servir app.py sur Internet. GitHub Pages peut seulement servir la démonstration autonome sans IA. Les modifications de cette branche ne déploient pas automatiquement le site privé.

## Tests et sources

Consulter **tests/README.md** pour les commandes, les mesures et leurs dénominateurs. **docs/Plan.md** décrit le périmètre des rubriques. Les 48 profils de style et leurs exemples génériques sont dans **style.py** et **styles_fictifs.json**.

- [Catalogue des modèles OpenAI](https://developers.openai.com/api/docs/models) et [guide de sélection](https://developers.openai.com/api/docs/guides/model-selection)
- [Sorties structurées](https://developers.openai.com/api/docs/guides/structured-outputs) et [traitement des données par l’API](https://developers.openai.com/api/docs/guides/your-data)
- [Reconnaissance locale du navigateur](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally)
- [Guide HAS et CNIL sur les usages de l’IA en contexte de soins](https://www.cnil.fr/sites/default/files/2026-11/guide_ia_en_contexte_de_soin.pdf)
