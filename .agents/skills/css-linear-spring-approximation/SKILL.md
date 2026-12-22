---
name: css-linear-spring-approximation
description: Génère des courbes CSS linear() pour approximer un ressort ou une animation M3 Expressive sans runtime JavaScript sur les composants simples. À utiliser quand un effet spring est voulu en CSS pur.
license: MIT
compatibility: Compatible avec les navigateurs supportant linear(). Prévoir un fallback cubic-bezier pour les navigateurs plus anciens.
metadata:
  author: source-browser
  version: "1.0.0"
  category: animation
  tags: "linear(), css, spring, approximation, m3 expressive, courbe, sans javascript, easing"
  triggers: "spring en css, linear(), courbe linear, approximation ressort, m3 expressive, easing css"
  modes: "design,ai-edit,edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Approximation de ressorts en CSS linear()

## Objectif

Obtenir un ressenti de ressort ou M3 Expressive sur des composants simples sans charger de bibliothèque JavaScript.

## Procédure

1. Confirmer que l'animation est déclenchée par un état simple (hover, ouverture, toggle) et ne nécessite pas d'interruption dynamique complexe.
2. Définir les paramètres du ressort (stiffness, damping, masse) et échantillonner la courbe en 8 à 20 points de progression.
3. Générer `transition-timing-function: linear(0, 0.25, 0.7, ... 1)` ou `animation-timing-function: linear(...)`.
4. Limiter les propriétés animées à `transform` et `opacity`.
5. Prévoir un fallback `cubic-bezier` et désactiver l'animation avec `prefers-reduced-motion`.
6. Vérifier visuellement sur des durées courtes (150–350 ms) et éviter les rebonds excessifs.

## Règles

- Ne pas écrire des courbes `linear()` de centaines de points : préférer Motion pour les cas complexes.
- Ne pas utiliser `linear()` pour des animations longues ou synchronisées.
- Documenter les paramètres de départ pour permettre un ajustement futur.

## Sortie attendue

```json
{
  "css": "transition-timing-function: linear(0, 0.32, 0.72, 0.93, 1.02, 1);",
  "points": 6,
  "durationMs": 240,
  "fallback": "cubic-bezier(0.2, 0, 0, 1)",
  "reducedMotionHandled": true
}
```
