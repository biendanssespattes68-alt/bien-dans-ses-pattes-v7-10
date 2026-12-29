# V8.2 Signature — progression et examens AMI

## Suivi pédagogique
- Synthèse par binôme/chien et période : nombre de pistes et de séances distinctes, cumul des distances et durées effectivement renseignées, dernier retour et prochains objectifs. Les mesures manquantes ne sont pas estimées.
- Même synthèse depuis la fiche 360°, le suivi de l'instructeur et le suivi personnel élève. Les élèves ne reçoivent que les pistes de leurs participations présentes dans leur structure active, via une fonction de lecture cloisonnée, sans notes privées ni chemins GPX.

## Examens BDSP
- Nouveaux examens mantrailing : AMI MT1 à MT5 exclusivement. Les anciens diplômes et résultats restent consultables, PDF privés inclus ; aucun diplôme EMP n'est modifié ou converti en AMI.
- Repères de préparation issus de la formation instructeur certifiant AMI V2.0. Les grilles officielles détaillées et leurs seuils ne sont pas fournis dans ce document ; l'instructeur renseigne la référence de la véritable grille, les scores, les critères éliminatoires, le traceur et le lieu. Aucun seuil n'est présumé ou calculé par l'application.
- Vérification d'inscription AMI, habilitation de l'examinateur et contrôle de cohérence obligatoires avant une décision finale. La saisie d'une inscription ne crée aucune adhésion externe. Aucun résultat n'est transformé automatiquement en certification officielle.
- Suivi des dates de transmission et de reconnaissance, seulement après démarche réelle. Motif de correction obligatoire pour les décisions historiques AMI corrigées, conformément aux contrôles serveur existants. Les autres structures gardent leur fonctionnement.

## Comptes élèves
- Les actions restent individuelles, soumises à prévisualisation, confirmation, contrôle serveur propriétaire et adresse réelle ; les domaines d'exemple sont exclus du registre d'invitations.
- La fonction d'activation applique ces vérifications à l'environnement de production ; une invitation ne constitue pas un compte associé ou confirmé.

## Vérifications
- `node tests/v82_progression_test.cjs` : agrégats, mesures partielles, cohérence AMI, isolement des réponses élève, contexte obsolète.
- `node tests/v82_activation_test.cjs` : simulations des droits, origine, adresses d'exemple, aperçu, invitation et association.
- Tests existants V8 : agenda, photos et registre de comptes. Contrôles de syntaxe JavaScript.
- Migration serveur `database/v82_ami_progression.sql` appliquée ; tests transactionnels de refus et de résultat AMI avec annulation intégrale des lignes de test. Vérification du refus anonyme et du périmètre de la fonction de suivi. Aucun examen ni adhésion réelle créés pour ces tests.
- Les essais navigateur authentifiés complets restent à effectuer : Chromium n'était pas disponible dans l'environnement de test local.

Les documents de référence, certificats et données élèves ne font pas partie du dépôt public.
