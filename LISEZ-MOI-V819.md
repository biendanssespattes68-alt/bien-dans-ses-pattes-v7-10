# V8.19 — Réception GPX synchronisée
- Les GPX importés sont conservés dans une boîte privée Supabase, avant toute affectation pédagogique.
- Import depuis Réception GPX (plusieurs fichiers) ou depuis le formulaire pédagogique. Pour les partages PWA, se connecter, vérifier la structure, puis synchroniser les éléments locaux. Le cache de réception existant est utilisé comme file d'attente et n'est vidé qu'après confirmation serveur.
- Les fichiers présentés dans la boîte sont ceux du compte administrateur et de la structure active; actualiser ou revenir sur la fenêtre pour les revoir sur un autre appareil. Aucun accès aux élèves ou aux instructeurs non administrateurs.
- Déduplication par empreinte SHA-256; contrôle d'intégrité des octets côté serveur; limite existante de 2 Mo et 30 000 points. Les fichiers d'origine sont téléchargeables.
- Affectation aux fiches élèves ou aux pistes personnelles (Thalia/Charlotte) sans inscription pour les pistes personnelles. Le dépôt en ligne n'est retiré qu'après confirmation de la fiche; en cas d'échec, il reste en attente.
- Migration additive: appliquer database/v819_gpx_inbox.sql avant publication du frontend. Ne modifie aucun objet Storage ou dossier d'entraînement existant.
- Tests: tests/v815_core_test.cjs et tests/v815_browser_test.cjs (API simulée, deux contextes Chromium), plus contrôle des politiques RLS en base.
