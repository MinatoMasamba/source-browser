---
name: five-second-fz-scan
description: Applique le test des 5 secondes et la lecture en F/Z aux tableaux de bord : indicateur critique en haut à gauche, vue principale limitée à 3–7 KPI et statut global compréhensible immédiatement. À utiliser pour auditer la hiérarchie visuelle d'un dashboard.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Peut utiliser une capture ou le contexte visuel Source Browser.
metadata:
  author: source-browser
  version: "1.0.0"
  category: dashboard
  tags: "dashboard, lecture, fz, 5 secondes, hierarchie, kpi, priorisation, audit"
  triggers: "test des 5 secondes, lecture en F, lecture en Z, hiérarchie visuelle, indicateur critique, dashboard illisible"
  modes: "design,inspect,compare"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Test des 5 secondes et lecture F/Z

## Objectif

Vérifier qu'un utilisateur comprend le statut global et l'action prioritaire en moins de 5 secondes, sans lire chaque carte.

## Procédure

1. Identifier l'indicateur critique et l'action attendue.
2. Simuler une lecture F/Z : haut gauche → bas droite. Vérifier que le regard rencontre d'abord le KPI principal.
3. Compter les éléments de la vue principale : viser 3 à 7 KPI ou 5 à 9 composants ; déplacer le surplus en niveau secondaire.
4. Vérifier la hiérarchie des tailles, couleurs et contrastes entre titre principal, KPI, tendance et détails.
5. Supprimer ou déclasser les décorations, labels redondants et métriques non actionnables.
6. Définir l'ordre de lecture attendu et le comparer à l'ordre DOM pour l'accessibilité.

## Règles

- Ne jamais mettre l'information critique en bas à droite ou sous la ligne de flottaison.
- Ne pas utiliser la couleur seule pour signaler un statut.
- Signaler si l'utilisateur ne peut pas nommer l'état global en 5 secondes.

## Sortie attendue

```json
{
  "criticalMetric": "Chiffre d'affaires du jour",
  "firstFixation": "top-left",
  "visibleKpiCount": 6,
  "pass": true,
  "changes": ["déplacer le tableau en niveau 3", "agrandir la variation vs h-1"]
}
```
