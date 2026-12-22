---
name: view-transitions-api
description: Utilise l'API native View Transitions pour des changements de vue ou de route fluides, en réservant Motion aux gestes continus et composants fortement interactifs. À utiliser pour les transitions de page, d'onglet ou de thème.
license: MIT
compatibility: Compatible avec les navigateurs supportant View Transitions (Baseline). Prévoir un fallback sans transition pour les autres.
metadata:
  author: source-browser
  version: "1.0.0"
  category: animation
  tags: "view transitions, api native, route, navigation, page transition, startviewtransition, css"
  triggers: "view transitions api, transition de page, transition de route, startViewTransition, animation native"
  modes: "design,ai-edit,edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# View Transitions API

## Objectif

Donner une continuité visuelle aux changements de vue/route sans embarquer de runtime d'animation lourd.

## Procédure

1. Vérifier que la transition concerne bien un changement de vue/route ou de thème, pas un geste continu.
2. Encapsuler le changement d'état dans `document.startViewTransition(() => update())` (ou l'équivalent framework/navigateur) en gardant la mise à jour synchrone et rapide.
3. Donner des `view-transition-name` uniques et stables aux éléments partagés ; éviter les doublons de nom dans un même état.
4. Définir les animations via `::view-transition-old()` et `::view-transition-new()` avec des durées courtes et `prefers-reduced-motion`.
5. Vérifier le focus, l'ordre de lecture et le scroll après transition.
6. Prévoir un fallback : si l'API est absente, effectuer la mise à jour sans transition.

## Règles

- Ne pas utiliser View Transitions pour un carrousel ou un drag continu : préférer Motion.
- Ne pas mettre d'opérations asynchrones longues dans le callback de transition.
- Ne pas dupliquer un `view-transition-name` sur plusieurs éléments visibles.

## Sortie attendue

```json
{
  "scope": "route | onglet | theme",
  "sharedNames": ["hero-image"],
  "durationMs": 220,
  "fallback": "mise à jour sans animation",
  "reducedMotionHandled": true
}
```
