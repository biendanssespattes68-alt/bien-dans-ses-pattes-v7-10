# V8.11 Signature — journal financier et exports privés
- Bilan financier : filtrer le journal par nom/prénom d'élève, forfait, référence, état, moyen de paiement et rattachement, en plus de la période existante.
- Le total filtré concerne exclusivement les règlements marqués reçus. Les indicateurs du haut restent ceux de la période complète, indépendants du filtre.
- « Exporter le journal filtré (CSV) » télécharge toutes les écritures sélectionnées, y compris au-delà des lignes visibles. Les colonnes distinguent montant de l'écriture et montant reçu retenu, date réelle et date de saisie.
- « Exporter la synthèse mensuelle (CSV) » récapitule seulement les règlements reçus du filtre par mois, par moyen de paiement et par rattachement, sans double comptage.
- Export local UTF-8 avec séparateur point-virgule et décimales françaises ; les champs texte potentiellement interprétables comme des formules sont neutralisés.
- Aucun envoi vers un service tiers, aucune écriture de base, aucun paiement ou tarif déduit d'une réservation. Il s'agit du journal interne saisi, pas d'un rapprochement bancaire ou d'une comptabilité certifiée.
- Les fonctionnalités de la V8.10 sont conservées.
