---
name: agentic-design-governance
description: Documente chaque composant avec des métadonnées lisibles par machine (props, variantes, états, usages, anti-patterns) pour éviter que les agents réinventent l'UI. Inspiré d'agentic-design-systems et ai-component-metadata.
license: MIT
compatibility: Compatible avec React, Vue, Flutter et documentation Markdown/JSON. À intégrer au dépôt du design system.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design-system
  tags: "gouvernance, metadata, composants, props, variantes, etats, anti-patterns, agents, design system"
  triggers: "documenter un composant, métadonnées composant, éviter de recréer un composant, gouvernance design, catalogue composants, ai-component-metadata"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Gouvernance agentique des composants

## Objectif

Fournir aux agents une fiche fiable par composant pour réutiliser l'existant au lieu de le réinventer.

## Procédure

1. Inventorier les composants réels et leurs exports.
2. Pour chacun, documenter : nom, chemin, rôle, props (type, défaut, requis), variantes, tailles, états (hover, focus, disabled, loading, error, selected), événements, accessibilité.
3. Ajouter les cas d'usage recommandés et les anti-patterns (ex. ne pas utiliser Button pour un lien de navigation).
4. Indiquer les dépendances de tokens et les composants associés.
5. Générer un catalogue consultable (Markdown ou JSON) et le maintenir à jour avec les changements de code.
6. Avant de créer un composant, vérifier le catalogue et réutiliser ou étendre l'existant.

## Règles

- Ne pas documenter des props inexistantes : générer depuis les types ou vérifier le code.
- Ne pas dupliquer un composant sous un autre nom sans ADR.
- Signaler les composants sans variante d'état ou sans props accessibles.

## Sortie attendue

```json
{
  "component": "Button",
  "path": "src/components/ui/Button.tsx",
  "props": [{ "name": "variant", "type": "\"primary\" | \"ghost\" | \"danger\"", "default": "primary" }],
  "states": ["hover", "focus", "active", "disabled", "loading"],
  "antiPatterns": ["ne pas utiliser pour la navigation"],
  "reuseChecked": true
}
```
