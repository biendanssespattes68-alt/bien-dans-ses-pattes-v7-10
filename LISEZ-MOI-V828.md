# V8.28 — Archivage GPX résilient

- Les dépôts normaux restent dans le bucket privé `mantrailing-gpx`.
- En cas d'objet absent ou de stockage temporairement indisponible, une copie de secours immuable est créée à partir du fichier original déjà vérifié dans la réception privée. Le chemin déterministe, la taille et SHA-256 sont contrôlés, y compris à la relecture.
- La fiche ne reçoit le chemin qu'après vérification des octets. Les GPX reçus ne sont retirés de la réception qu'après la confirmation habituelle de la fiche. Un objet existant différent n'est jamais écrasé.
- Consultation, téléchargement, bilan, pistes personnelles et affectation automatique utilisent la même lecture sécurisée. Les droits restent limités aux administrateurs de la structure, et au propriétaire BDSP pour les pistes personnelles.
- L'erreur de dépôt initiale est conservée si le stockage et le secours échouent. Aucun changement de présence ou de forfait.
- Migration requise : `database/v828_gpx_archive_fallback.sql`. Le catalogue de secours est distinct de `storage.objects`; aucun changement manuel de métadonnées Storage.

Tests : dépôt normal, conflit exact, panne 500 / NoSuchKey, secours vérifié, reprise idempotente, panne totale, accès hors périmètre, régression GPX et bilan.
