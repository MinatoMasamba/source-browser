---
name: css-scroll-driven-animations
description: Déporte les animations liées au scroll hors du thread principal avec CSS animation-timeline, scroll() et view(). À utiliser pour les effets de progression, apparition au scroll ou parallaxe légère sans JavaScript.
license: MIT
compatibility: Compatible avec les navigateurs supportant CSS Scroll-Driven Animations (Chrome 115+, Safari 26+, Firefox 159+ selon webstatus.dev). Prévoir un fallback pour les navigateurs plus anciens.
metadata:
  author: source-browser
  version: "1.0.0"
  category: animation
  tags: "scroll driven, animation-timeline, scroll(), view(), css, progression, parallaxe, sans javascript"
  triggers: "animation au scroll, scroll timeline, animation-timeline, view timeline, progression scroll, parallaxe css"
  modes: "design,ai-edit,edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# CSS Scroll-Driven Animations

## Objectif

Créer des animations liées au défilement fluides et performantes, sans listener JavaScript par frame.

## Procédure

1. Identifier l'effet : barre de progression, révélation d'éléments, changement d'échelle/opacité lié à la position.
2. Déclarer l'animation avec `animation-timeline: scroll()` (progression du conteneur) ou `view()` (visibilité d'un élément).
3. Définir des `animation-range` explicites pour éviter les états intermédiaires imprévus.
4. Utiliser uniquement des propriétés composées (`transform`, `opacity`) et fournir un état par défaut lisible sans animation.
5. Ajouter un fallback `@supports (animation-timeline: scroll())` et respecter `prefers-reduced-motion`.
6. Tester le scroll clavier, tactile et les conteneurs imbriqués.

## Règles

- Ne pas remplacer le scroll natif ni détourner la molette.
- Ne pas animer des propriétés de layout avec `animation-timeline`.
- Ne pas masquer du contenu essentiel quand l'animation n'est pas supportée.

## Sortie attendue

```json
{
  "timeline": "scroll() | view()",
  "animatedProperties": ["opacity", "transform"],
  "range": ["entry 0%", "entry 60%"],
  "fallback": "contenu visible sans animation",
  "reducedMotionHandled": true
}
```
