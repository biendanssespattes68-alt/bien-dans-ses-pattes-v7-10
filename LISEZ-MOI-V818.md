# V8.18 — Accès élèves et adhérents
- L’organigramme s’affiche en lecture seule dans les espaces personnels BDSP et UCRPD autorisés. Prénoms, fonctions, qualifications et portraits compatibles uniquement : ni dossiers privés, ni noms de famille, ni modification ou export. Les règles de portrait (refus et photo de dos) restent appliquées côté serveur.
- Les tables d’administration restent réservées au propriétaire. La projection de consultation vérifie une adhésion active et un dossier personnel actif de la structure demandée.
- Une double appartenance autorisée explicitement par le propriétaire permet d’utiliser le même compte confirmé BDSP dans l’UCRPD. L’autorisation en attente est consommée à la première connexion éligible. Si un dossier UCRPD existe ou un accès est révoqué, intervention administrateur obligatoire.
- Aucun nouveau compte, aucune invitation, aucune copie de chien, historique, consentement, forfait ou note privée. Le dossier UCRPD est créé avec le même identifiant de personne et les coordonnées minimales lors de l’activation. Les droits restent indépendants.
- Migration additive : appliquer database/v818_member_access.sql avant de publier le frontend.
