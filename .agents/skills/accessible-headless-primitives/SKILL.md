---
name: accessible-headless-primitives
description: S'appuie sur des primitives headless accessibles (Radix UI, React Aria, Base UI, shadcn/ui) pour les comportements complexes — modales, menus, tooltips, combobox — via le pattern asChild plutôt que de coder l'ARIA à la main. À utiliser avant d'implémenter un composant interactif complexe.
license: MIT
compatibility: Compatible avec React et les bibliothèques headless citées. Vérifier celle déjà présente dans le projet avant d'en ajouter une.
metadata:
  author: source-browser
  version: "1.0.0"
  category: components
  tags: "headless, radix, react aria, base ui, shadcn, asChild, accessible, combobox, menu, tooltip"
  triggers: "composant accessible, radix, react aria, base ui, shadcn, asChild, combobox, menu déroulant, tooltip accessible"
  modes: "design,ai-edit,edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Primitives headless accessibles

## Objectif

Obtenir un comportement clavier, ARIA et focus fiable sans réimplémenter la logique complexe à la main.

## Procédure

1. Identifier le composant nécessaire (dialog, popover, menu, combobox, tabs, tooltip, etc.) et vérifier la bibliothèque déjà utilisée dans le projet.
2. Choisir la primitive headless adaptée (Radix UI, React Aria, Base UI) ou le wrapper shadcn/ui existant.
3. Utiliser le pattern `asChild` (ou équivalent) pour composer avec les éléments et styles du projet sans casser les props ARIA.
4. Styliser via tokens et variantes, sans supprimer les attributs d'accessibilité ni les gestionnaires de focus.
5. Vérifier clavier (Tab, flèches, Échap, Entrée), lecteur d'écran (rôles, labels) et états disabled/loading.
6. Tester le focus visible et le retour du focus après fermeture.

## Règles

- Ne pas coder un piège de focus ou un ARIA complexe à la main si une primitive existe.
- Ne pas envelopper une primitive dans un `div` qui casse `asChild`.
- Signaler les divergences entre composants maison et primitives.

## Sortie attendue

```json
{
  "primitive": "radix-ui/dialog",
  "pattern": "asChild",
  "a11yPropsPreserved": ["role", "aria-modal", "focus-trap"],
  "keyboardChecked": ["Tab", "Escape", "Enter"],
  "customLogicRemoved": true
}
```
