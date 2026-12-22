---
name: advanced-effects-webgl
description: Encadre les effets avancés (shaders, scènes Three.js/WebGL, parallaxes multicouches) pour les limiter aux expériences expressives justifiées, avec un budget GPU maîtrisé et des replis tactile et clavier. À utiliser avant d'intégrer un effet 3D ou WebGL.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Three.js ou une bibliothèque WebGL doit être ajoutée uniquement si l'effet est validé.
metadata:
  author: source-browser
  version: "1.0.0"
  category: animation
  tags: "webgl, three.js, shaders, 3d, parallaxe, overdrive, gpu, performance, fallback"
  triggers: "three.js, webgl, shader, effet 3d, parallaxe, scène 3d, effet avancé, overdrive"
  modes: "design,ai-edit,debug"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Effets avancés et budget GPU

## Objectif

Autoriser les expériences expressives uniquement lorsqu'elles servent le produit, sans casser performance, accessibilité et contrôle utilisateur.

## Procédure

1. Expliciter la justification produit de l'effet et vérifier qu'une solution CSS/SVG/Canvas simple ne suffit pas.
2. Définir un budget : poids du bundle, nombre de draw calls, résolution plafonnée (DPR max 2), pause hors écran et réduction sur mobile.
3. Prévoir un fallback non-WebGL (image, dégradé, CSS) si le contexte échoue ou si reduced motion est actif.
4. Garantir un contrôle clavier/tactile complet des interactions et ne jamais dépendre du survol seul.
5. Respecter `prefers-reduced-motion`, la visibilité de l'onglet (`document.hidden`) et nettoyer les ressources au démontage.
6. Mesurer les FPS et la mémoire sur un appareil cible ; réduire ou supprimer l'effet s'il dégrade l'usage.

## Règles

- Ne pas ajouter Three.js pour un simple dégradé ou une icône animée.
- Ne pas bloquer le contenu principal derrière le chargement d'une scène 3D.
- Signaler tout shader ou effet sans fallback.

## Sortie attendue

```json
{
  "effect": "fond interactif",
  "justification": "landing produit",
  "library": "three.js | css | svg",
  "gpuBudget": { "maxDpr": 2, "pausedOffscreen": true },
  "fallbacks": ["image statique", "reduced-motion"],
  "approved": true
}
```
