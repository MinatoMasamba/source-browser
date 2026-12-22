---
name: figma-fidelity-implementation
description: Convertit une maquette Figma ou une image en interface en réutilisant strictement les composants et tokens existants avant d'en créer de nouveaux. À utiliser pour implémenter une maquette avec fidélité sans dette de design.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Peut utiliser une image, une capture ou un export Figma comme référence ; l'accès direct à Figma est optionnel.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design
  tags: "figma, maquette, image, fidelite, implementation, tokens, composants, design system, build-design"
  triggers: "implémenter une maquette, maquette figma, convertir une image en ui, fidélité au design, build-design, figma implement"
  modes: "design,ai-edit,edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Fidélité Figma et implémentation de maquette

## Objectif

Traduire une maquette en code cohérent avec le design system, sans créer de composants ou valeurs parallèles.

## Procédure

1. Analyser la maquette : structure, grille, espacements, typographie, couleurs, états et comportements responsive.
2. Faire l'inventaire des composants et tokens existants ; mapper chaque élément de la maquette vers l'existant.
3. Pour les écarts, décider consciemment : étendre un composant, ajouter un token ou justifier un nouveau composant.
4. Implémenter avec les tokens (pas de hex ni de px arbitraires) et les primitives accessibles du projet.
5. Comparer le rendu réel à la référence côte à côte (capture Source Browser ou outil visuel) et corriger les écarts.
6. Documenter les différences volontaires (responsive, accessibilité, contraintes techniques).

## Règles

- Ne pas copier les styles de la maquette aveuglément si le design system diffère sans le signaler.
- Ne pas créer un composant si un composant existant peut être étendu proprement.
- Signaler les états absents de la maquette (focus, erreur, vide, chargement).

## Sortie attendue

```json
{
  "reference": "capture/figma",
  "reusedComponents": ["Button", "Card", "Input"],
  "newTokens": ["color.accent.soft"],
  "newComponents": [],
  "gaps": ["état d'erreur non fourni"],
  "fidelityCheck": "comparaison visuelle effectuée"
}
```
