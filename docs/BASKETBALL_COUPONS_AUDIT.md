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


## Vérification complémentaire — source des opportunités classiques

Inspection du code et lecture seule de la base Supabase reliée à cette application (`qdtpqokehfdqtkttsztr`) :

- `loadSelectedPicks()` ne charge que les exécutions `richypro-selector-v1.4` en mode `shadow`, puis les lignes `selection_picks_v14` ayant un `prediction_id` et aucun `experiment_prediction_id`.
- La clé étrangère de `selection_picks_v14.match_id` pointe vers `public.matches(id)` — la table Football. Elle ne référence pas `basketball_matches`.
- Le moteur Basketball actuellement livré ne possède pas de sélecteur classique : il ne produit que des projections de score, de total et de marge.
- Aucune table Basketball dédiée aux opportunités retenues n'a été trouvée dans le schéma de l'application.
- Les 56 picks v1.4 présents sont dans le circuit Football et ne peuvent pas être réutilisés pour les matchs Basketball.
- `basketball_match_statistics` contient actuellement 0 ligne. Les matchs disponibles pour les quatre ligues autorisées sont : NBA 115 (66 terminés, 49 futurs), NBL 15 (6 terminés, 8 futurs), EuroLeague 40 (30 terminés, 10 futurs), EuroCup 42 (26 terminés, 16 futurs). Les totaux de statut peuvent laisser une ligne dans un état intermédiaire.

### Décision technique

Le générateur de coupons Basketball ne doit pas être écrit en se branchant sur `selection_picks_v14` : ce serait un mélange Football/Basketball et une erreur de référence de match. Il doit attendre une source réelle de sélections classiques Basketball retenues par un moteur dédié, ou une extension explicitement validée du moteur Basketball. Tant que cette source n'existe pas, aucun coupon Basketball ne peut être généré sans inventer des sélections.

Ces vérifications étaient en lecture seule. Aucune donnée, table, migration, configuration ou tâche planifiée n'a été modifiée.
