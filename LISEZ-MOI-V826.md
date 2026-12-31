# V8.26 — formations et galerie

- Mes formations : quatre parcours distincts (instructeur ludique BDSP, instructeur certifiant AMI, traceur, éducateur canin). Le PDF AMI existant reste dans son emplacement de référence et est affiché sans duplication. Les sources publiques BDSP peuvent être associées au catalogue ; elles ne sont pas assimilées à un manuel complet.
- Les PDF importés restent dans la bibliothèque Supabase privée accessible uniquement au propriétaire administrateur BDSP. La vérification de taille et SHA-256 est conservée. Aucun support privé n'est inclus dans GitHub Pages.
- Galerie : les imports du propriétaire administrateur sont approuvés à l'arrivée effective de chaque fichier, y compris lors de la reprise après interruption. Les autres utilisateurs conservent la modération habituelle. Les autorisations de communication externe ne sont pas modifiées.
- Retrait : un média retiré disparaît de la galerie et de la fiche élève, dès confirmation serveur ; son fichier et ses signalements restent conservés selon les règles existantes de traçabilité.
- Migration requise : `database/v826_training_gallery.sql` avant mise en ligne.

Tests : catalogue privé et sources autorisées, parcours certifiant, imports PDF et GPX existants, lots de 100 photos, reprise sur erreur, validation propriétaire après stockage, retrait et maintien des signalements.
