# V7.43 — fiche élève à 360°

Branche de recette à partir de la V7.42 déployée. **Aucune modification de schéma ni migration Supabase.** Ne fusionner qu'après accord de Stéphane et après les tests ci-dessous. Le workflow GitHub Pages publie `main`.

## Parcours administrateur

Dans **Élèves et chiens** (ou **Adhérents et chiens** pour les autres structures), le bouton **Consulter la fiche complète** ouvre un dossier unique au sein du même module. Le retour à la liste et l'actualisation restent disponibles. Les anciennes commandes « Modifier / gérer les chiens », invitation de compte et archivage sont conservées dans la liste. La modification des coordonnées peut également se faire directement dans la fiche (sans quitter le dossier).

En haut : les indicateurs cliquables permettent de rejoindre les prochaines séances, chiens, diplômes et forfaits en restant sur la page. Les rubriques chargent indépendamment ; une erreur de chargement est indiquée localement et ne masque pas les autres données.

## Données regroupées

- Identité, coordonnées, statut du dossier, compte associé, droit à l'image et notes administratives.
- Chiens actifs/inactifs, race, identification, âge/date de naissance si renseignée, niveaux et notes.
- Rendez-vous à venir et historique des participations : date et heure de Paris, lieu, chien, état, consignes, décompte et rappel (si renseignés).
- Forfaits BDSP (administrateur financier principal uniquement) : achetées/utilisées/restantes, dates, statut, prix convenu et état de règlement, historique des mouvements V7.42 accessible dans la même fiche.
- Diplômes et certifications, anciennes qualifications, résultat, dates, niveau, organisme, numéro, examinateur ; dépôt et consultation du PDF privé existant V7.42.
- Suivis pédagogiques (pistes, distances, résultats, objectifs, retours), retours élèves et notes.
- Documents (métadonnées et contenu texte), photos et vidéos rattachées, bons cadeaux BDSP, règlements enregistrés, notifications et éventuelle adhésion AMI pour l'administrateur principal BDSP.

## Sécurité et limites

Les autorisations serveur (RLS) existantes ne sont pas modifiées. Chaque requête liée à un dossier inclut l'identifiant de l'élève et de la structure lorsque le schéma le permet. Les chiens sont filtrés par client ; les séances, pistes et retours sont reliés uniquement aux participations du dossier validées par identifiant. La sélection est vérifiée à nouveau côté interface. Aucun stockage du dossier dans localStorage ni transmission à un service externe. Les requêtes obsolètes ne peuvent pas repeindre une fiche différente.

Les sections financières ne sont pas proposées à un autre administrateur ou dans les structures associatives ; les accès à la finance restent soumis au contrôle existant. Les données personnelles de l'espace élève V7.42 ne changent pas, et les instructeurs conservent leur interface à accès restreint. Aucun rappel SMS n'est envoyé automatiquement par la consultation du dossier. Les statuts de règlement historiques sont distincts des paiements détaillés : aucun solde financier n'est inventé.

Seules les séances réellement associées au dossier sont présentées ; un événement Google Calendar ou Reservio non rattaché à un élève ne peut pas être attribué automatiquement. Les documents texte et les PDF de certification sont consultables ; les autres pièces jointes référencées dans Documents conservent leur parcours existant. Les historiques volumineux sont chargés par pages et affichés progressivement dans la même rubrique ; une éventuelle limite de chargement est signalée au lieu de présenter des résultats incomplets comme définitifs. La modification directe des autres données (valider une présence, modifier une qualification, créer un forfait) reste dans les modules existants ; la fiche 360° est principalement un écran de consultation, avec édition des coordonnées et actions PDF déjà sécurisées.

## Vérifications

- `node --check app.js && node --check dossier-v743.js`
- `tests/v743_dossier_browser_test.cjs` : test Chromium local (faux comptes, API simulées), navigation mobile et desktop, affichage de toutes les sections, contrôle des requêtes, filtrage des lignes étrangères, droits financiers, historique des forfaits, mise à jour des coordonnées dans le dossier, gestion d'une erreur partielle et des réponses obsolètes. Réussi.
- `tests/v742_browser_test.cjs` (déjà présent dans le dépôt) : régression du portail élève, horodatage, certificat PDF (dépôt/téléchargement simulé), multi-structure. Réussi.
- Vérification visuelle de la fiche sur écrans mobile et desktop à partir de données fictives. Les tests ne se connectent jamais au serveur réel et n'envoient aucun SMS. Les logos et scripts historiques sont conservés sans changement.

Rejouer les tests depuis un dossier avec Playwright et Chromium : `CHROMIUM=/chemin/chromium node tests/v743_dossier_browser_test.cjs .` puis `CHROMIUM=/chemin/chromium node tests/v742_browser_test.cjs .`.

Après autorisation de mise en service : vérifier que la branche `main` n'a pas divergé de V7.42, fusionner la branche de recette, contrôler le workflow Pages et la version publique. Tester ensuite la fiche avec le véritable compte administrateur. Aucun déploiement SQL n'est nécessaire.
