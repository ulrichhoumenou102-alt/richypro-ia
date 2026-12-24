# Sélecteur des opportunités classiques Basketball

Version : `richy-basketball-classic-selector-v1`

## Périmètre v1

- Marché classique retenu : vainqueur du match uniquement.
- Compétitions admises : NBA (1), NBL (6), EuroLeague (13), EuroCup (14).
- Source de calcul : projection existante de `basketball-engine.js`.
- Exige une projection prête et le niveau de fiabilité historique `modérée` du moteur (au moins 8 matchs par équipe et 30 matchs d'historique dans la compétition).
- Écarte les matchs terminés, annulés, reportés ou déjà commencés, les compétitions non autorisées, les historiques insuffisants et les marges projetées nulles.
- Déduplique par compétition + identifiant du match fournisseur.
- N'émet aucune probabilité, cote, handicap, ligne de total, marché de joueur ou marché statistique.

## Sens de la fiabilité

`modérée` décrit uniquement la profondeur de l'échantillon historique. Ce n'est pas une probabilité de réussite ni une calibration betting. La sortie garde donc `probability: null` et ne peut pas être utilisée pour annoncer les catégories Prudent / Équilibré / Audacieux.

## Limites

Le sélecteur fournit une première sélection déterministe et conservatrice sur le vainqueur. Il doit encore être évalué par backtest chronologique hors échantillon, compétition par compétition, avant d'être branché à la génération ou publication de coupons. Tant que cette validation et le stockage séparé des sélections Basketball ne sont pas réalisés, aucun coupon n'est généré.

## Tests

```bash
node tests/basketball-selector.test.js
```
