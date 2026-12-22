---
name: accessible-overlays-command-palette
description: Gère les overlays et palettes de commandes (modales, cmdk, Base UI) avec clic backdrop, touche Escape, piège de focus, retour du focus et attribut inert sur l'arrière-plan. À utiliser pour tout dialogue, tiroir, popover ou command palette.
license: MIT
compatibility: Compatible avec React et les primitives headless (Radix, React Aria, Base UI, cmdk). Vérifier les dépendances existantes.
metadata:
  author: source-browser
  version: "1.0.0"
  category: components
  tags: "overlay, modale, command palette, cmdk, focus trap, escape, inert, backdrop, accessibilite"
  triggers: "modale accessible, command palette, cmdk, focus trap, escape, clic backdrop, inert, overlay, tiroir"
  modes: "design,ai-edit,edit,test"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Overlays et palettes de commandes

## Objectif

Fournir des couches modales complètes et accessibles, sans piéger l'utilisateur au clavier ou à la souris.

## Procédure

1. Choisir une primitive accessible (Radix Dialog, React Aria, Base UI, cmdk) et un rôle correct (`dialog` ou `alertdialog` avec `aria-modal="true"`).
2. Fermer sur clic backdrop (si non destructif) et sur `Escape` ; fournir un bouton de fermeture visible et nommé.
3. Activer le piège de focus dans l'overlay, rendre le fond `inert`/`aria-hidden` et restaurer le focus sur l'élément déclencheur à la fermeture.
4. Empiler correctement les couches (z-index via tokens) et bloquer le scroll de fond sans saut de layout (`scrollbar-gutter: stable`).
5. Pour une palette de commandes : recherche instantanée, navigation flèches/Entrée, groupes, état vide, raccourci d'ouverture documenté.
6. Tester clavier complet, lecteur d'écran, mobile et reduced motion.

## Règles

- Ne pas laisser le focus s'échapper vers l'arrière-plan.
- Ne pas fermer une confirmation destructive sur un clic backdrop par erreur.
- Ne pas oublier de rendre le focus à l'élément d'origine.

## Sortie attendue

```json
{
  "primitive": "radix-dialog | base-ui | cmdk",
  "role": "dialog | alertdialog",
  "closesOn": ["escape", "close-button", "backdrop si non destructif"],
  "focusRestored": true,
  "backgroundInert": true,
  "keyboardTested": true
}
```
