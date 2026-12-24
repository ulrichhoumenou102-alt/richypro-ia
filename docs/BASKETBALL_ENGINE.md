# Moteur de prédiction Basketball

## Périmètre

- Compétitions autorisées : NBA (1), NBL (6), EuroLeague (13), EuroCup (14).
- Données exclusivement lues depuis les tables Basketball déjà présentes.
- Aucun fournisseur externe, import, cron, écriture SQL ou modification de schéma.
- Aucun changement au moteur Football.

## Méthode `richy-basketball-weighted-v1`

1. Ne conserve que les matchs terminés, datés et avec deux scores valides.
2. Isole les historiques par compétition et équipe.
3. Pour chaque match cible, exclut strictement les matchs joués à la même heure ou après le coup d'envoi cible.
4. Déduplique par identifiant fournisseur du match.
5. Pondère les matchs récents davantage (décroissance de 0,92 par rang chronologique).
6. Pondère la saison cible à 100 %, la saison précédente à 50 %, et les saisons plus anciennes à 25 % ou moins.
7. Combine attaque de l'équipe et défense adverse, avec un ajustement domicile/extérieur lorsque l'échantillon de rôle contient au moins deux matchs.
8. Réduit l'effet des petits échantillons vers la moyenne de la compétition.
9. Suspend la projection si l'une des deux équipes n'a pas au moins deux matchs antérieurs exploitables.

## Sorties

- Score estimé domicile / extérieur.
- Total de points et marge estimés.
- Nombre de matchs antérieurs par équipe.
- Niveau de fiabilité des données.
- Backtest chronologique global et par compétition.

Aucune probabilité de victoire ou de pari n'est affichée : les données actuelles ne permettent pas une calibration fiable. Le niveau de fiabilité décrit la quantité d'historique, pas une probabilité de réussite.

## Limites connues

- La pondération de 50 % de la saison précédente est une hypothèse de départ ; le petit test NBA antérieur est encourageant mais non concluant.
- La même pondération pour NBL, EuroLeague et EuroCup reste provisoire.
- Les données détaillées de joueurs, rebonds, passes, tirs et rythme ne sont pas disponibles dans les tables actuelles. Le moteur ne prédit donc que les points d'équipe et le score final.
- La NBL peut rester sans projection lorsque l'historique par équipe est inférieur au minimum requis. Aucune projection ne doit être forcée pour remplir une compétition.

## Tests

Depuis la racine du dépôt, avec Node.js :

```bash
node tests/basketball-engine.test.js
```

Les tests couvrent la séparation des compétitions, l'exclusion des matchs futurs, le minimum d'historique et l'absence de probabilités non calibrées.
