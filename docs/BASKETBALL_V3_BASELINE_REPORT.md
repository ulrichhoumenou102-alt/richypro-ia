# Rapport de référence — expérimentation Basketball v3

Date de l'instantané : 2026-12-25 (UTC)
Source : lecture seule de `public.basketball_matches` dans le projet Supabase `qdtpqokehfdqtkttsztr`.
Périmètre : provider league IDs 1, 6, 13 et 14 uniquement.
Aucune donnée n'a été écrite ou modifiée.

## Couverture observée

| Compétition | ID | Matchs terminés avec score |
|---|---:|---:|
| NBA | 1 | 66 |
| NBL | 6 | 6 |
| EuroLeague | 13 | 30 |
| EuroCup | 14 | 26 |
| **Total** | | **128** |

Les 128 lignes lues ont passé le nettoyage de base du banc de test. Cela ne signifie pas que les quatre compétitions disposent d'un historique suffisant pour une évaluation robuste.

## Méthode de comparaison

- Backtest chronologique : chaque prédiction utilise uniquement les rencontres strictement antérieures au coup d'envoi cible.
- Historiques isolés par compétition.
- Les trois méthodes sont évaluées sur les mêmes 40 matchs pour lesquels v2 et les deux baselines produisent toutes une projection.
- Échantillon apparié : NBA 31 matchs, EuroLeague 9 matchs. NBL et EuroCup : aucun match dans cet échantillon apparié.
- Précision du vainqueur calculée sur les matchs décisifs ; MAE calculée sur les scores et marges.
- Les moyennes de compétition et les moyennes historiques des équipes sont des références simples, pas des modèles validés.

## Résultats appariés

| Modèle | Matchs | Précision vainqueur | MAE domicile | MAE extérieur | MAE marge |
|---|---:|---:|---:|---:|---:|
| Moteur v2 | 40 | 40,0 % | 10,35 | 10,67 | 12,71 |
| Moyenne de la compétition | 40 | 55,0 % | 10,14 | 10,62 | 12,64 |
| Moyennes historiques équipes | 40 | 45,0 % | 11,32 | 11,43 | 13,50 |

## Résultats par compétition

### NBA — 31 matchs appariés

| Modèle | Précision vainqueur | MAE marge |
|---|---:|---:|
| v2 | 45,2 % | 13,57 |
| Moyenne compétition | 51,6 % | 13,66 |
| Moyennes équipes | 48,4 % | 14,58 |

### EuroLeague — 9 matchs appariés

| Modèle | Précision vainqueur | MAE marge |
|---|---:|---:|
| v2 | 22,2 % | 9,75 |
| Moyenne compétition | 66,7 % | 9,14 |
| Moyennes équipes | 33,3 % | 9,75 |

NBL et EuroCup ne disposent pas d'un nombre de matchs suffisant pour apparaître dans cet échantillon apparié.

## Interprétation et limites

1. Sur cet échantillon, v2 ne dépasse aucune des deux références sur la précision du vainqueur ni sur la MAE de marge.
2. L'écart EuroLeague est préoccupant, mais neuf matchs ne permettent aucune conclusion statistique solide.
3. Les historiques sont fragmentés dans le temps ; les 128 matchs ne constituent pas 128 observations interchangeables pour chaque équipe.
4. Le résultat ne valide pas non plus la baseline moyenne de compétition comme outil de pronostic.
5. Aucune probabilité de victoire ou de pari ne peut être déduite de ces métriques.

## Décision

- Conserver v2 comme référence expérimentale non validée.
- Conserver les baselines uniquement pour mesurer les performances.
- Ne publier aucune opportunité Basketball à partir de ces résultats.
- Continuer avec un candidat attaque/défense régularisé et un protocole rolling-origin identique.
- Exiger au moins 50 matchs de test chronologiques par compétition avant toute prétention de validation ; si ce seuil n'est pas atteint, déclarer les données insuffisantes.

## Traçabilité

Le module `basketball-v3-benchmarks.js` et ses tests sont isolés dans la branche `basketball-engine-v3-experiment`. Les tests locaux du module ont réussi et le workflow GitHub Actions a conclu `success`.
