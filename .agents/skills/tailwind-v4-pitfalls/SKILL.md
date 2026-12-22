---
name: tailwind-v4-pitfalls
description: Évite les pièges Tailwind v4 : neutraliser la palette par défaut avec --color-*: initial, préfixer les espacements pour éviter les collisions --spacing-md/--container-md et configurer tailwind-merge pour les tailles personnalisées. À utiliser en cas de classe inattendue ou de conflit de thème.
license: MIT
compatibility: Compatible avec Tailwind CSS v4 et tailwind-merge. Les correctifs doivent être validés avec la version exacte du projet.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design-system
  tags: "tailwind v4, pieges, collisions, --color-*: initial, spacing, container, tailwind-merge, configuration"
  triggers: "tailwind v4 bug, collision spacing container, palette par défaut, --color-*: initial, tailwind-merge, max-w-md"
  modes: "design,ai-edit,edit,debug"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Pièges Tailwind v4 et tailwind-merge

## Objectif

Prévenir les conflits silencieux de thème et de fusion de classes qui produisent des styles incohérents.

## Procédure

1. Dans `@theme`, ajouter `--color-*: initial;` avant de redéclarer la palette pour neutraliser les couleurs par défaut.
2. Préfixer les espacements personnalisés (ex. `--spacing-ui-md`) pour éviter la collision entre `--spacing-md` et `--container-md` utilisée par `max-w-md`.
3. Vérifier les noms de tokens générés et les utilitaires réellement disponibles dans le build.
4. Configurer `tailwind-merge` (via `extendTailwindMerge`) pour les tailles de texte, rayons ou couleurs personnalisés qu'il ne reconnaît pas.
5. Tester quelques composants représentatifs après modification, notamment `max-w-*`, `text-*` et les variantes conditionnelles.
6. Documenter les conventions de nommage dans `DESIGN.md`.

## Règles

- Ne pas supprimer la palette par défaut sans redéclarer les couleurs nécessaires.
- Ne pas corriger un conflit avec des `!important` ou des classes arbitraires.
- Signaler tout utilitaire qui ne produit aucun style dans le build.

## Sortie attendue

```json
{
  "applied": ["--color-*: initial", "espacements préfixés", "extendTailwindMerge"],
  "collisionsFound": [],
  "componentsChecked": ["Button", "Card", "Input"],
  "notes": []
}
```
