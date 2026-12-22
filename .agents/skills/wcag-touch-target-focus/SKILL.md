---
name: wcag-touch-target-focus
description: Applique WCAG 2.2 pour les cibles tactiles, le focus et le glisser-déposer : cible minimale de 24 × 24 px CSS (44 px recommandés sur mobile), focus jamais masqué (2.4.11) et alternative au drag (2.5.7, 2.5.8). À utiliser pour auditer les interactions.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Les dimensions doivent être mesurées dans le rendu réel.
metadata:
  author: source-browser
  version: "1.0.0"
  category: accessibility
  tags: "wcag 2.2, cible tactile, focus, 2.4.11, 2.5.7, 2.5.8, drag and drop, clavier, mobile, 24px, 44px"
  triggers: "cible tactile trop petite, focus masqué, 24px, 44px, glisser-déposer inaccessible, focus visible, wcag 2.5.8"
  modes: "design,inspect,test,ai-edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Cibles tactiles, focus et drag WCAG 2.2

## Objectif

Rendre toutes les actions atteignables au doigt, au clavier et à la souris, sans piège ni geste obligatoire.

## Procédure

1. Mesurer les cibles interactives : minimum 24 × 24 px CSS (2.5.8), viser 44 × 44 px sur mobile ; vérifier aussi l'espacement entre cibles.
2. Vérifier le focus clavier : indicateur visible à fort contraste, jamais masqué par un header collant ou un overflow (2.4.11), ordre logique.
3. Pour tout glisser-déposer (2.5.7), fournir une alternative par boutons, clavier ou sélection.
4. Vérifier que les actions hover-only (menus, tooltips) sont accessibles au tap et au focus clavier.
5. Tester Tab, Maj+Tab, flèches, Échap et zoom 200 % sur les parcours principaux.
6. Corriger dans les composants/tokens et ajouter un test de non-régression visuelle ou clavier.

## Règles

- Ne pas supprimer l'outline de focus sans remplacement visible.
- Ne pas créer de cibles espacées uniquement par un padding invisible non cliquable.
- Signaler les gestes multi-points ou drag sans alternative.

## Sortie attendue

```json
{
  "targetsBelow24": [],
  "targetsBelow44": [{ "element": "icône fermer", "size": "32x32" }],
  "focusVisible": true,
  "focusOccluded": [],
  "dragAlternatives": ["monter/descendre via boutons"],
  "keyboardPathTested": true
}
```
