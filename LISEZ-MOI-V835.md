# V8.35 — recherche des binômes et préparation des séances

- Liste élèves / adhérents : recherche par prénom, nom, chien, race, e-mail ou téléphone, sans distinction d'accents. Les chiens actifs et inactifs du dossier sont affichés, avec filtre « Actifs sans chien ». En cas d'échec du chargement des chiens, les coordonnées restent consultables et le filtre incomplet est désactivé.
- Recherche et filtre conservés uniquement en mémoire lors du retour depuis un dossier ; effacés lors de la sortie du module, du changement de compte, de structure ou de session. Le chargement est paginé et les chiens sont limités aux identifiants des dossiers visibles.
- Tableau de bord propriétaire BDSP : préparation des séances à venir sur sept jours (Paris), anomalies de binôme et dossiers inactifs, capacité dépassée ou synchronisation à vérifier. Les séances annulées, les pistes indépendantes et les inscriptions absentes/annulées sont exclues. Raccourcis vers la fiche et le mode terrain exacts ; aucune action automatique.
- Aucune migration, aucune modification RLS, aucune réservation, aucun rattachement, aucun décompte ni SMS déclenché par ces lectures. Tests avec données fictives.

- Le nombre affiché est celui des inscriptions internes, pas le nombre de places réservées dans Reservio ; capacité et diagnostic de synchronisation sont séparés (notamment pour les inscriptions avec plusieurs chiens).
