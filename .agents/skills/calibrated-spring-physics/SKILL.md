---
name: calibrated-spring-physics
description: Calibre la physique de ressort (stiffness et damping) pour des réactions sèches et précises sans rebond, et proscrit les easings bounce ou elastic datés dans les interfaces métier. À utiliser pour régler une animation Motion ou CSS.
license: MIT
compatibility: Compatible avec Motion, React Spring ou toute implémentation de ressort. Les valeurs sont des recommandations à vérifier visuellement.
metadata:
  author: source-browser
  version: "1.0.0"
  category: animation
  tags: "spring, ressort, stiffness, damping, bounce, elastic, motion, physique, ui metier"
  triggers: "animation ressort, spring, stiffness, damping, rebond, bounce, elastic, réglage animation"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Physique de ressort calibrée

## Objectif

Obtenir des animations réactives et crédibles, sans rebond gratuit ni lenteur perceptible.

## Procédure

1. Définir le ressenti cible : sec et précis (UI métier), fluide (panneaux), expressif (feedback ludique).
2. Pour une UI métier, partir de `stiffness` élevé (300–500) et `damping` élevé (30–45) avec une masse de 1, sans rebond visible.
3. Pour un feedback plus souple, baisser légèrement stiffness/damping mais vérifier qu'il n'y a pas d'oscillation prolongée.
4. Remplacer les easings `bounce`/`elastic` par un ressort calibré ou une courbe `cubic-bezier` de sortie décélérée.
5. Tester l'interruption : une nouvelle action doit rediriger le ressort sans à-coup.
6. Ajouter un fallback `prefers-reduced-motion` et vérifier le rendu réel.

## Règles

- Proscrire bounce/elastic dans les tableaux de bord, formulaires et outils métier.
- Ne pas utiliser de ressort pour une animation qui doit être strictement synchronisée (timer, progression).
- Signaler les valeurs non testées ou copiées sans ajustement.

## Sortie attendue

```json
{
  "feeling": "sec | fluide | expressif",
  "mass": 1,
  "stiffness": 420,
  "damping": 38,
  "bounceVisible": false,
  "reducedMotionFallback": true
}
```
