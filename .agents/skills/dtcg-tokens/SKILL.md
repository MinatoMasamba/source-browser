---
name: dtcg-tokens
description: Structure les tokens de design en JSON W3C DTCG 2025.10 avec $value, $type, $description et alias {palette.x.y}. À utiliser pour créer ou migrer un fichier de tokens portable entre outils et agents.
license: MIT
compatibility: Compatible avec le format DTCG Final Community Group Report (28 octobre 2025). Les consommateurs CSS/Tailwind peuvent nécessiter une étape de build.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design-system
  tags: "dtcg, tokens, json, $value, $type, alias, design tokens, standard, w3c"
  triggers: "tokens DTCG, fichier .tokens.json, design tokens, $value, $type, alias de tokens, migrer des tokens"
  modes: "design,ai-edit,edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Tokens W3C DTCG 2025.10

## Objectif

Produire une source de vérité de tokens lisible par les humains, les outils de build et les agents.

## Procédure

1. Organiser le fichier en groupes clairs (palette, espacement, typographie, rayon, elevation, mouvement).
2. Donner à chaque token un `$value`, un `$type` et un `$description` utile.
3. Définir les alias avec la syntaxe `{groupe.sous-groupe.token}` au lieu de dupliquer les valeurs.
4. Utiliser les types DTCG standard (`color`, `dimension`, `fontFamily`, `fontWeight`, `duration`, `cubicBezier`, etc.).
5. Valider que chaque alias pointe vers un token existant du bon type et qu'il n'y a pas de cycle.
6. Générer les variables CSS/Tailwind à partir des tokens via le pipeline du projet, sans éditer les sorties à la main.

## Règles

- Ne pas utiliser de clés héritées non DTCG (`value`, `type`) dans un nouveau fichier.
- Ne pas mettre de valeurs sémantiques directement dans les primitives.
- Signaler les alias cassés ou les cycles avant de générer le CSS.

## Sortie attendue

```json
{
  "file": "src/styles/tokens.tokens.json",
  "groups": ["palette", "semantic", "component"],
  "tokenCount": 48,
  "brokenAliases": [],
  "buildCommand": "npm run tokens:build"
}
```
