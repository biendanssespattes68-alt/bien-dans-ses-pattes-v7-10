# V8.27 Signature — bilan signé et impression A4

- Le bilan individuel est compact, en deux colonnes, avec carte et signature sur la même feuille A4. L'impression ajuste l'échelle si la fiche contient de longues observations ; aucune donnée publique du bilan n'est tronquée.
- Cartes : Plan IGN / photographies aériennes IGN via Géoplateforme WMTS ; plus de serveur de tuiles OpenStreetMap. Les tracés GPX sont traités localement. Un fond incomplet ou indisponible est remplacé par le schéma GPS à l'échelle, sans tuiles d'erreur.
- Depuis le formulaire pédagogique élève ou personnel : **Enregistrer et signer le bilan** enregistre d'abord la piste puis ouvre directement son bilan. La signature exige une confirmation explicite.
- Scan conservé et versionné dans Supabase, dans l'espace BDSP privé du propriétaire administrateur ; aucun scan n'est inclus dans le dépôt public. L'outil de scan enlève le fond photographique par traitement local sans générer de tracés. Les anciens bilans signés restent liés à leur version de scan.
- La validation (empreinte du contenu visible, version du scan et date serveur) est retrouvée à chaque réouverture. Toute modification du contenu demande une nouvelle confirmation. Le retrait est persistant. Il s'agit d'une signature visuelle du bilan, non d'une signature électronique qualifiée.
- Les signatures V8.24 à V8.26 étaient uniquement apposées à l'aperçu local ; elles ne sont pas récupérables par la nouvelle base et doivent être validées de nouveau si nécessaire.
- Appliquer `database/v827_private_report_signatures.sql` avant mise en ligne. Tester la séparation des accès, l'absence de fuite de données, la validation et son retrait, l'export PDF monopage, les cartes en succès/erreur et l'enregistrement direct depuis le formulaire.
