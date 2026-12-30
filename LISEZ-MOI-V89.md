# V8.9 Signature — tableau de bord personnel et régularisation des séances
Réservé au propriétaire de Bien dans ses pattes ; les espaces élèves et autres structures gardent leur fonctionnement.
- Tableau de bord personnel : séances du jour, participations à vérifier, liens directs vers le terrain, les règlements, les élèves et l'agenda.
- Mode terrain : « Séances à régulariser (30 jours) » ou date libre, même ancienne. Les entrées non validées et certaines présences sans décompte sont à vérifier, pas automatiquement débitrices.
- Confirmer le chien si nécessaire, choisir le pass et confirmer la présence/le décompte. Une présence déjà enregistrée sans pass peut être régularisée explicitement si elle n'a pas déjà été couverte autrement.
- Contrôle du forfait à la date réelle de l'entraînement : acheté au plus tard ce jour, valable à cette date, actif, solde suffisant. Un pass expiré depuis l'entraînement reste éligible s'il était valable ce jour-là et demeure actif. Aucun décompte pour une séance future, annulée, un cadeau déjà utilisé ou une présence déjà décomptée.
- Historique existant horodaté des mouvements du forfait, avec liaison à la séance ; pas de modification des horaires, réservations, inscriptions ou paiements réels pendant le développement.
- Migration additive et remplacement ciblé du trigger existant : database/v89_retroactive_attendance.sql.
- Tests fictifs : rétroactivité, absence de double décompte, forfait non valable à la date, séance future, restauration ; transaction annulée.
