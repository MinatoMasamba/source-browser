---
name: design-audit
description: Analyse la qualité visuelle et la cohérence d'une interface (hiérarchie, espacement, typographie, couleurs, contraste, alignement, états interactifs) et propose des améliorations ciblées sans changer les fonctionnalités métier. À utiliser pour une demande d'audit design, de refonte visuelle ou d'amélioration graphique.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Utilise le contexte visuel fourni ou une capture d'écran.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design
  tags: "design, ui, ux, audit, visuel, cohérence, typographie, couleur, espacement, hiérarchie"
  triggers: "améliore le design, audit visuel, cohérence graphique, ui ux, refonte visuelle, design audit, est-ce beau"
  modes: "design,compare,ai-edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Audit design d'interface

## Objectif

Évaluer objectivement une interface ou un élément sélectionné et produire des recommandations actionnables, priorisées et limitées au périmètre demandé.

## Quand utiliser cette compétence

- L'utilisateur demande un audit design, une critique visuelle ou une amélioration graphique.
- Avant/après une refonte visuelle pour vérifier la cohérence.
- Pour harmoniser un écran avec le reste de l'application.

## Entrées attendues

- Capture ou éléments sélectionnés (`ElementContext`), éventuellement plusieurs.
- URL/résolution et mode d'affichage (mobile, tablette, desktop).
- Charte existante si disponible (tokens, couleurs, typographie).

## Procédure

1. Décrire l'écran ou l'élément : objectif probable, action principale, hiérarchie visuelle.
2. Évaluer selon les axes suivants, en notant chaque constat :
   - **Hiérarchie** : l'action principale ressort-elle ? titres lisibles ?
   - **Espacement** : rythme cohérent, marges internes/externes, densité.
   - **Typographie** : tailles, graisses, longueur de ligne, échelle cohérente.
   - **Couleurs** : palette restreinte, contraste, cohérence des états.
   - **Alignement et grille** : alignements, largeur des colonnes, symétrie.
   - **États** : survol, focus, désactivé, erreur, chargement.
   - **Accessibilité visuelle** : relayer les problèmes bloquants vers `accessibility-audit`.
   - **Responsive** : vérifier les tailles critiques via `responsive-studio`.
3. Classer les problèmes par gravité : `bloquant`, `majeur`, `mineur`, `suggestion`.
4. Pour chaque problème, indiquer la correction concrète (propriété CSS, structure, token).
5. Proposer un plan de modification minimal et réversible. Ne jamais toucher à la logique métier.
6. Après modification, demander/visualiser un diff et une capture avant/après.

## Règles

- Ne pas inventer de mesure : s'appuyer sur les styles calculés, dimensions ou captures fournis.
- Limiter les recommandations au périmètre sélectionné.
- Préférer des valeurs proches des tokens existants plutôt que de nouvelles valeurs arbitraires.
- Toujours proposer des alternatives accessibles (ne pas corriger par un contraste insuffisant).
- Ne pas modifier les textos métier sans demande explicite.

## Sortie attendue

```json
{
  "scope": "checkout-card",
  "overall": "correct avec marges hétérogènes",
  "issues": [
    {
      "severity": "major",
      "area": "espacement",
      "observation": "padding de 12px sur la carte, 20px sur le bouton",
      "recommendation": "utiliser --space-4 (16px) partout",
      "fileHint": "src/styles/card.css"
    }
  ],
  "quickWins": ["..."],
  "checks": ["responsive", "contraste"]
}
```

## Compatibilité multi-agents

Utiliser les outils disponibles : capture via MCP/CDP, lecture de CSS/templates, recherche de tokens. Si l'agent ne peut pas rendre la page, travailler sur les captures et le HTML fournis et signaler les limites.
