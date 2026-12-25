# Moteur de prédiction Basketball — v2

## Périmètre protégé
- NBA (1), NBL (6), EuroLeague (13), EuroCup (14) uniquement.
- Lecture seule des tables Basketball existantes.
- Aucun fournisseur, import, cron, écriture SQL ou changement de schéma.
- Aucun changement au Football.

## Corrections de méthode
1. Minimum par défaut porté de 2 à 5 matchs antérieurs terminés par équipe. Un override explicite reste possible uniquement pour les tests/diagnostics.
2. Pondération de récence basée sur le temps écoulé, avec demi-vie de 60 jours, plutôt que sur le rang brut des matchs.
3. La récence est calculée à l'intérieur de chaque saison : la saison cible est ancrée à la date du match à prédire ; les saisons précédentes sont ancrées à leur dernière rencontre observée. Cela évite d'écraser artificiellement toute la saison précédente par son ancienneté calendaire.
4. La moyenne de référence du championnat applique désormais les mêmes pondérations saisonnières et temporelles que les profils des équipes.
5. L'ajustement domicile/extérieur n'est utilisé qu'à partir de 3 matchs dans le rôle concerné ; sinon le profil global est utilisé.
6. Le rétrécissement vers la moyenne de compétition utilise la taille effective de l'échantillon pondéré, pas seulement le nombre brut de matchs.
7. Le niveau « modérée » et le champ `selectionEligible` exigent 8 matchs bruts par équipe, au moins 5 matchs effectifs pondérés par équipe et 30 matchs historiques dans la compétition.

## Sorties et limites
- Scores estimés, total, marge et tailles d'échantillon brute/effective.
- Aucune probabilité de victoire ou de pari : aucune calibration fiable n'est disponible.
- Le modèle ne dispose pas des statistiques joueurs, rebonds, passes, tirs ou rythme.
- Les seuils de sélection ne sont pas abaissés. Les coupons restent suspendus tant que le backtest ne valide pas le modèle.

## Validation
Exécuter `node tests/basketball-engine.test.js`, puis les tests de sélecteur et de prédicteur. Le backtest chronologique complet doit être relancé sur un instantané de données figé et identique pour tous les calculs.
