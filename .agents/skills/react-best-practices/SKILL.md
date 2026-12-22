---
name: react-best-practices
description: Applique plus de 40 règles React classées par impact (8 catégories) : éliminer les waterfalls async, réduire le bundle client, paralléliser les requêtes et utiliser l'initialisation paresseuse de useState. Inspiré de vercel-labs/agent-skills react-best-practices.
license: MIT
compatibility: Compatible avec React 18/19 et les frameworks associés. Certaines règles dépendent du framework (Next.js, Remix, Vite).
metadata:
  author: source-browser
  version: "1.0.0"
  category: react
  tags: "react, performance, waterfall, bundle, usestate, memo, suspense, rendu, bonnes pratiques, vercel"
  triggers: "performance react, waterfall async, bundle js, useState paresseux, re-render, optimisation react, bonnes pratiques react"
  modes: "ai-edit,debug,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# react-best-practices — performance et architecture React

## Objectif

Réduire les rendus inutiles, les cascades de requêtes et le poids JavaScript sans sacrifier la lisibilité.

## Procédure

1. **Données** : repérer les `await` séquentiels indépendants et les paralléliser (`Promise.all`), déplacer les fetch côté serveur ou les déclencher au plus tôt.
2. **Bundle** : importer dynamiquement les composants lourds, éviter d'importer des bibliothèques entières, vérifier le coût client des dépendances.
3. **État** : initialisation paresseuse `useState(() => compute())`, dériver plutôt que dupliquer, colocaliser l'état au plus près de l'usage.
4. **Rendu** : mémoïser les valeurs coûteuses (`useMemo`), stabiliser les callbacks et dépendances, éviter les objets/tableaux littéraux passés aux composants mémoïsés.
5. **Frontières** : utiliser `Suspense`, `lazy`, transitions et erreurs boundaries à bon escient.
6. Mesurer avant/après (React Profiler, bundle analyzer, Lighthouse) et ne conserver que les optimisations utiles.

## Règles

- Ne pas ajouter `memo`/`useMemo` partout sans mesure.
- Ne pas masquer une cascade de requêtes par un simple spinner.
- Signaler les effets qui dépendent d'objets recréés à chaque rendu.

## Sortie attendue

```json
{
  "category": "async | bundle | state | render | boundaries",
  "findings": [{ "file": "src/Dashboard.tsx", "issue": "deux fetch séquentiels", "fix": "Promise.all" }],
  "measuredBeforeAfter": { "bundleKb": -84, "renders": -6 },
  "rulesApplied": ["parallel-requests", "lazy-state-init"]
}
```
