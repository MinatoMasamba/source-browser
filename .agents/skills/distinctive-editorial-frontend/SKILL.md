---
name: distinctive-editorial-frontend
description: Compose des mises en page éditoriales à forte personnalité (grilles CSS, typographie expressive, arrière-plans superposés, prototypes animés) pour se démarquer des layouts génériques. Inspiré de distinctive-frontend et huashu-design.
license: MIT
compatibility: Compatible avec HTML/CSS moderne, React et Tailwind. À utiliser sur des pages à forte identité plus que sur des dashboards denses.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design
  tags: "editorial, grille css, typographie expressive, mise en page, personnalite, prototype anime, distinctive, huashu"
  triggers: "mise en page éditoriale, design distinctif, grille originale, typographie expressive, page marquante, huashu"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# distinctive-frontend & huashu-design

## Objectif

Créer une composition éditoriale reconnaissable en s'appuyant sur la grille, la typographie et les couches, sans tomber dans la démonstration gratuite.

## Procédure

1. Définir le geste éditorial : manifeste, magazine, galerie, dossier, portfolio.
2. Construire une grille CSS explicite (colonnes, gouttières, ratios) et oser 1 ou 2 ruptures de grille justifiées.
3. Traiter la typographie comme structure : échelle marquée, contrastes de familles, alignements et rythme vertical.
4. Superposer 2 à 3 couches max (texte, image, aplat, filet) avec un ordre de lecture clair.
5. Si un prototype animé est utile, limiter le mouvement à des révélations discrètes et prévoir reduced motion.
6. Vérifier responsive, contraste, ordre de lecture DOM et performance des polices/images.

## Règles

- Ne pas casser la grille sans raison narrative.
- Ne pas superposer du texte sur une image sans voile de contraste suffisant.
- Ne pas utiliser ce skill comme défaut sur un dashboard opérationnel.

## Sortie attendue

```json
{
  "editorialGesture": "dossier de presse",
  "grid": "12 colonnes, gouttière 24px, 2 ruptures",
  "layers": ["texte", "photo", "filet"],
  "motion": "révélation au scroll désactivable",
  "checks": { "readingOrder": true, "contrast": true, "responsive": true }
}
```
