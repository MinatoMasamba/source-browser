---
name: distill-layout-anti-cards
description: Lutte contre la « card soup » : retire bordures et fonds superflus quand l'espace blanc suffit, et interdit l'imbrication de cartes sans justification sémantique. À utiliser pour nettoyer la structure visuelle d'un dashboard ou d'une page.
license: MIT
compatibility: Compatible avec tout agent Agent Skills.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design
  tags: "layout, distill, card soup, cartes imbriquees, espace blanc, bordures, hierarchie, nettoyage"
  triggers: "trop de cartes, card soup, cartes imbriquées, nettoyer le layout, espace blanc, bordures inutiles, simplifier l'interface"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# distill & layout — anti-card-soup

## Objectif

Retrouver une hiérarchie lisible en utilisant l'espace, l'alignement et la typographie plutôt que l'empilement de conteneurs décoratifs.

## Procédure

1. Cartographier la hiérarchie sémantique réelle (sections, groupes, items, actions).
2. Identifier chaque bordure, fond, ombre et carte : conserver uniquement ce qui exprime un groupe ou une interaction.
3. Remplacer les cartes redondantes par l'espace blanc, des filets fins ou des titres de section.
4. Supprimer toute carte dans une carte sans raison sémantique (sous-groupe interactif, alerte, etc.).
5. Réduire les rayons, ombres et paddings uniformes qui écrasent la hiérarchie.
6. Vérifier que la nouvelle structure reste claire en niveaux de gris et au clavier.

## Règles

- Ne pas supprimer un conteneur nécessaire à l'accessibilité (dialogue, champ, région).
- Ne pas séparer uniquement par la couleur : l'espace et l'alignement doivent suffire.
- Ne pas tout aplatir au point de perdre les actions ou les états.

## Sortie attendue

```json
{
  "removedWrappers": 6,
  "keptContainers": [{ "name": "alert-banner", "reason": "sémantique" }],
  "separationStrategy": ["espace 24px", "filet 1px", "titres de section"],
  "visualHierarchyPreserved": true
}
```
