# Audit — Coupons Basketball

Date: 2026-12-24
Base: main (Basketball engine integrated in commit fdf1b706dc8314852f422854a4434ddeae90d15c)
Work branch: basketball-coupons-build

## Résultat de l'audit

### 1. État de l'interface coupons
- L'écran « Coupons du jour » lit les tables historiques `daily_coupons` et `daily_coupon_events`.
- Les détails des coupons sont reliés à la table Football `matches`, puis aux équipes et compétitions Football.
- Le rendu actuel résout les noms d'équipes et compétitions uniquement avec les fonctions Football.
- Le chargement est limité aux coupons publiés/réglés des sept derniers jours.
- Aucun générateur de coupons Basketball n'est présent dans `index.html`. Le code existant affiche des coupons déjà enregistrés.

### 2. État des données Basketball
- Les matchs Basketball sont dans `basketball_matches`, avec des équipes dans `basketball_teams` et des compétitions dans `basketball_competitions`.
- Les compétitions autorisées restent strictement NBA (1), NBL (6), EuroLeague (13) et EuroCup (14).
- Le moteur `RichyBasketballEngine` fournit des projections de scores, totaux et marges.
- Il ne fournit pas de probabilités calibrées, de cotes, de lignes de bookmakers ou de statistiques détaillées de joueurs.
- Le backtest existant mesure les erreurs de score et l'exactitude du vainqueur, mais ne constitue pas à lui seul une calibration de probabilités de paris.

### 3. Blocages à résoudre avant publication
1. Le schéma des coupons et le rendu doivent identifier explicitement le sport et la référence d'un match Basketball. Il ne faut pas traiter un identifiant de match fournisseur comme un identifiant de la table Football `matches`.
2. Une méthode de calibration hors échantillon, chronologique et séparée par compétition doit être validée avant d'afficher des probabilités ou d'affecter les catégories Prudent, Équilibré et Audacieux.
3. Les données disponibles ne justifient pas encore la publication automatique de six sélections par coupon. Une sélection insuffisamment documentée doit être écartée, et un coupon peut rester incomplet ou non publié.
4. Le règlement des événements doit utiliser les scores finaux confirmés de `basketball_matches`, sans modifier les résultats Football.

## Règles fonctionnelles à préserver
- Trois coupons Basketball par jour : Prudent, Équilibré, Audacieux.
- Jusqu'à six événements par coupon, sans forcer le remplissage.
- Événements et marchés diversifiés, sans répéter inutilement un même match.
- Résultats consultables après règlement.
- Protection anti-doublon et traitements idempotents.
- Aucune modification du moteur, des coupons ou des données Football.

## Sécurité et périmètre
- Audit du code uniquement.
- Aucune écriture Supabase, migration, suppression, import, activation de cron ou déploiement.
- Aucun changement de production.
- Les développements suivants doivent rester isolés sur cette branche jusqu'à validation.
