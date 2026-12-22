---
name: chart-selection-grammar
description: Choisit le type de graphique adapté à l'intention de comparaison : barres pour les catégories, courbes pour les tendances, donuts limités à 3–5 segments, nuages de points pour les anomalies et tableaux pour les valeurs exactes. À utiliser pour concevoir ou corriger une visualisation.
license: MIT
compatibility: Compatible avec tout agent Agent Skills.
metadata:
  author: source-browser
  version: "1.0.0"
  category: dataviz
  tags: "graphique, dataviz, barres, courbes, donut, nuage de points, tableau, comparaison, visualisation"
  triggers: "quel graphique choisir, choisir un chart, barres ou courbes, donut, nuage de points, visualisation de données"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Grammaire de sélection de graphique

## Objectif

Aligner le type de visualisation sur la question métier, pas sur l'esthétique.

## Procédure

1. Formuler l'intention : comparaison de catégories, évolution temporelle, composition, corrélation, distribution ou lecture exacte.
2. Appliquer la correspondance :
   - catégories → barres (horizontal si libellés longs) ;
   - tendances → courbes, 2 à 3 séries maximum ;
   - composition → donut uniquement avec 3 à 5 segments, sinon barres empilées ;
   - anomalies/corrélation → nuage de points ;
   - valeurs exactes → tableau.
3. Vérifier que les axes, unités, légendes et plages sont cohérents.
4. Limiter les séries, supprimer les doubles axes non justifiés et les effets 3D.
5. Prévoir une alternative accessible (tableau ou résumé textuel) pour chaque graphique.
6. Choisir le moteur adapté au volume via `recharts-tremor-charts`, `echarts-high-volume-viz` ou `visx-d3-custom-viz`.

## Règles

- Ne pas utiliser un donut pour plus de 5 segments ou pour comparer des valeurs proches.
- Ne pas utiliser de camembert/3D pour des tendances.
- Signaler les graphiques trompeurs (axe tronqué, échelle non linéaire non indiquée).

## Sortie attendue

```json
{
  "intent": "evolution",
  "recommended": "line",
  "engine": "recharts",
  "seriesLimit": 3,
  "accessibleAlternative": "table",
  "warnings": []
}
```
