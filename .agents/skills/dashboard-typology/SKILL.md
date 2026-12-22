---
name: dashboard-typology
description: Qualifie un tableau de bord avant tout code (opérationnel, analytique, stratégique ou tactique) et aligne la profondeur d'information sur le persona (dirigeant, analyste, opérateur). À utiliser pour concevoir ou auditer un dashboard orienté décision.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Lecture seule pendant la qualification.
metadata:
  author: source-browser
  version: "1.0.0"
  category: dashboard
  tags: "dashboard, kpi, typologie, persona, analytique, strategique, tactique, decisionnel"
  triggers: "type de dashboard, conçois un dashboard, tableau de bord, kpi, persona dirigeant analyste operateur"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Typologie de dashboard

## Objectif

Choisir le bon type de tableau de bord et le bon niveau d'information avant de produire une interface. Un dashboard n'est pas une mosaïque de cartes : c'est un outil d'aide à la décision.

## Procédure

1. Identifier le type : **opérationnel** (suivi temps réel), **analytique** (exploration et tendances), **stratégique** (objectifs et synthèse dirigeant) ou **tactique** (pilotage intermédiaire).
2. Identifier le persona principal : dirigeant (synthèse, 1 écran), analyste (drill-down, filtres), opérateur (alertes, actions rapides).
3. Déduire les questions métier auxquelles l'écran doit répondre en moins de 5 secondes.
4. Fixer le nombre de KPI et le niveau de détail autorisé par persona (voir `three-tier-metric-hierarchy`).
5. Lister les données nécessaires, leur fraîcheur et les actions possibles.
6. Documenter le choix dans un court brief avant d'écrire du code.

## Règles

- Ne pas mélanger plusieurs typologies sans justification explicite.
- Ne pas afficher de détail analyste sur une vue dirigeant.
- Signaler toute demande qui manque d'objectif métier ou de persona.

## Sortie attendue

```json
{
  "type": "analytique | operationnel | strategique | tactique",
  "persona": "dirigeant | analyste | operateur",
  "questionsMetier": ["..."],
  "kpiCount": 5,
  "freshness": "temps reel | 5 min | quotidien",
  "notes": []
}
```
