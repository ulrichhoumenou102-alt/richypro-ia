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


## Candidat B — attaque/défense régularisé (évaluation exploratoire)

Le candidat B a été exécuté sur le même instantané en lecture seule, avec le même protocole chronologique et le même sous-échantillon apparié de 40 matchs. Son paramètre de régularisation par défaut est lambda = 5 ; il n'a pas été ajusté sur l'échantillon de test.

| Modèle | Matchs | Précision vainqueur | MAE domicile | MAE extérieur | MAE marge |
|---|---:|---:|---:|---:|---:|
| Moyenne de la compétition | 40 | 55,0 % | 10,14 | 10,62 | 12,64 |
| Moyennes historiques équipes | 40 | 45,0 % | 11,32 | 11,43 | 13,50 |
| Candidat B attaque/défense | 40 | 45,0 % | 10,71 | 10,98 | 13,18 |

### Détail par compétition

| Compétition | Matchs | Moyenne compétition | Moyennes équipes | Candidat B |
|---|---:|---:|---:|---:|
| NBA | 31 | 51,6 % | 48,4 % | 38,7 % |
| EuroLeague | 9 | 66,7 % | 33,3 % | 66,7 % |
| NBL / EuroCup | 0 | — | — | — |

La précision seule ne suffit pas : le candidat B réduit légèrement les erreurs de score par rapport aux moyennes historiques des équipes, mais il reste inférieur à la moyenne de compétition sur la précision et la MAE de marge. En NBA, sa précision est plus faible que les deux références. L'échantillon EuroLeague de neuf matchs est trop réduit pour conclure.

**Décision : candidat B non retenu pour l'application et non validé comme moteur de pronostic.** Il reste expérimental. Aucune probabilité ni opportunité de pari ne doit être publiée sur cette base.


## Audit de couverture historique — 25 décembre 2026

Audit SQL effectué en lecture seule sur les quatre compétitions autorisées. Les 128 matchs terminés avec score se répartissent ainsi :

| Compétition | Saison | Matchs terminés | Période observée |
|---|---|---:|---|
| NBA | 2025-26 | 24 | 2–9 oct. 2025 |
| NBA | 2026-27 | 42 | 19–24 déc. 2026 |
| NBL | 2025-26 | 0 | aucun match terminé |
| NBL | 2026-27 | 6 | 20–24 déc. 2026 |
| EuroLeague | 2025-26 | 20 | 30 sept.–3 oct. 2025 |
| EuroLeague | 2026-27 | 10 | 22–23 déc. 2026 |
| EuroCup | 2025-26 | 10 | 30 sept.–2 oct. 2025 |
| EuroCup | 2026-27 | 16 | 22–23 déc. 2026 |

### Diagnostic équipe

- NBA 2025-26 : les équipes ont seulement 1 à 3 matchs chacune dans cet instantané.
- NBA 2026-27 : les équipes ont seulement 2 à 3 matchs chacune.
- NBL 2026-27 : les équipes visibles ont 1 à 2 matchs chacune.
- EuroLeague 2025-26 : environ 2 matchs par équipe ; saison 2026-27 : 1 match par équipe.
- EuroCup : 1 match par équipe dans chacune des deux saisons représentées.

Ces données ne constituent pas un historique de saison exploitable. Les dates sont anormalement concentrées sur quelques jours et les équipes n'ont presque aucun recul. Le volume global de 128 est donc trompeur : le nombre de matchs par équipe et la couverture temporelle sont les vrais goulots d'étranglement.

### Décision opérationnelle

1. Ne pas entraîner ni valider un moteur de prédiction sur cet historique fragmentaire.
2. Ne pas activer le candidat B ni afficher des probabilités.
3. Conserver les lignes existantes ; aucune suppression, fusion, correction ou import n'a été effectué.
4. Avant toute collecte supplémentaire, identifier précisément la source actuellement utilisée, ses possibilités d'historique gratuit et la correspondance des identifiants équipe/compétition. Aucun fournisseur nouveau ni appel externe n'est autorisé dans ce travail.
5. Exiger un nouvel audit de couverture après toute collecte autorisée : matchs par équipe, dates couvertes, saisons, doublons et cohérence des scores.

**Statut : données insuffisantes pour un moteur Basketball fiable.** Les résultats des backtests précédents restent des diagnostics exploratoires, pas une preuve de capacité prédictive.


## Mode opérationnel « faire avec les données disponibles »

Décision de conception : au lieu de bloquer toutes les rencontres, un moteur adaptatif fournit une estimation de score avec un repli explicite :

1. Si les deux équipes ont au moins 2 matchs antérieurs dans la même compétition, utiliser leurs moyennes historiques attaque/défense.
2. Sinon, utiliser la moyenne de score domicile/extérieur de la compétition.
3. Si la compétition n'a pas au moins 3 matchs antérieurs, ne pas produire d'estimation.
4. Ne jamais transformer ces projections en probabilités. Les projections ne sont pas admissibles aux coupons.

Les sorties indiquent la source de l'estimation, le nombre de matchs historiques, une couverture « faible » ou « très faible », et un signal directionnel seulement lorsque les données d'équipe sont disponibles et que l'écart estimé atteint 5 points. Ce seuil sert uniquement à éviter les écarts minuscules ; il n'est pas calibré.

### Test de couverture sur les rencontres futures

Instantané consulté en lecture seule le 25 décembre 2026. Sur 82 rencontres programmées à venir :

| Compétition | Rencontres | Estimations produites | Basées équipes | Repli compétition |
|---|---:|---:|---:|---:|
| NBA | 49 | 49 | 49 | 0 |
| NBL | 7 | 7 | 0 | 7 |
| EuroLeague | 10 | 10 | 9 | 1 |
| EuroCup | 16 | 16 | 5 | 11 |
| **Total** | **82** | **82** | **63** | **19** |

Ce résultat signifie que le moteur peut fournir une estimation descriptive pour chaque rencontre future disponible dans cet instantané. Il ne signifie pas que les 82 estimations sont fiables ni qu'elles identifient 82 paris.

**Statut : prototype opérationnel en branche isolée uniquement.** Le module n'est pas encore branché à l'interface Basketball de l'application. Aucun coupon n'est généré. Aucun changement Supabase, aucune écriture, aucune fusion ni aucun déploiement.
