# Backtest chronologique — sélecteur Basketball classique

Date de l'audit : 2026-12-24 21:59 UTC  
Branche : `basketball-coupons-build`  
Périmètre : NBA (1), NBL (6), EuroLeague (13), EuroCup (14)  
Source : lecture seule de `public.basketball_matches` dans le projet Supabase audité.

## Méthode

- Matchs ordonnés par date de début.
- Pour chaque match terminé, seules les rencontres terminées antérieures du même championnat sont utilisées.
- Les identifiants de matchs sont dédupliqués selon la clé du moteur (compétition + identifiant fournisseur, sinon clé composite).
- Le moteur conserve ses pondérations temporelles et saisonnières actuelles.
- Le seuil du sélecteur est appliqué sans l'assouplir : au moins 8 matchs antérieurs par équipe et 30 matchs antérieurs dans la compétition, avec une marge projetée non nulle.
- Aucun résultat futur n'est utilisé pour produire la projection d'un match historique.

## Résultat du test hors échantillon chronologique

| Compétition | Matchs terminés en base | Matchs où le moteur pouvait calculer une projection (minimum 2 antérieurs par équipe) | Sélections franchissant le seuil du sélecteur |
|---|---:|---:|---:|
| NBA | 66 | 31 | 0 |
| NBL | 6 | 0 | 0 |
| EuroLeague | 30 | 9 | 0 |
| EuroCup | 26 | 0 | 0 |
| **Total** | **128** | **40** | **0** |

Sur les 40 projections calculables avant application du seuil de fiabilité, l'exactitude directionnelle observée était de 48,4 % en NBA (31 matchs) et 33,3 % en EuroLeague (9 matchs). Ces résultats sont de petits échantillons exploratoires, non calibrés, et ne constituent pas une performance validée. Ils ne justifient pas d'abaisser le seuil ni de publier des pronostics.

## Disponibilité des matchs à venir

Au moment de la lecture (2026-12-24 21:59 UTC), 83 matchs futurs étaient présents dans les quatre compétitions. Aucun ne franchissait toutes les conditions du sélecteur.

| Compétition | Matchs futurs en base | Opportunités classiques retenues |
|---|---:|---:|
| NBA | 49 | 0 |
| NBL | 8 | 0 |
| EuroLeague | 10 | 0 |
| EuroCup | 16 | 0 |
| **Total** | **83** | **0** |

## Décision

- Ne pas réduire les seuils pour remplir artificiellement les opportunités ou les coupons.
- Ne publier aucune sélection Basketball à partir de cet historique actuel.
- Ne pas générer les coupons Prudent / Équilibré / Audacieux : aucune sélection admissible et aucune probabilité calibrée.
- Conserver le sélecteur en mode diagnostic jusqu'à amélioration naturelle de l'historique ou validation d'une méthode sur un échantillon suffisant.
- Aucun changement de base, import, cron, fournisseur, déploiement ou modification de la branche principale n'a été effectué dans cet audit.
