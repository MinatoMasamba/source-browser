---
name: taste-frontend
description: Réserve la direction artistique forte (design-taste-frontend) aux landing pages, portfolios et sites vitrines, et la déconseille par défaut pour les dashboards data-denses. À utiliser pour un nouveau site marketing à forte identité visuelle.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Adapté aux projets marketing ou vitrines ; à éviter pour les outils internes denses.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design
  tags: "taste, landing page, portfolio, vitrine, marketing, identite visuelle, direction artistique, creatif"
  triggers: "landing page, portfolio, site vitrine, identité visuelle forte, design marquant, creative direction, taste skill"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# taste-frontend — identité forte pour pages vitrines

## Objectif

Créer une page marketing ou un portfolio mémorable avec une vraie prise de risque esthétique, sans sacrifier lisibilité et performance.

## Procédure

1. Confirmer que le contexte est une landing page, un portfolio ou un site vitrine ; sinon basculer vers `frontend-design` ou `impeccable-commands`.
2. Définir un concept visuel en une phrase et une émotion dominante.
3. Choisir une composition non générique : grille asymétrique, typographie éditoriale, contraste de rythme, élément graphique signature.
4. Limiter les expérimentations à 2–3 éléments forts et garder le reste sobre.
5. Vérifier contraste, focus clavier, responsive, performance (poids des polices/images) et reduced motion.
6. Tester le rendu réel sur mobile et desktop.

## Règles

- Ne pas appliquer ce niveau d'expressivité à un dashboard data-dense.
- Ne pas sacrifier la lisibilité du message principal pour l'effet.
- Ne pas charger 5 familles de polices ou des animations lourdes sans budget.

## Sortie attendue

```json
{
  "concept": "archive éditoriale cinétique",
  "signatureElements": ["titre XXL", "grille asymétrique", "curseur révélateur"],
  "sobrietyZones": ["navigation", "formulaire"],
  "checks": { "contrast": true, "keyboard": true, "mobile": true, "reducedMotion": true }
}
```
