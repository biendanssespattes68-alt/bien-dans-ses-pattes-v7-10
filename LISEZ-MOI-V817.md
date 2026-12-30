# V8.17 — Organigrammes privés BDSP / UCRPD
- Un profil partagé, un portrait privé, plusieurs affiliations indépendantes. Les dossiers élèves existants restent la source du lien client ; les personnes sans dossier peuvent être ajoutées sans créer de client.
- Prénom affiché sur les cartes, nom complet dans « Voir la fiche ». Le rôle, le groupe, les qualifications, l’ordre et la visibilité se modifient par structure. Les noms et les portraits sont communs.
- Les portraits sont des JPEG réduits, stockés exclusivement dans une table protégée par RLS ; ni images personnelles, ni données du répertoire dans les fichiers de l’application.
- L’accès requiert le propriétaire et un rôle administrateur actif dans les deux structures. Les rôles affichés ne donnent aucun droit de connexion. TCEC conserve l’ancien fonctionnement.
- Impression/PDF depuis l’organigramme privé. Aucun changement de consentement de diffusion, des autres photos de profil, des forfaits ou des examens.
- Le stockage de l'organigramme V8.16 est conservé sans suppression. Le nouveau module utilise les tables V8.17 ; migration additive, sans effacement de données.

- Le refus explicite d’un portrait est conservé sur le profil partagé : initiale à la place du portrait, ajout bloqué côté application et base de données. Le retrait du refus exige la confirmation d’un changement d’accord.

- La préférence « photo de dos uniquement, sans visage visible » autorise une image seulement après confirmation manuelle ; aucune détection automatique du visage n’est effectuée.

### Correctif V8.17.1
- Projection des portraits alignée sur le champ de confirmation réellement validé. Un portrait indisponible ou non conforme conserve l’initiale sans bloquer l’annuaire. Le refus et la préférence de dos restent obligatoires.
