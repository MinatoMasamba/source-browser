---
name: deterministic-audit-ci
description: Exécute un audit déterministe sans LLM en intégration continue (ex. npx impeccable detect src/) pour bloquer contrastes faibles, hiérarchies plates, side tabs et empilements d'icônes génériques avant fusion. À utiliser pour mettre en place ou lancer un gate qualité UI.
license: MIT
compatibility: Compatible avec tout agent Agent Skills et les pipelines CI. La CLI impeccable est optionnelle ; sans elle, utiliser les vérifications déterministes du projet.
metadata:
  author: source-browser
  version: "1.0.0"
  category: qa
  tags: "audit, ci, gate, detect, impeccable, lint ui, non-regression, contraste, hierarchie, automatisation"
  triggers: "audit ci, gate qualité ui, impeccable detect, bloquer avant merge, lint design, vérification automatique ui"
  modes: "test,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Audit déterministe et gate CI

## Objectif

Bloquer automatiquement les régressions visuelles et d'accessibilité mesurables avant la fusion.

## Procédure

1. Identifier le détecteur disponible : `npx impeccable detect src/` si installé, sinon combiner les linters du projet (ESLint a11y, Stylelint, contrast checker, tests visuels).
2. Définir les règles bloquantes : contrastes faibles, hiérarchie plate, side tabs, empilements d'icônes génériques, valeurs arbitraires, cibles trop petites.
3. Ajouter la commande au pipeline CI et échouer avec un code non nul en cas de violation critique.
4. Comparer avec la baseline du projet pour éviter les faux positifs ; documenter les exceptions justifiées uniquement.
5. Fournir un rapport lisible : fichier, ligne, règle, gravité, correction suggérée.
6. Vérifier localement la même commande qu'en CI avant de demander la fusion.

## Règles

- Ne pas dépendre d'un jugement LLM dans le gate bloquant.
- Ne pas ignorer globalement une règle sans justification et date de révision.
- Signaler si l'outil n'est pas installé au lieu de simuler un résultat.

## Sortie attendue

```json
{
  "command": "npx impeccable detect src/",
  "exitCode": 0,
  "blockingRules": ["contrast", "flat-hierarchy", "side-tabs", "icon-stack"],
  "violations": [],
  "baselineExceptions": 2,
  "ciIntegrated": true
}
```
