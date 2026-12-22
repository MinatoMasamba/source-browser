---
name: gpu-animation-constraints
description: Encadre les animations web pour préserver les performances GPU : privilégier transform et opacity, éviter les recalculs de layout et proscrire le scroll hijacking. À utiliser avant d'ajouter une animation ou pour auditer une animation coûteuse.
license: MIT
compatibility: Compatible avec tout agent Agent Skills, CSS, React et Motion.
metadata:
  author: source-browser
  version: "1.0.0"
  category: animation
  tags: "animation, performance, gpu, transform, opacity, layout, scroll hijacking, 60fps, thread principal"
  triggers: "animation lente, performance animation, gpu, transform opacity, scroll hijacking, jank, 60 fps"
  modes: "design,ai-edit,inspect,debug"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Contraintes GPU et anti-scroll-hijacking

## Objectif

Animer sans bloquer le thread principal ni dégrader le défilement natif.

## Procédure

1. Identifier les propriétés animées : privilégier `transform` et `opacity`, éviter `width`, `height`, `top`, `left`, `margin`, `box-shadow` et les filtres coûteux sur de grandes surfaces.
2. Vérifier l'usage de `will-change` : uniquement sur les éléments réellement animés et de façon temporaire.
3. Supprimer tout détournement du scroll natif (capture de `wheel`, scroll snapping forcé, parallaxe bloquante) sauf demande explicite.
4. En React, isoler les animations dans des composants dédiés et éviter de déclencher des re-rendus à chaque frame (`requestAnimationFrame` + refs si nécessaire).
5. Respecter `prefers-reduced-motion` via `reduced-motion-safety`.
6. Mesurer avec les DevTools Performance : pas de long tasks ni de layout thrashing pendant l'animation.

## Règles

- Ne jamais animer une propriété de layout sur une liste ou une grille dense.
- Ne pas utiliser `scroll-behavior: smooth` global sans contrôle.
- Signaler toute animation qui bloque le scroll ou masque la position de scroll.

## Sortie attendue

```json
{
  "animatedProperties": ["transform", "opacity"],
  "layoutRecalculated": false,
  "scrollHijacking": false,
  "reducedMotion": true,
  "issues": []
}
```
