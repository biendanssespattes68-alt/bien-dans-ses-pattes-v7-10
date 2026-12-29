# V8 Signature

Cette version part de la V7.43. Les fonctionnalités existantes, le décompte des forfaits, les certificats privés et le centre de notifications sont conservés.

- Thème BDSP anthracite, ambre et orange, thèmes existants des autres structures, mode sombre et navigation mobile.
- Tableau de bord en cartes cliquables. Espace élève avec aperçu des prochaines séances, des forfaits valides et des certificats obtenus. Fiche administrateur 360° conservée.
- Photos facultatives des conducteurs et des chiens. JPEG/PNG/WebP, recadrage carré, compression et réencodage local JPEG. Téléchargement authentifié dans le bucket privé existant, aucun stockage hors ligne. Les métadonnées sont modifiées uniquement via les RPC contrôlées et les politiques Storage existantes. Les anciens fichiers sont retirés après confirmation de la nouvelle référence ; un échec réseau peut nécessiter un nettoyage ultérieur par l'administrateur.
- Lecture de Google Agenda selon la période sélectionnée, heure de Paris, actualisation manuelle ou toutes les cinq minutes si l'onglet est visible et sans détail en cours d'édition.
- Synchronisation serveur des inscriptions sur 30 jours avec pagination. Courriel et téléphone uniques et concordants, nom du conducteur éventuellement suivi du nom d'un chien actif. Les séances individuelles Reservio sont synchronisées si le titre identifie le binôme sans ambiguïté et la description identifie une séance individuelle. Les événements TCEC/UCRPD et les dossiers ambigus ne sont pas importés automatiquement. Les nouveaux rendez-vous individuels sont enregistrés avec l'activité « individual » en attendant une catégorisation métier.
- Aucun changement des réglages SMS, aucun SMS envoyé par une actualisation de l'écran. Les protections contre les décomptes ou présences déjà validés restent en vigueur.

## Contrôles

Tests locaux Node : syntaxe JavaScript et TypeScript, correspondance des inscriptions fictives, pagination, filtre des structures, protection des chemins photo. Contrôles serveur après activation : lecture propre autorisée, autre élève refusé, appel anonyme refusé, synchronisation interdite aux élèves. Les tests de navigateur historiques nécessitent un Chromium fonctionnel : le binaire du présent environnement est absent.

Les fichiers personnels des certificats ne doivent jamais être déposés dans ce dépôt public. L'application conserve le mécanisme de dépôt PDF privé de V7.42.
