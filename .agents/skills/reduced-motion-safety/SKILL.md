---
name: reduced-motion-safety
description: Respecte WCAG 2.2 et la préférence prefers-reduced-motion en enveloppant chaque animation CSS et en utilisant useReducedMotion en React pour fournir une alternative sobre (fondu simple ou état statique). À utiliser avant de livrer toute animation.
license: MIT
compatibility: Compatible avec CSS, React et Motion.
metadata:
  author: source-browser
  version: "1.0.0"
  category: accessibility
  tags: "reduced motion, prefers-reduced-motion, wcag, accessibilite, animation, vestibulaire, usereducedmotion"
  triggers: "reduced motion, prefers-reduced-motion, accessibilité animation, mouvement réduit, vertige, animateur accessibilité"
  modes: "design,ai-edit,inspect,test"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Sécurité vestibulaire et reduced motion

## Objectif

Garantir qu'aucun mouvement ne gêne les utilisateurs sensibles au mouvement, tout en conservant le sens de la transition.

## Procédure

1. Recenser toutes les animations CSS, transitions et animations JS/Motion du composant.
2. Envelopper les animations CSS dans `@media (prefers-reduced-motion: reduce)` ou fournir une règle globale qui les réduit.
3. En React/Motion, utiliser `useReducedMotion()` et remplacer les déplacements/zooms/parallaxes par un fondu court ou un changement d'état instantané.
4. Pour les animations indispensables (chargement), fournir un indicateur statique compréhensible.
5. Supprimer les auto-play, secousses, flashs et parallaxes en mode reduced motion.
6. Tester en émulant la préférence dans le navigateur et vérifier qu'aucune information n'est perdue.

## Règles

- Ne pas simplement mettre `animation: none` si l'état final devient invisible ou incompréhensible.
- Ne pas oublier les transitions `transition: all` et les animations de scroll.
- Signaler toute animation qui ne possède aucun fallback.

## Sortie attendue

```json
{
  "animationsFound": 4,
  "withReducedMotionFallback": 4,
  "fallbackType": "fondu 120ms | état statique",
  "issues": []
}
```
