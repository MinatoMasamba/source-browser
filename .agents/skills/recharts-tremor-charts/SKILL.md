---
name: recharts-tremor-charts
description: Implémente des graphiques React standards et des dashboards SaaS avec Recharts, shadcn/ui charts et Tremor, thématisés par variables CSS (--chart-1, etc.). À utiliser pour les visualisations courantes sans contrainte de très haute volumétrie.
license: MIT
compatibility: Compatible avec React, TypeScript et Tailwind. Recharts et Tremor doivent être installés ou ajoutés au projet.
metadata:
  author: source-browser
  version: "1.0.0"
  category: dataviz
  tags: "recharts, tremor, shadcn, react, graphique, chart, dashboard, css variables, theming"
  triggers: "graphique react, recharts, tremor, shadcn chart, courbe react, bar chart react, dashboard saas"
  modes: "design,ai-edit,edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Graphiques React natifs Recharts et Tremor

## Objectif

Produire des graphiques React maintenables, accessibles et cohérents avec le thème du design system.

## Procédure

1. Vérifier les dépendances existantes ; réutiliser Recharts, les wrappers shadcn/ui charts ou les composants Tremor déjà présents avant d'en ajouter.
2. Définir les couleurs via les variables CSS du thème (`--chart-1`, `--chart-2`, ...) et non en dur.
3. Mémoïser les données et configurations (`useMemo`) pour éviter les recalculs et re-rendus inutiles.
4. Configurer axes, grille discrète, infobulle, légende, unités et gestion des états vide/chargement/erreur.
5. Ajouter un titre ou `aria-label` décrivant l'information et un tableau de données alternatif si nécessaire.
6. Vérifier le rendu responsive via `responsive-adaptability` et le rendu visuel réel.

## Règles

- Ne pas réécrire un graphique standard avec D3 ou visx.
- Ne pas dépasser quelques milliers de points ; au-delà, basculer sur `echarts-high-volume-viz`.
- Ne pas utiliser de couleurs codées en dur ni d'animations non réduites.

## Sortie attendue

```json
{
  "library": "recharts",
  "component": "src/components/RevenueChart.tsx",
  "cssVariables": ["--chart-1", "--chart-2"],
  "statesCovered": ["loading", "empty", "error", "success"],
  "notes": []
}
```
