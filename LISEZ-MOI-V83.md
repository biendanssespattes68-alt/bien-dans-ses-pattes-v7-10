# V8.3 Signature — accueil élève personnalisé

L'accueil « Mon espace » rassemble, sans changer de rubrique :
- le conducteur, ses chiens actifs et leurs photos privées existantes ; modification des photos dans un panneau replié ;
- les rendez-vous à venir ou en cours, du plus proche au plus éloigné, avec horaires de Paris, état de réservation, lieu et consignes lorsque le serveur les communique ;
- les forfaits BDSP avec le solde réel et l'historique horodaté des mouvements directement accessible ;
- les examens et certificats existants, avec ouverture/impression et téléchargement direct des PDF déposés ; absence de PDF clairement signalée ;
- la progression pédagogique et les objectifs renseignés, avec filtre par chien et période.

Les rubriques complètes restent accessibles. Chaque bloc fonctionne indépendamment : une indisponibilité ne masque pas les autres et un bouton de reprise est proposé. Les comptes non encore rattachés reçoivent une consigne de contact de l'administrateur.

## Sécurité et compatibilité
Réutilisation des RPC existantes et de la lecture authentifiée Storage, filtrage selon la structure et les identifiants des dossiers autorisés, garde contre les réponses devenues obsolètes. Les photos ne sont pas publiées, aucune donnée élève ne reste en cache applicatif. Les forfaits et leur historique sont affichés uniquement dans BDSP. Aucun nouveau privilège, changement de serveur ou changement de donnée par l'affichage du tableau.

La prise de rendez-vous, les décomptes, l'archivage, les résultats AMI et les SMS gardent leurs mécanismes actuels.

## Vérifications
`node tests/v83_student_test.cjs` : simulation complète de la structure DOM et des API, avec profils fictifs dans deux structures, contrôles des horaires, des photos, des certificats PDF, du solde et du journal, d'une indisponibilité partielle, reprise et isolement lors d'un changement d'espace.
Tests de syntaxe et fonctions V8, V8.1 et V8.2 réussis. Le scénario de navigateur V7.42 a également été adapté au nouvel accueil, mais l'environnement Chromium n'est pas fonctionnel et le téléchargement de son binaire est refusé. La vérification visuelle et authentifiée sur un téléphone/ordinateur réel reste à effectuer.
