---
name: web-design-guidelines-audit
description: Audite systématiquement le code UI généré face aux Web Interface Guidelines (accessibilité, UX, ergonomie des formulaires et navigation). Inspiré de vercel-labs/agent-skills web-design-guidelines.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. L'audit porte sur le code et le rendu réel.
metadata:
  author: source-browser
  version: "1.0.0"
  category: accessibility
  tags: "web interface guidelines, audit, accessibilite, ux, formulaires, navigation, vercel, revue ui"
  triggers: "audit web design, web interface guidelines, revue ui, ergonomie formulaire, navigation clavier, qualité interface"
  modes: "inspect,test,design"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# web-design-guidelines — audit UI

## Objectif

Passer le code UI au crible des bonnes pratiques d'accessibilité, d'ergonomie et de navigation avant livraison.

## Procédure

1. Inventorier les écrans et composants touchés par le diff ; ouvrir aussi les parcours adjacents.
2. **Accessibilité** : structure de titres, labels, alternatives d'images, focus visible, contrastes, cibles tactiles, reduced motion.
3. **Formulaires** : labels persistants, types d'input, autocomplete, validation au bon moment, messages d'erreur liés au champ, conservation de la saisie.
4. **Navigation** : liens réels vs boutons, ordre de tabulation, retour arrière, focus après navigation, raccourcis non conflictuels.
5. **UX générale** : états chargement/vide/erreur, feedback des actions, confirmation destructive, cohérence des libellés, responsive.
6. Classer les écarts par sévérité et corriger les blocages avant de livrer.

## Règles

- Ne pas se limiter à un scan automatique : vérifier le comportement réel.
- Ne pas signaler un faux positif sans relire le code ou tester.
- Ne pas réécrire toute l'UI pour un audit ciblé.

## Sortie attendue

```json
{
  "scope": ["CheckoutForm", "Header"],
  "findings": [{ "severity": "high", "rule": "label persistant", "file": "src/Checkout.tsx", "line": 42 }],
  "passed": ["focus visible", "ordre des titres", "erreurs liées aux champs"],
  "recommendedFixes": ["remplacer placeholder par label visible"]
}
```
