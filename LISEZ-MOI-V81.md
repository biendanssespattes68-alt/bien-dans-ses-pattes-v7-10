# V8.1 Signature — accès élèves
Cette version ajoute le registre **Comptes élèves** au tableau de bord et à la navigation de l'administrateur propriétaire, pour la structure active.

- Comptages et filtres : accès confirmés, à inviter/associer, confirmation en attente, inscription à régulariser, données à vérifier, dossiers inactifs.
- Recherche par nom, prénom ou e-mail, insensible à la casse et aux accents, et accès direct à la fiche 360°.
- Horodatage des invitations et confirmations correspondantes ; dernière connexion pour les accès élèves associés et confirmés.
- Lien public vers le formulaire d'inscription et accès aux demandes à valider. Un ancien dossier ne vaut pas inscription approuvée ; aucune dispense de consentement ou rapprochement automatique.
- L'activation et les renvois conservent le mécanisme serveur existant, la vérification en temps réel et la confirmation individuelle. Aucune invitation, association ou modification de compte n'est déclenchée par la simple lecture du registre.
- Le registre ne retourne ni identifiant Auth, ni secret, ni jeton. L'API publique est une fonction SECURITY INVOKER ; la lecture privilégiée des états de compte reste dans un schéma privé et contrôle l'identité de l'administrateur et son appartenance active à la structure demandée. Les accès anonymes et les autres utilisateurs sont refusés.

## Vérification
`node tests/v81_accounts_test.cjs` : état et filtres, filtrage de structure, droits d'interface, aucune mutation à l'ouverture ou à la vérification, confirmation annulée, action simulée confirmée, actualisation et contextes obsolètes.

Le script `database/v81_account_registry.sql` contient la migration appliquée. Les contrôles SQL ont comparé les états éligibles avec la vérification d'activation existante et ont testé le refus d'un utilisateur élève réel, d'un utilisateur non propriétaire et d'une structure non autorisée. Aucun compte réel n'a été activé lors de ces tests. Les tests navigateur complets nécessitent un navigateur Chromium présent dans l'environnement.
