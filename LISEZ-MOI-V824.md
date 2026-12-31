# V8.24 Signature — pistes, archives et bilans

- Fiche élève et fiche 360 : 10 pistes récentes, historique dépliable paginé et détails, filtres communs aux statistiques et à la liste. Aucun archivage destructif ni décompte de forfait.
- Dossier administrateur : bilan PDF de la piste et récupération des GPX archivés, avec contrôle du contexte et du chemin de stockage.
- GPX : glisser-déposer sur PC, reconnaissance des accents remplacés par des underscores et des suffixes de téléchargements, ancien chien inactif ignoré uniquement si le même conducteur possède un seul profil actif correspondant. Les collisions entre conducteurs ou entre profils actifs restent en réception.
- Nouvelle piste : date de réalisation GPX préremplie, conservation d'une date modifiée manuellement avec confirmation explicite en cas de divergence. Une piste déjà enregistrée dont la date diffère peut être corrigée après confirmation si sa participation présente correspond au jour réel du GPX; aucun forfait modifié.
- Vérification SHA-256 des fichiers archivés avant le retrait de la réception, également lors d'une reprise d'affectation automatique. Les pistes personnelles restent dans leur circuit séparé.
- Bilans BDSP : le propriétaire peut charger un scan depuis son appareil et signer après validation explicite de l'aperçu. Le scan est conservé uniquement en mémoire pendant la session, effacé à la déconnexion; rien n'est chargé dans le dépôt public ni envoyé à Supabase. Il s'agit d'une signature visuelle du PDF, pas d'une signature numérique certifiée. La conservation privée permanente du scan et le partage des cartes/PDF aux comptes élèves restent des évolutions distinctes.

Aucune migration, RLS inchangée. Les tests emploient uniquement des données fictives. Les anciennes pistes ne sont pas modifiées automatiquement. La copie indépendante OneDrive des GPX demeure recommandée.
