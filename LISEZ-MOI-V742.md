# V7.42 — espace élève et traçabilité

**Version de recette, non déployée.** Base : V7.41. Le workflow Pages ne publie que `main` : ne pas fusionner cette branche avant validation et activation du serveur de recette.

## Évolutions

- Accès rapide « Mes forfaits » (BDSP uniquement) et « Mes certificats » sur ordinateur et mobile.
- Solde réel : acheté, utilisé, restant, état du forfait, dates d'achat/d'expiration. L'historique affiche l'heure serveur en heure de Paris, les valeurs avant/après, le détail de la séance lorsqu'il existe, les restitutions et les ajustements manuels.
- Anciennes participations décomptées : date de la séance seulement, aucune heure de décompte inventée. L'instantané initial montre la date d'activation du suivi et le solde d'alors, sans prétendre reconstituer le passé.
- Une trace distincte est enregistrée pour les modifications du solde, de l'expiration et de l'état. L'administrateur retrouve l'identifiant authentifié de l'auteur ; cet identifiant n'est pas transmis à l'élève. Les modifications financières ne sont pas incluses dans cet écran.
- Certificats existants : titulaire, chien s'il existe, organisme, niveau, résultat, dates et numéro. La consultation est filtrée **côté serveur** par structure et identité active. Les anciens examens EMP restent historiques ; les nouveaux examens mantrailing suivent le référentiel AMI. Aucune équivalence ni réussite n'est créée automatiquement.
- L'administrateur peut joindre le PDF officiel déjà délivré (10 Mo maximum). Un PDF joint à un examen réussi est consultable et téléchargeable par son titulaire, via authentification. L'impression utilise le lecteur PDF du navigateur. Les certificats sans PDF sont explicitement signalés. Aucun lien public ni stockage hors ligne dans l'application. Un élève peut néanmoins conserver un PDF qu'il a volontairement téléchargé.
- Un seul PDF immuable par certification dans cette version : les remplacements et révocations documentaires versionnés restent à définir. Un résultat modifié en non-réussi masque le PDF de l'élève (l'administrateur conserve la lecture serveur). Le transfert du document vers un autre titulaire est interdit. Ne pas déposer un PDF sans vérifier le titulaire et le contenu.

## Modifications techniques

- `student-v742.js`: nouvelles vues, horodatage, contrôle client du fichier PDF, téléchargement authentifié.
- `app.js`, `style.css`, `index.html`, `interface-v737.js`: intégration à l'interface d'origine.
- `database/v742_preparation.sql`: script SQL transactionnel de recette (ne contient aucun dossier client). Journal interne non exposé, RPC avec autorisation et filtrage explicites, nouveau bucket **privé**, politiques Storage restrictives, protection contre la réaffectation d'un PDF.
- Le système V7.41 de validation de présence et le déclencheur du SMS au passage de 3 à 2 séances sont conservés sans modification. Un échec du journal annule le mouvement avec la transaction pour éviter les décomptes non tracés.

## Recette et activation (ordre impératif)

1. Vérifier la révision actuelle de `main`, sauvegarder la base et travailler sur une base de recette isolée. Ne pas copier de fichiers PDF réels dans le dépôt GitHub public. Ne pas exécuter le SQL en production à ce stade.
2. Tester le script `database/v742_preparation.sql` sur un schéma Supabase de recette reprenant les contraintes, triggers, politiques et permissions actuels. L'activation acquiert un verrou court et échoue proprement si une séance est en cours de modification ; prévoir un créneau hors entraînement. Le script est prévu pour une application unique et atomique, pas pour être relancé avec un journal déjà en service.
3. Vérifier les avertissements de l'advisor Supabase, l'accès REST/RPC et les politiques Storage réelles : deux élèves distincts, un compte multi-structure, un administrateur BDSP, un administrateur autre structure, un compte archivé et un accès anonyme. Tester avec des PDF fictifs. Vérifier qu'un mauvais accès renvoie zéro ligne / un refus, et qu'aucune donnée d'élève n'est exposée. Vérifier les SMS désactivés dans la recette et que le passage 3→2 produit une seule notification attendue.
4. Tester le front sur téléphones et ordinateurs, ouverture et impression PDF (avant et après connexion/déconnexion), contrôle du solde et du journal après présence, restitution, décompte manuel et prolongation. Tester la concurrence réelle des décomptes. Vérifier aussi les modules historiques V7.41.
5. Après validation explicite de Stéphane seulement : activer le script serveur sur la production pendant un créneau maîtrisé, vérifier la bonne installation des RPC et politiques puis fusionner la branche. Les PDF officiels doivent être déposés individuellement après activation. Aucun certificat ou forfait existant n'est modifié par la préparation.

## Tests reproductibles dans un dossier de test local (pas sur la machine utilisateur)

- `tests/v742_database_test.mjs` utilise PostgreSQL via `@electric-sql/pglite@0.6.4`, avec fixture fictive. Copier le script et installer la dépendance dans un dossier de test local, puis `node v742_database_test.mjs /chemin/vers/database/v742_preparation.sql`. Modélise les déclencheurs V7.41 de décompte et teste le SQL sans toucher à Supabase. Ce n'est pas une reproduction complète du serveur Supabase Storage et de ses API.
- `tests/v742_browser_test.cjs` utilise Playwright et un navigateur Chromium local, et simule toutes les réponses réseau. Exemple : `CHROMIUM=/chemin/chromium node tests/v742_browser_test.cjs .`. Aucun appel à la base active.
- `node --check app.js && node --check student-v742.js && node --check interface-v737.js`.

## Retour arrière

Ne pas détruire le journal ni les PDF. En cas d'anomalie après déploiement, revenir d'abord au front V7.41 (Git), conserver le journal et les politiques, et traiter l'anomalie sur une base de recette. Une désactivation éventuelle des triggers de journal doit faire l'objet d'une migration contrôlée et d'une validation, car elle interromprait l'horodatage.

## Vérifications réalisées lors de la préparation

- Analyse syntaxique JavaScript : réussie.
- Base PostgreSQL locale PGlite : migration exécutée, décompte/répétition, restitution, ajustement manuel, état, anciennes séances, confidentialité entre élèves et structures, refus anonyme, mise à l'écart d'un compte archivé, identité de l'auteur réservée à l'administration et PDF non modifiable : réussis.
- Navigateur Chromium headless avec API simulée : connexion fictive, navigation mobile et ordinateur, solde, historique à l'heure de Paris, multi-structure, téléchargement et dépôt PDF, comportement de repli sans RPC serveur : réussis.
- Non vérifiés à ce stade : installation sur la véritable instance Supabase, requêtes REST/Storage réelles, affichage/lecteur PDF physique sur chaque terminal, déclenchement SMS réel. Aucune migration ni donnée client n'a été modifiée en production.
