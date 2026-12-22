---
name: three-tier-metric-hierarchy
description: Organise un dashboard selon la méthode 3-tier metric hierarchy : bandeau KPI de résultat en haut, drivers explicatifs au milieu, diagnostics détaillés et tableaux en bas. À utiliser pour structurer ou réorganiser un dashboard.
license: MIT
compatibility: Compatible avec tout agent Agent Skills.
metadata:
  author: source-browser
  version: "1.0.0"
  category: dashboard
  tags: "dashboard, hierarchie, kpi, drivers, diagnostic, architecture, 3-tier, metrics"
  triggers: "hiérarchie des kpis, structure du dashboard, 3 niveaux, bandeau kpi, drivers, réorganise le dashboard"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Architecture en 3 niveaux de métriques

## Objectif

Garantir que l'écran répond d'abord à « comment allons-nous ? », puis « pourquoi ? », puis « que se passe-t-il précisément ? ».

## Procédure

1. **Niveau 1 — Résultat** : bandeau supérieur avec 3 à 7 KPI critiques contextualisés (valeur, comparaison, tendance).
2. **Niveau 2 — Drivers** : graphiques ou décompositions qui expliquent la variation des KPI (canaux, segments, périodes).
3. **Niveau 3 — Diagnostics** : tableaux détaillés, filtres, drill-down et anomalies.
4. Vérifier que chaque élément du niveau 2 est relié à un KPI du niveau 1 et que le niveau 3 permet d'agir.
5. Réduire ou déplacer tout composant qui ne sert aucun des trois niveaux.
6. Vérifier l'ordre visuel et la lecture F/Z dans le sens haut → bas, gauche → droite.

## Règles

- Ne pas noyer le niveau 1 avec des tableaux ou des filtres avancés.
- Ne pas imbriquer des cartes dans des cartes pour simuler une hiérarchie.
- Un KPI sans comparaison ni période n'est pas exploitable : le signaler.

## Sortie attendue

```json
{
  "tier1": [{ "metric": "CA du jour", "comparison": "vs hier" }],
  "tier2": [{ "driver": "Ventes par canal", "supports": ["CA du jour"] }],
  "tier3": [{ "table": "Dernières transactions", "actions": ["filtrer", "exporter"] }],
  "misplaced": []
}
```
