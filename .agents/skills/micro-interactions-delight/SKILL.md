---
name: micro-interactions-delight
description: Ajoute de la finesse aux états hover, toasts, validations et confirmations uniquement après stabilisation de la mise en page statique. À utiliser pour polir une interface sans masquer les problèmes de structure ou d'accessibilité.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Peut citer ask-sonner ou équivalent si la bibliothèque est utilisée.
metadata:
  author: source-browser
  version: "1.0.0"
  category: animation
  tags: "micro-interaction, hover, toast, validation, confirmation, feedback, delight, finition, ux"
  triggers: "micro-interaction, hover, toast, confirmation, feedback visuel, rendre l'interface agréable, finition ui"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Micro-interactions et delight

## Objectif

Améliorer le ressenti sans ajouter de bruit visuel ni de complexité prématurée.

## Procédure

1. Vérifier d'abord que la mise en page statique, les états et l'accessibilité sont stabilisés.
2. Pour chaque action clé (hover, clic, validation, succès, erreur), définir un feedback discret : changement de contraste, légère élévation, coche animée, toast.
3. Utiliser des durées courtes (≤ 200 ms), des courbes sobres et des propriétés GPU (`transform`, `opacity`).
4. Pour les toasts, utiliser une bibliothèque existante (ex. sonner/ask-sonner) ou un composant accessible avec `aria-live="polite"` et fermeture clavier.
5. Éviter les confettis, secousses et rebonds dans les interfaces métier ; réserver les effets expressifs aux moments de succès explicites.
6. Vérifier que chaque feedback existe aussi sans mouvement (couleur, texte, icône) et avec reduced motion.

## Règles

- Ne pas animer chaque élément cliquable de la page.
- Ne pas retarder une validation par une animation.
- Ne pas utiliser le feedback comme seule indication d'erreur ou de succès.

## Sortie attendue

```json
{
  "interactions": [
    { "trigger": "hover carte", "feedback": "élévation 1px + fond", "durationMs": 140 },
    { "trigger": "succès", "feedback": "toast aria-live + coche", "durationMs": 180 }
  ],
  "prerequisitesMet": true,
  "issues": []
}
```
