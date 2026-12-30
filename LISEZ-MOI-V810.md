# V8.10 Signature — finaliser les participations
- Réservé au propriétaire de Bien dans ses pattes, dans Mode terrain, y compris les séances passées.
- Les participants présents peuvent être classés explicitement : forfait, bon cadeau (fonctionnement antérieur), séance à l'unité, invitation/offerte ou autre participation sans forfait. Les inscriptions ne sont jamais présumées présentes.
- Les titres hors forfait ne décomptent ni forfait ni cadeau et ne créent aucun paiement ; un forfait seulement pré-associé est détaché sans débit.
- Les présences classées disparaissent de la liste des participations à vérifier. Les absences et annulations sont distinctes. Le tableau de synthèse par séance distingue les traitements.
- Pour une séance à l'unité, accès au journal des règlements hors forfait du dossier et possibilité de saisir une somme réellement reçue, avec date réelle et mode, sans préremplir un tarif.
- Correction et réouverture du classement avec historique horodaté. Tant que le classement hors forfait est actif, le serveur interdit un décompte sur cette même participation. Un changement de séance/identité/statut retire le classement et conserve son historique tant que la participation existe.
- Le classement ne signifie pas que le prix a été payé. La réservation Reservio, le tarif public et les encaissements sont gérés séparément. Pas de paiement ou de décompte automatique.
- Migration additive database/v810_attendance_reviews.sql : table RLS propriétaire en lecture seule, RPC avec garde d'identité/révision et déclencheurs de sécurité.
