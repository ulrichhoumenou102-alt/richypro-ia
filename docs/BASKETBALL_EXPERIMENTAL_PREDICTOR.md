# Pronostics expérimentaux Basketball

## But et séparation

Ce module transforme les projections de scores du moteur existant en pronostic directionnel expérimental. Il ne remplace pas le sélecteur classique, ne crée aucune opportunité retenue et n'alimente aucun coupon.

## Périmètre et données

- NBA (ID 1), NBL (ID 6), EuroLeague (ID 13), EuroCup (ID 14) uniquement.
- Lecture seule des scores déjà présents dans l'historique Basketball.
- Aucun fournisseur, import, cron, écriture SQL ou modification de schéma.
- Historique limité à la même compétition et aux matchs terminés avant le coup d'envoi cible.
- Déduplication par identifiant de match fournisseur.
- Minimum de deux matchs antérieurs par équipe, conformément au moteur existant.

## Sortie

Le module expose le score estimé domicile/extérieur, le total, la marge projetée, le choix directionnel ou « Match trop incertain », le nombre de matchs utilisés et le niveau de fiabilité des données.

Une marge absolue inférieure à 3 points est classée « Match trop incertain ». Ce seuil de 3 points est une règle opérationnelle provisoire, pas un seuil statistiquement calibré. Il devra être évalué par compétition avant toute utilisation commerciale.

Aucune probabilité n'est calculée ni affichée. La fiabilité décrit la profondeur de l'historique, pas la chance que le pronostic soit correct. Les matchs passés, commencés, terminés, annulés ou reportés sont exclus des pronostics à venir. Un historique insuffisant produit « non évaluable », jamais un choix forcé.

## Limites

Les données actuelles ne comprennent pas les statistiques détaillées de joueurs, rebonds, passes, tirs ou rythme. Le pronostic porte donc uniquement sur le vainqueur et les scores d'équipe estimés. Le backtest historique déjà documenté montre que la performance est insuffisante pour revendiquer une précision fiable ; ce mode reste expérimental.

## Validation technique

Le test automatisé vérifie les compétitions autorisées, l'exclusion des matchs passés ou terminés, l'historique insuffisant, le cas neutre et la déduplication.
