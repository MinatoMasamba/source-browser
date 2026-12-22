---
name: colorize-chromatic
description: Maîtrise chromatique : rester neutre par défaut, réserver la couleur au sens (alerte, cible, action), teinter les noirs et gris plutôt que d'utiliser du noir pur et proscrire le texte gris sur fond coloré. À utiliser pour définir ou corriger une palette.
license: MIT
compatibility: Compatible avec CSS, Tailwind et tout agent Agent Skills.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design
  tags: "couleur, palette, contraste, neutres, noir pur, accents, semantique, colorize, theme clair sombre"
  triggers: "palette de couleurs, trop de couleurs, contraste, noir pur, couleurs sémantiques, thème clair sombre, colorize"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# colorize — maîtrise chromatique

## Objectif

Utiliser la couleur comme signal, jamais comme décoration par défaut, tout en gardant un rendu accessible.

## Procédure

1. Définir une base neutre teintée (gris chauds, froids ou verts) au lieu de noir pur `#000` et blanc pur si possible.
2. Réserver les accents à 1 action primaire et à des couleurs sémantiques (succès, alerte, danger, information).
3. Vérifier les contrastes : ≥ 4.5:1 texte normal, ≥ 3:1 texte large et éléments non textuels ; ne pas poser de texte gris sur un fond coloré.
4. Définir les variantes clair/sombre en conservant la teinte (OKLCH recommandé, voir `token-architecture-oklch`).
5. Ne jamais transmettre un statut par la couleur seule : ajouter icône, libellé ou motif.
6. Compter les couleurs utilisées et supprimer les accents non porteurs de sens.

## Règles

- Ne pas créer un arc-en-ciel de KPIs sans convention sémantique.
- Ne pas utiliser de dégradé violet générique comme identité par défaut.
- Signaler toute combinaison texte/fond sous le seuil WCAG.

## Sortie attendue

```json
{
  "neutrals": ["#f7f5f0", "#e5e0d6", "#2a2925"],
  "semantic": { "primary": "#1f6f50", "danger": "#b42318", "warning": "#b54708" },
  "contrastIssues": [],
  "colorOnlySignals": []
}
```
