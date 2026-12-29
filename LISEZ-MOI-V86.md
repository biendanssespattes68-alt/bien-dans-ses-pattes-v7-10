# V8.6 Signature — registre des certificats

Le tableau de bord propriétaire et le menu **Registre des certificats** permettent de visualiser les certificats obtenus dans la structure active, PDF déposé ou non, date de dépôt et état du compte élève. Filtres et recherche ; ouverture, téléchargement et dépôt du document officiel via les mécanismes privés existants ; accès à la fiche élève avec retour au registre. L'état du compte est distinct de la présence du PDF : un compte non confirmé n'est pas présenté comme prêt.

La nouvelle RPC `get_certificate_registry_v86` est en lecture seule, SECURITY INVOKER ; elle respecte les RLS existantes, vérifie l'identité du propriétaire et son appartenance administrative active à la structure demandée. Aucune nouvelle permission de table ni de fichier, aucune modification des certificats ou des accès. La présence du PDF représente un objet enregistré dans le stockage, non une validation du contenu du diplôme.

Vérifications SQL en transaction : compte propriétaire BDSP, 9 examens réussis et 8 PDF à la date du test ; un élève, une structure non autorisée et l'anonyme refusés. Le seul PDF absent est rattaché à un dossier de démonstration ; aucun dossier supprimé. Test UI fictif et suites antérieures. Aucun envoi, dépôt ou décompte réel.
