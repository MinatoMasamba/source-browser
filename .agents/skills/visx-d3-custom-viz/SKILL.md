---
name: visx-d3-custom-viz
description: Réserve visx et D3.js aux visualisations propriétaires nécessitant un contrôle fin du DOM/SVG, sans réécrire les graphiques standards. À utiliser pour des visualisations sur mesure complexes ou des diagrammes métier spécifiques.
license: MIT
compatibility: Compatible avec React pour visx et JavaScript/SVG pour D3. Les dépendances doivent être présentes dans le projet.
metadata:
  author: source-browser
  version: "1.0.0"
  category: dataviz
  tags: "visx, d3, svg, custom, visualisation, diagramme, controle fin, sur mesure"
  triggers: "visx, d3, visualisation sur mesure, diagramme custom, svg complexe, graphique propriétaire"
  modes: "design,ai-edit,edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Visualisations sur mesure visx et D3

## Objectif

Obtenir un contrôle fin du rendu SVG/DOM pour des besoins non couverts, sans complexité inutile ni duplication.

## Procédure

1. Vérifier qu'aucune solution standard (Recharts, ECharts, Tremor) ne couvre déjà le besoin.
2. Définir la spécification visuelle : dimensions, échelles, encodages, interactions, légende et valeurs exactes.
3. Utiliser visx en priorité en React (primitives composables) ou D3 pour les calculs d'échelle et de disposition ; limiter les manipulations DOM directes.
4. Gérer les marges, le redimensionnement, les données vides et les libellés qui se chevauchent.
5. Ajouter des rôles/aria et une alternative tabulaire ou textuelle.
6. Tester le rendu sur cas limites : valeurs négatives, zéro, données manquantes, grand nombre de catégories.

## Règles

- Ne pas réécrire un graphique standard couvert autrement.
- Ne pas mélanger D3 et React sur le même nœud DOM.
- Signaler les visualisations dont la complexité dépasse le besoin métier.

## Sortie attendue

```json
{
  "library": "visx | d3",
  "justification": "diagramme de flux métier propriétaire",
  "scales": ["linear", "band"],
  "accessibility": "aria-label + tableau alternatif",
  "edgeCasesChecked": ["vide", "négatif", "clic"]
}
```
