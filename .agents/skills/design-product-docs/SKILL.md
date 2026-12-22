---
name: design-product-docs
description: Génère et maintient DESIGN.md et PRODUCT.md portables (format Google Stitch) précisant la voie brand ou product, les anti-références, la voix et les tokens actifs. À utiliser pour documenter le système visuel d'un dépôt.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Les fichiers sont du Markdown lisible par les humains et les agents.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design-system
  tags: "DESIGN.md, PRODUCT.md, documentation, google stitch, brand, product, anti references, voix, tokens"
  triggers: "documenter le design system, DESIGN.md, PRODUCT.md, direction brand ou product, anti-références, voix produit, documentation ui"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# DESIGN.md et PRODUCT.md

## Objectif

Créer un contrat visuel et produit que chaque session d'agent peut lire avant de modifier l'interface.

## Procédure

1. Rassembler les sources existantes : tokens, composants, captures, README, contraintes métier.
2. Rédiger `PRODUCT.md` : utilisateurs, problèmes, parcours clés, principes produit, voix et vocabulaire.
3. Rédiger `DESIGN.md` : voie `brand` ou `product`, palette et tokens actifs, typographie, grille, mouvement, composants, états.
4. Lister explicitement les anti-références et les anti-patterns à éviter.
5. Indiquer les commandes de validation et les propriétaires des décisions.
6. Mettre à jour les deux fichiers dès qu'un token ou un principe change ; éviter les doublons avec le code.

## Règles

- Ne pas écrire un document générique sans valeurs réelles du projet.
- Ne pas inclure de secrets, données clients ou captures non autorisées.
- Signaler les contradictions entre le code et la documentation.

## Sortie attendue

```json
{
  "files": ["PRODUCT.md", "DESIGN.md"],
  "track": "brand | product",
  "sections": ["utilisateurs", "principes", "tokens actifs", "anti-références", "validation"],
  "outOfSync": []
}
```
