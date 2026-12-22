---
name: aria-dynamic-semantics
description: Applique les rôles et attributs ARIA dynamiques : role dialog/alertdialog avec aria-modal, aria-live pour les toasts, ordre Tab fidèle à l'ordre visuel et roving tabindex pour les barres d'outils. À utiliser pour les composants interactifs dynamiques.
license: MIT
compatibility: Compatible avec HTML/React et les primitives headless. Vérifier avec un lecteur d'écran réel quand c'est possible.
metadata:
  author: source-browser
  version: "1.0.0"
  category: accessibility
  tags: "aria, role dialog, alertdialog, aria-modal, aria-live, tabindex, roving tabindex, lecteur d'écran, accessibilite"
  triggers: "aria dynamique, role dialog, aria-live, toast accessible, ordre tab, roving tabindex, barre d'outils clavier, lecteur d'écran"
  modes: "design,inspect,test,ai-edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Sémantique ARIA dynamique

## Objectif

Annoncer correctement les changements d'état et permettre une navigation clavier prévisible.

## Procédure

1. Utiliser les éléments HTML natifs en priorité ; n'ajouter ARIA que lorsqu'un élément natif ne suffit pas.
2. Modales : `role="dialog"` ou `alertdialog`, `aria-modal="true"`, label accessible via `aria-labelledby`/`aria-label`.
3. Toasts et notifications : conteneur `aria-live="polite"` (ou `assertive` pour les erreurs critiques), sans voler le focus.
4. Ordre de tabulation : suivre l'ordre visuel ; ne pas utiliser de `tabindex` positif ; garder `tabindex="-1"` pour les cibles programmatiques.
5. Barres d'outils, onglets et listes : roving tabindex (un seul élément tabbable, flèches pour naviguer).
6. Vérifier que les états dynamiques (`aria-expanded`, `aria-selected`, `aria-busy`, `aria-invalid`) sont synchronisés avec le DOM.

## Règles

- Ne pas mettre `aria-hidden="true"` sur un élément focusable.
- Ne pas annoncer chaque frappe ou chaque mise à jour trop fréquente via aria-live.
- Signaler les composants custom sans rôles/états cohérents.

## Sortie attendue

```json
{
  "patterns": [
    { "component": "Toast", "role": "status", "live": "polite" },
    { "component": "Toolbar", "rovingTabindex": true },
    { "component": "Dialog", "role": "dialog", "ariaModal": true }
  ],
  "issues": [],
  "screenReaderTested": false
}
```
