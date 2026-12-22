---
name: motion-layout-transitions
description: Utilise Motion (motion/react, ex-framer-motion) pour les transitions de layout : props layout et layoutId pour les éléments partagés, AnimatePresence avec key obligatoire pour les sorties du DOM. À utiliser pour animer un changement structurel ou une transition entre vues.
license: MIT
compatibility: Compatible avec React et motion/react. La dépendance Motion doit être installée dans le projet.
metadata:
  author: source-browser
  version: "1.0.0"
  category: animation
  tags: "motion, framer motion, layout, layoutid, animatepresence, react, transition, elements partages"
  triggers: "motion react, framer motion, layout animation, layoutid, animatepresence, sortie du dom, transition de vue react"
  modes: "design,ai-edit,edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Transitions de layout avec Motion

## Objectif

Animer les changements structurels et les montages/démontages sans casser la continuité spatiale ni l'accessibilité.

## Procédure

1. Vérifier que Motion est déjà utilisé ; sinon proposer une transition CSS ou View Transitions plus légère.
2. Pour un changement de taille/position : appliquer `layout` ; pour un élément partagé entre deux arbres : utiliser le même `layoutId`.
3. Pour les sorties du DOM : envelopper dans `AnimatePresence` et fournir une `key` stable unique à chaque enfant.
4. Définir des transitions courtes et respecter `useReducedMotion()` pour désactiver ou simplifier les mouvements.
5. Attention aux bordures et ombres : déclarer `borderRadius`/`boxShadow` via `style` si nécessaire pour que Motion corrige la déformation de scale.
6. Éviter les animations de layout sur des listes très longues ; préférer transform/opacity.

## Règles

- Ne jamais oublier la `key` dans `AnimatePresence` : la sortie ne s'exécute pas correctement.
- Ne pas mélanger `layout` et animations manuelles concurrentes sur le même axe.
- Prévoir un état statique complet quand `prefers-reduced-motion` est actif.

## Sortie attendue

```json
{
  "technique": "layout | layoutId | AnimatePresence",
  "keysStable": true,
  "reducedMotionHandled": true,
  "files": ["src/components/..."]
}
```
