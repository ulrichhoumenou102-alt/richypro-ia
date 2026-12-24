# RICHYPRO IA — Audit initial de construction

Date: 2026-12-22  
Branche: `construction-richypro-ia`  
Dépôt: `ulrichhoumenou102-alt/richypro-ia`

## 1. Périmètre et sécurité

- Cette branche est le seul périmètre de construction.
- La branche `main` n'est pas modifiée.
- Le dépôt `richypro-ia-nouveau` n'est pas utilisé ni modifié.
- Aucun changement n'a été appliqué à Supabase, Railway, aux clés API ou aux tâches planifiées.
- Les identifiants publics déjà présents dans le client ne sont pas reproduits dans ce document. Aucune clé secrète ne doit être ajoutée au navigateur.

## 2. État du dépôt

Le dépôt contient actuellement deux fichiers à la racine :
- `index.html` : application monolithique HTML/CSS/JavaScript d'environ 59 Ko.
- `README.md` : description très courte du prototype.

Il n'y a pas encore de séparation en modules, de tests automatisés, de configuration de déploiement documentée ni de dossier serveur dans ce dépôt.

## 3. Architecture actuelle observée dans index.html

- Interface française avec authentification Supabase par e-mail et mot de passe.
- Connexion directe du navigateur au projet Supabase historique `qdtpqokehfdqtkttsztr`.
- Chargement des tables `competitions`, `teams`, `matches`, `selection_runs`, `selection_picks`, `daily_coupons` et `daily_coupon_events`.
- Chargement des analyses depuis la vue `analysis_markets_unified_v1`.
- Actualisation des scores côté navigateur toutes les 60 secondes.
- Application essentiellement conçue pour le football : les requêtes et les cartes de match ne portent pas de champ sport explicite.

## 4. Défauts fonctionnels confirmés dans le code

1. **Mélange des analyses et opportunités** : l'onglet « opportunités » est calculé directement à partir de toutes les lignes de `analysis_markets_unified_v1` dont la probabilité dépasse 70 %. Ce n'est pas une lecture exclusive des sélections validées par le moteur.
2. **Marchés statistiques non isolés** : le code reconnaît un onglet expérimental via `source_type`, mais les autres marchés statistiques peuvent encore apparaître dans la liste générale ou dans les opportunités.
3. **Limite de sélections non respectée partout** : les cartes de match peuvent afficher jusqu'à quatre sélections, alors que la règle cible est de trois opportunités classiques maximum.
4. **Dépendance à une version précise du moteur** : l'interface charge uniquement les exécutions `richypro-selector-v1.3` en mode `shadow`. Il faut vérifier le rôle de cette version avant de changer le branchement.
5. **Période de matchs limitée par l'interface** : le calendrier charge les matchs entre deux dates choisies. Cela ne constitue pas un écran complet d'historique.
6. **Authentification e-mail uniquement** : aucune option téléphone n'est implémentée dans cette interface.
7. **Administration non visible dans cette interface** : aucun espace administrateur dédié n'est défini dans le code inspecté.
8. **Basketball absent de la logique d'interface** : aucune navigation, structure de match, règle de marché ou séparation de sport n'est présente dans ce fichier.
9. **Sécurité à vérifier** : les règles RLS, les permissions des vues/fonctions et la séparation membre/administrateur doivent être auditées côté Supabase avant toute exposition publique. Une interface masquée ne constitue jamais un contrôle d'accès.

## 5. État de la base historique déjà audité en lecture seule

Les vérifications antérieures ont relevé environ 5 559 matchs, 366 équipes et 12 compétitions. La base contient aussi des prédictions et des sélections historiques. Les statistiques de matchs observées étaient anciennes au moment de l'audit et doivent être contrôlées avant d'être utilisées comme données fraîches.

Le schéma historique est principalement football. Aucune table basketball clairement dédiée n'a été identifiée dans le premier inventaire. La prise en charge du basketball doit donc être conçue explicitement, sans appliquer les calculs football aux matchs de basketball.

## 6. Plan de construction proposé

### Phase A — Stabilisation sans changement de base
- Séparer les responsabilités du fichier monolithique progressivement.
- Ajouter des tests ou vérifications reproductibles pour les filtres et les rendus.
- Faire dépendre « Opportunités retenues » des sélections effectivement retenues par le moteur.
- Isoler les marchés statistiques (corners, cartons, tirs, fautes) dans leur propre filtre et empêcher leur affichage dans les opportunités classiques.
- Appliquer la limite de trois opportunités classiques par match dans toutes les vues concernées.

### Phase B — Modèle multi-sport
- Définir un identifiant de sport explicite dans les données et dans l'interface.
- Conserver des règles de calcul séparées pour football et basketball.
- Ajouter les filtres sport, compétition et période.
- Vérifier les sources et les historiques disponibles avant de concevoir l'import basketball.

### Phase C — Fiabilité des données et automatisation
- Auditer les tâches planifiées, les fournisseurs, les quotas et les mécanismes de reprise.
- Définir la détection de panne, le fournisseur de secours, la prévention des doublons et la conservation de la dernière donnée fiable.
- Bloquer les prédictions lorsque les données ne sont pas suffisamment fiables.
- Éviter tout traitement fréquent qui n'apporte pas de valeur et surveiller les coûts.

### Phase D — Accès et interface finale
- Séparer strictement les droits membre et administrateur côté serveur/base.
- Étudier l'authentification e-mail ou téléphone sans imposer l'e-mail comme identifiant unique.
- Refaire les écrans mobiles selon la direction visuelle validée : bleu nuit/noir, accents dorés, identité football et basketball.
- Séparer accueil, matchs, analyses classiques, marchés statistiques, coupons, statistiques et paramètres.

## 7. Règles de changement

- Ne pas modifier `main` ni le projet Supabase de référence.
- Ne pas supprimer les données, fonctions, vues, secrets ou tâches historiques.
- Ne pas lancer d'import, de cron, de déploiement ou de migration sans validation explicite.
- Chaque modification doit être limitée à la branche de construction, documentée et vérifiée avant toute proposition de fusion.


## 8. Mise à jour — moteur Basketball (24 décembre 2026)

La branche de travail `basketball-engine-build`, créée depuis l'état actuel de `main`, contient maintenant un moteur Basketball autonome et son branchement dans l'écran Analyses.

- Compétitions strictement limitées aux identifiants 1, 6, 13 et 14 (NBA, NBL, EuroLeague, EuroCup).
- Historique terminé chargé par pages, sans limite arbitraire de 1 000 matchs.
- Calcul chronologique sans fuite du futur, séparation par compétition, dédoublonnage par identifiant de match.
- Pondération de la forme récente et de l'historique intersaison ; minimum de deux matchs antérieurs par équipe.
- Sorties limitées aux scores estimés, total, marge et qualité de l'historique. Pas de probabilité publiée.
- Backtest affiché globalement et par compétition.
- Tests de régression ajoutés dans `tests/basketball-engine.test.js`.

Limites : le modèle reste expérimental. Les données disponibles ne contiennent pas les statistiques détaillées des joueurs, tirs, rebonds, passes ou rythme. La pondération de 50 % de la saison précédente n'est pas validée pour les quatre compétitions. La NBL peut donc rester sans projection tant que le minimum historique n'est pas atteint.

Aucun changement n'a été effectué sur `main`, Supabase, les données, les secrets, les tâches planifiées ou le déploiement.
