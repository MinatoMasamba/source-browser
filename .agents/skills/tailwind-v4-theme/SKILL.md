---
name: tailwind-v4-theme
description: Projette les tokens dans Tailwind CSS v4 avec @theme, :root et @theme inline pour les tokens sémantiques thématisés, et interdit les valeurs arbitraires (bg-[#3D5AFE], p-[17px]). À utiliser pour configurer ou corriger un thème Tailwind v4.
license: MIT
compatibility: Compatible avec Tailwind CSS v4.0–4.3. Vérifier la version installée avant d'appliquer.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design-system
  tags: "tailwind v4, @theme, @theme inline, variables css, tokens, theme, arbitraire, design system"
  triggers: "tailwind v4, @theme, configurer le thème, tokens tailwind, valeurs arbitraires, thème clair sombre tailwind"
  modes: "design,ai-edit,edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Projection Tailwind CSS v4 (@theme)

## Objectif

Exposer les tokens comme utilitaires Tailwind cohérents, sans valeurs arbitraires ni duplication.

## Procédure

1. Déclarer les variables invariantes (espacements, rayons, polices, breakpoints) dans `@theme`.
2. Définir les tokens sémantiques thématisés dans `:root` et `.dark`, puis les référencer dans `@theme inline`.
3. Utiliser les classes générées (`bg-primary`, `text-muted-foreground`, `rounded-md`) dans les composants.
4. Interdire les valeurs arbitraires (`bg-[#3D5AFE]`, `p-[17px]`) et les remplacer par un token ; ajouter une règle de lint si l'outil le permet.
5. Vérifier que les variables CSS existent et que les contrastes tiennent dans les deux thèmes.
6. Ne pas éditer les tokens générés à la main : modifier la source DTCG puis rebuilder.

## Règles

- Ne pas mélanger `tailwind.config.js` legacy et `@theme` sans raison de migration.
- Ne pas référencer une variable non définie dans `@theme inline`.
- Signaler les classes arbitraires restantes dans le diff.

## Sortie attendue

```json
{
  "entryCss": "src/styles/index.css",
  "themeVars": ["--color-primary", "--radius-md", "--font-display"],
  "arbitraryClassesFound": 0,
  "themes": ["light", "dark"],
  "notes": []
}
```
