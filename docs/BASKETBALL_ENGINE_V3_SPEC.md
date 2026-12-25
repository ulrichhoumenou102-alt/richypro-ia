# Spécification expérimentale — moteur Basketball v3

Statut : spécification uniquement. Aucun moteur v3 n'est encore implémenté.

## 1. Périmètre strict

- Compétitions autorisées : NBA (provider league ID 1), NBL (6), EuroLeague (13), EuroCup (14).
- Un modèle et une évaluation distincts par compétition.
- Données existantes uniquement, en lecture seule.
- Aucun nouvel API/fournisseur, import, cron, changement SQL ou de schéma.
- Aucun changement au Football.
- v2 reste intact et isolé. Cette branche ne doit pas être fusionnée ni déployée sans autorisation explicite.

## 2. Problème à résoudre

Le benchmark chronologique disponible sur 40 matchs communs montre :
- v2 : 40 % de précision vainqueur, MAE de marge 12,71 points ;
- moyenne de la compétition : 55 %, MAE de marge 12,64 ;
- moyennes historiques des équipes : 45 %, MAE de marge 13,50.

Ce résultat ne prouve pas une infériorité statistique (échantillon petit et déséquilibré), mais il interdit de présenter v2 comme supérieur. Le v3 doit être jugé sur des matchs futurs dans le temps, jamais sur son ajustement aux données d'entraînement.

## 3. Familles de modèles candidates

Ne pas figer des coefficients arbitraires. Implémenter et comparer séparément, pour chaque compétition :

A. Référence compétition
- Moyennes de points domicile et extérieur calculées uniquement sur les matchs antérieurs à la date cible.
- Sert de baseline, pas de pronostic publiable.

B. Attaque/défense ajustées
- Estimer la force offensive et défensive de chaque équipe relativement à la compétition.
- Corriger les scores attendus selon la force de l'adversaire.
- Estimer l'avantage domicile à partir des seuls matchs antérieurs de la compétition.
- Réduire les estimations extrêmes vers la moyenne de compétition lorsque l'échantillon est faible.

C. Régression régularisée
- Modèle simple et interprétable, avec variables disponibles avant match : attaque, défense, domicile/extérieur et récence.
- Régularisation obligatoire pour limiter le surapprentissage sur les petits historiques.
- Pas de modèle complexe de type boosting/réseau neuronal tant que le volume de données ne le justifie pas.

## 4. Récence et saisons

- Pondération fondée sur le temps écoulé, jamais sur l'ordre artificiel des lignes.
- Tester plusieurs demi-vies sur des fenêtres chronologiques internes ; ne pas choisir une demi-vie après avoir observé les résultats du test final.
- Ne jamais mélanger les saisons sans contrôle : mesurer la stabilité des équipes et conserver un retrait vers la moyenne de compétition.
- Les matchs futurs, en cours, annulés, sans score valide ou postérieurs à la cible sont exclus.
- Aucun score ou statut ne peut être corrigé automatiquement par le moteur.

## 5. Backtest sans fuite temporelle

Pour chaque match cible :
1. Construire l'instantané avec les seuls matchs terminés avant le coup d'envoi cible.
2. Calculer les variables et paramètres uniquement sur cet historique.
3. Produire les scores attendus domicile/extérieur et la marge.
4. Enregistrer la prédiction avant de comparer au résultat réel.
5. Avancer chronologiquement et recommencer.

Les trois méthodes (v3, v2 et baselines) doivent être évaluées sur exactement les mêmes matchs cibles. Publier le nombre de matchs exclus et la raison de chaque exclusion.

## 6. Mesures obligatoires

Par compétition et globalement :
- MAE et RMSE du score domicile ;
- MAE et RMSE du score extérieur ;
- MAE et RMSE de la marge ;
- précision du vainqueur, avec égalités/temps supplémentaire traités selon une règle explicite et constante ;
- nombre de matchs évalués et couverture (part des matchs candidats pour lesquels le modèle peut produire une projection).

Ne pas utiliser la seule précision du vainqueur pour sélectionner le modèle. Une amélioration sur une métrique ne doit pas masquer une dégradation majeure sur les autres.

## 7. Seuils de validation

- Aucun seuil universel ne doit être inventé avant de connaître le volume réel par compétition.
- Une compétition avec trop peu de matchs de test est marquée « données insuffisantes », pas « validée ».
- Cible de travail avant toute prétention de robustesse : au moins 50 matchs de test chronologiques par compétition, répartis sur plusieurs périodes ; davantage est préférable.
- Le modèle doit battre la baseline compétition sur les métriques principales, sans détérioration matérielle sur les autres, et montrer une performance stable sur plusieurs fenêtres temporelles.
- Si le volume requis n'est pas atteint, le v3 reste expérimental et ne génère aucune opportunité publiée.

## 8. Probabilités et sélections

- Les scores et marges projetés ne sont pas des probabilités.
- Aucune probabilité de victoire ou de pari ne sera affichée sans calibration hors échantillon dédiée (Brier score, log loss et courbes de fiabilité).
- Une projection ne devient pas automatiquement une opportunité.
- Le sélecteur reste séparé du prédicteur et conserve des critères stricts de qualité et de données.
- Pas de coupons fondés sur des projections non validées.

## 9. Tests logiciels obligatoires

- Isolation stricte des quatre compétitions autorisées.
- Anti-fuite temporelle, y compris égalité d'horodatage et fuseaux horaires.
- Exclusion des matchs futurs, en cours, annulés ou invalides.
- Gestion des équipes avec historique nul ou faible.
- Absence de NaN/Infinity et de scores/probabilités inventés.
- Déterminisme : mêmes données et paramètres = mêmes sorties.
- Anti-doublon et idempotence des évaluations.
- Non-régression : v2 inchangé, Football inchangé, aucune écriture en base.

## 10. Étapes de réalisation

1. Geler un instantané de données existant en lecture seule et documenter sa couverture.
2. Écrire le harnais de backtest chronologique et les baselines reproductibles.
3. Implémenter les candidats A/B/C dans des modules v3 isolés.
4. Exécuter tests unitaires, tests anti-fuite et backtests appariés.
5. Produire un rapport par compétition ; bloquer toute sélection si les preuves sont insuffisantes.
6. Soumettre les résultats pour validation humaine avant toute intégration.

## 11. Interdictions de cette phase

Aucune écriture Supabase, migration, import, nouvel abonnement, nouveau fournisseur, modification du moteur v2, modification Football, fusion de PR ou déploiement.
