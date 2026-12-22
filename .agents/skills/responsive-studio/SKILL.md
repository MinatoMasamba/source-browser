---
name: responsive-studio
description: Vérifie et corrige le rendu d'une interface sur différentes tailles d'écran (mobile, tablette, ordinateur) : débordements, points de rupture, lisibilité tactile et débordements horizontaux. À utiliser pour tester le responsive ou simuler un appareil.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Utilise CDP/Playwright ou des captures à plusieurs viewports.
metadata:
  author: source-browser
  version: "1.0.0"
  category: responsive
  tags: "responsive, mobile, tablette, desktop, viewport, breakpoint, media query, overflow, adaptation"
  triggers: "responsif, responsive, mobile, tablette, sur téléphone, change la taille, débordement horizontal, breakpoint, responsive studio"
  modes: "design,inspect,test,compare"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Studio responsive

## Objectif

Contrôler le comportement d'une interface à plusieurs dimensions et proposer des corrections CSS minimales qui respectent les points de rupture existants.

## Quand utiliser cette compétence

- L'utilisateur demande de vérifier ou d'améliorer l'affichage mobile/tablette/desktop.
- Une modification UI risque d'affecter les petits écrans.
- Il faut reproduire un bug à une résolution précise.

## Entrées attendues

- URL ou éléments sélectionnés.
- Liste de viewports à tester (par défaut : 360×800, 768×1024, 1440×900).
- Breakpoints et design tokens existants si disponibles.

## Procédure

1. Identifier les breakpoints déjà définis dans le CSS du projet ; ne pas en inventer de nouveaux sans nécessité.
2. Pour chaque viewport :
   - définir la taille et vérifier que la page se charge sans erreur ;
   - détecter les débordements horizontaux (`scrollWidth > clientWidth`), éléments tronqués, chevauchements ;
   - vérifier la lisibilité (taille de police, zones tactiles ≥ 44px, contraste) ;
   - vérifier la navigation, les menus et les modales.
3. Capturer chaque viewport pour comparaison et documentation.
4. Relier chaque constat à l'élément et au média query ou style responsable.
5. Proposer la correction la plus petite possible (media query ciblée, `max-width`, `flex-wrap`, `clamp()`), sans casser les autres tailles.
6. Après correction, refaire la passe sur tous les viewports testés et rapporter avant/après.

## Règles

- Ne pas modifier la structure métier pour résoudre un problème purement visuel.
- Ne pas masquer du contenu important pour éviter un débordement (`overflow: hidden`, `display: none`) sans justification.
- Respecter les zones tactiles et l'accessibilité (voir `accessibility-audit`).
- Ne pas se limiter à un seul viewport si le problème est signalé comme responsive.
- Signaler clairement les tailles non testées.

## Sortie attendue

```json
{
  "viewports": [
    { "width": 360, "height": 800, "overflowX": false, "issues": [] },
    { "width": 1440, "height": 900, "overflowX": true, "issues": ["carte dépasse de 24px"] }
  ],
  "breakpoints": ["640px", "768px", "1024px"],
  "fixes": [
    { "file": "src/styles/card.css", "proposal": "max-width: 100%; min-width: 0;" }
  ],
  "artifacts": ["artifacts/mobile.png", "artifacts/desktop.png"]
}
```

## Compatibilité multi-agents

Utiliser Playwright/CDP pour redimensionner le viewport, ou le Responsive Studio de Source Browser. Sans outil de rendu, analyser les médias queries et le CSS fourni et marquer les vérifications visuelles comme non réalisées.
