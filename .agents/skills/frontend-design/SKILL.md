---
name: frontend-design
description: Base de direction visuelle en deux passes : plan de design compact (4–6 hex nommés, rôles typographiques, principes) puis code React/Tailwind de production sans clichés génériques. Inspiré du SKILL.md officiel anthropics/skills frontend-design.
license: MIT
compatibility: Compatible avec React, Tailwind et tout agent Agent Skills. Peut être combiné avec les skills de design system et d'accessibilité.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design
  tags: "frontend design, direction visuelle, anti slop, typographie, palette, react, tailwind, plan design"
  triggers: "design une interface, frontend design, direction artistique, nouvelle page, plan de design, ui générique, anti slop"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# frontend-design — direction visuelle en deux passes

## Objectif

Produire une interface avec une intention visuelle claire, avant d'écrire du code, et éviter les marqueurs génériques (dégradé violet, Inter par défaut, cartes imbriquées, texte gris sur fond coloré).

## Procédure

### Passe 1 — Plan de design compact

1. Résumer le produit, l'audience et l'émotion cible en 2 phrases.
2. Définir **4 à 6 couleurs hex nommées** avec leur rôle (fond, surface, texte, bordure, accent, alerte) via `colorize-chromatic`.
3. Définir les rôles typographiques : display, titre, corps, label, mono ; choisir des familles justifiées via `typeset-typography`.
4. Fixer 3 à 5 principes de mise en page (densité, grille, rythme, hiérarchie, mouvement).
5. Décrire l'anti-référence : ce que le design ne doit pas être.

### Passe 2 — Implémentation

6. Produire du code React/Tailwind prêt pour la production, en réutilisant les tokens et composants existants.
7. Vérifier les états complets, le responsive et l'accessibilité de base avant de considérer la passe terminée.

## Règles

- Ne pas coder avant d'avoir posé le plan visuel minimal.
- Ne pas utiliser de valeurs arbitraires Tailwind ni de couleurs en dur si un token existe.
- Ne pas empiler les cartes sans justification sémantique.

## Sortie attendue

```json
{
  "palette": ["#0b1220 ink", "#f5f1e8 paper", "#c2410c accent"],
  "typeRoles": { "display": "Fraunces", "body": "Source Sans 3", "label": "IBM Plex Mono" },
  "principles": ["grille éditoriale", "densité maîtrisée", "couleur réservée au sens"],
  "antiReference": "dashboard SaaS violet générique"
}
```
