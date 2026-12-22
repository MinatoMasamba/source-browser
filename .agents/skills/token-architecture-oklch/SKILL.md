---
name: token-architecture-oklch
description: Sépare les tokens en trois couches Primitives → Sémantiques → Composants et définit les couleurs en OKLCH pour conserver la teinte entre thèmes clair et sombre. À utiliser pour architecturer ou corriger un système de tokens.
license: MIT
compatibility: Compatible avec CSS moderne (oklch()) et les pipelines de tokens. Prévoir un fallback si des navigateurs anciens sont ciblés.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design-system
  tags: "tokens, oklch, primitives, semantique, composants, theme clair sombre, architecture, couleur"
  triggers: "architecture tokens, OKLCH, primitives sémantiques composants, thème clair sombre, teinte, variables css"
  modes: "design,ai-edit,edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Architecture 3 couches et OKLCH

## Objectif

Éviter la dérive entre thèmes et usages en séparant les valeurs brutes des décisions sémantiques et des composants.

## Procédure

1. **Primitives** : valeurs brutes nommées par teinte/échelle (`color.green.600`) en OKLCH.
2. **Sémantiques** : rôles (`background`, `foreground`, `muted-foreground`, `border`, `primary`, `danger`) qui aliasent les primitives et changent entre clair/sombre.
3. **Composants** : tokens locaux (`button.primary.background`) qui aliasent uniquement des sémantiques.
4. Définir les couleurs en `oklch(L C H)` pour préserver la teinte perçue lors du passage clair/sombre.
5. Vérifier les contrastes des paires sémantiques dans chaque thème.
6. Interdire aux composants d'utiliser directement une primitive ou une valeur hexadécimale.

## Règles

- Ne pas créer un token de composant qui pointe vers une primitive.
- Ne pas dupliquer une même couleur dans plusieurs couches sans alias.
- Signaler toute valeur hexadécimale résiduelle dans les composants.

## Sortie attendue

```json
{
  "layers": { "primitive": 24, "semantic": 18, "component": 9 },
  "themes": ["light", "dark"],
  "format": "oklch",
  "contrastIssues": [],
  "hexLeaks": []
}
```
