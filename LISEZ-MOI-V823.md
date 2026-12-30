# V8.23 — Gestion quotidienne des forfaits

- Recherche par prénom, nom ou prestation dans la liste des forfaits. Le menu Forfaits est réservé au propriétaire BDSP, conformément à la politique restrictive existante.
- Crédit d'une séance, accessible au propriétaire BDSP (liste des forfaits ou fiche élève 360°). Un forfait épuisé mais actif et non expiré peut recevoir une séance. Un forfait expiré, archivé ou rattaché à un dossier inactif ne peut pas être crédité.
- Aperçu explicite, confirmation, nouvelle lecture du client et du forfait ; écriture conditionnée à l'identité, à la structure, au total, aux séances utilisées, au solde et à l'expiration observés. En cas d'échec ou réponse incertaine, actualiser et vérifier l'historique avant de recommencer. Pas de nouvelle tentative automatique.
- Seul total_sessions augmente de 1. Le prix, les paiements, l'expiration et les séances utilisées restent inchangés. Le déclencheur d'audit existant et l'historique V7.42 enregistrent l'opération horodatée. Le rappel automatique existant conserve ses règles (un rappel non envoyé peut être annulé si le solde remonte au-dessus de 2).
- Aucun changement de schéma, de RLS, de GPX ni de session. Les tests simulent toutes les écritures. Aucun forfait réel n'est modifié pendant la recette.
