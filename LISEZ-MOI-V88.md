# V8.8 Signature — régularisation des règlements
- Accès réservé à l'administrateur propriétaire BDSP. Depuis Bilan financier, Forfaits et paiements ou la fiche élève.
- Saisir le montant effectivement reçu, sa date réelle (y compris une date passée), le mode (espèces, chèque, virement, carte, en ligne, autre) et le forfait concerné, ou choisir Hors forfait. Référence facultative ; distinguer deux règlements réellement identiques par des références différentes.
- Un règlement déjà saisi peut être corrigé (date, montant, mode, état, référence) ou annulé avec un motif obligatoire. Annuler une écriture n'effectue pas de remboursement bancaire. L'identité du dossier et son rattachement au forfait sont conservés : en cas d'erreur d'affectation, annuler puis ressaisir.
- Historique horodaté des créations et des modifications à partir de cette version ; aucun historique antérieur inventé.
- Le serveur contrôle les doublons, le périmètre et les modifications simultanées ; les montants réellement reçus restent distincts des tarifs Reservio.
- En cas d'historique incomplet, un forfait déjà marqué réglé peut conserver ce statut sur demande explicite ; les forfaits ne sont pas déclarés réglés automatiquement sur la seule base d'une réservation. Aucun mouvement de séances lié au règlement.
- Migration additive : database/v88_payment_corrections.sql, à appliquer avant la mise en ligne.
- Tests avec données fictives et transaction annulée ; aucune écriture de règlement réelle ajoutée.
