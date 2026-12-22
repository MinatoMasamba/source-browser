---
name: ui-ux-pro-max
description: Exploite une base hors ligne de styles, palettes, paires de polices, types de graphiques et stacks (React, Next.js, Vue, Svelte, SwiftUI, Flutter, Tailwind, shadcn/ui) pour choisir une direction UI cohérente. À utiliser pour explorer rapidement plusieurs directions créatives.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Inspiré du catalogue cross-agent ui-ux-pro-max / mdskills, sans dépendance obligatoire.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design
  tags: "ui ux pro max, catalogue, styles, palettes, polices, graphiques, stacks, react, flutter, tailwind, shadcn"
  triggers: "catalogue styles, palettes, paires de polices, ui-ux-pro-max, direction créative, choisir un style, stack ui"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# ui-ux-pro-max — exploration de directions UI

## Objectif

Choisir une direction visuelle cohérente en croisant style, palette, typographie, type de graphique et stack cible.

## Procédure

1. Clarifier le contexte produit : type d'interface (dashboard, landing, app mobile, outil interne), audience et personnalité.
2. Si la base ui-ux-pro-max est disponible, filtrer par stack et par style ; sinon utiliser les familles équivalentes documentées dans le projet.
3. Sélectionner une style, une palette (4–6 couleurs), une paire de polices et un type de graphique adapté.
4. Vérifier la cohérence avec la stack cible (React, Next.js, Vue, Svelte, SwiftUI, Flutter, Tailwind, shadcn/ui) et les composants déjà présents.
5. Rejeter explicitement les directions qui produisent les clichés anti-slop (violet générique, Inter par défaut, cartes imbriquées).
6. Produire une courte fiche de direction et la transmettre à `frontend-design` ou `taste-frontend`.

## Règles

- Ne pas mélanger plusieurs styles sans règle de composition.
- Ne pas choisir une palette sans vérifier les contrastes WCAG.
- Ne pas charger une base externe si le projet impose un fonctionnement hors ligne.

## Sortie attendue

```json
{
  "context": "dashboard analytique",
  "stack": "react + tailwind + shadcn/ui",
  "style": "editorial dense",
  "palette": ["#f8f5ef", "#17211b", "#2f6f4e", "#d97706"],
  "fontPair": ["Newsreader", "Public Sans"],
  "chartTypes": ["bar", "line", "table"],
  "rejected": ["saas violet", "glassmorphism"]
}
```
