---
name: echarts-high-volume-viz
description: Utilise Apache ECharts (Canvas/WebGL, chargement progressif) pour les visualisations à forte volumétrie, cartes géographiques, Sankey, sunburst et heatmaps. À utiliser au-delà de quelques milliers de points ou pour des types de graphiques avancés.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Apache ECharts est requis.
metadata:
  author: source-browser
  version: "1.0.0"
  category: dataviz
  tags: "echarts, high volume, canvas, webgl, geographique, sankey, sunburst, heatmap, performance"
  triggers: "beaucoup de points, echarts, carte géographique, sankey, sunburst, heatmap, graphique volumineux, canvas"
  modes: "design,ai-edit,edit,debug"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Visualisation haute volumétrie avec Apache ECharts

## Objectif

Afficher de grands jeux de données sans bloquer le thread principal, tout en gardant les interactions utiles.

## Procédure

1. Confirmer le besoin : plusieurs milliers de points, cartes, Sankey, sunburst, heatmap ou rendu Canvas/WebGL.
2. Choisir le renderer (`canvas` par défaut, `webgl` pour les séries très denses) et activer le chargement progressif (`progressive`, `progressiveThreshold`) ou la sampling (`large: true`).
3. Pré-agréger côté backend si possible et plafonner les points par graphique (viser ≤ 1 000 points visibles).
4. Désactiver les animations coûteuses ou les adapter via `prefers-reduced-motion`.
5. Gérer le cycle de vie : `init` sur conteneur dimensionné, `resize` via `ResizeObserver`, `dispose` au démontage.
6. Fournir titre, unités, légende et alternative tableau pour l'accessibilité.

## Règles

- Ne pas charger ECharts pour un graphique simple déjà couvert par Recharts.
- Ne pas mettre des dizaines de milliers de nœuds DOM ou d'étiquettes visibles.
- Signaler si le serveur renvoie des données non pré-agrégées ou des requêtes coûteuses.

## Sortie attendue

```json
{
  "engine": "echarts",
  "renderer": "canvas | webgl",
  "points": 1200,
  "progressive": true,
  "backendAggregationNeeded": false,
  "notes": []
}
```
