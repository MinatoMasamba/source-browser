---
name: stress-test-state-machine
description: Rend le composant cible sur une page temporaire pour le soumettre à des scénarios extrêmes (break) et visualise chaque état avec des données simulées (state-machine). Inspiré de jakubkrehel/skills break et state-machine.
license: MIT
compatibility: Compatible avec React/Vue/HTML et les outils de développement. Les pages temporaires doivent être supprimées ou isolées après usage.
metadata:
  author: source-browser
  version: "1.0.0"
  category: qa
  tags: "stress test, break, state machine, page temporaire, donnees simulees, cas limites, qa, robustesse"
  triggers: "stress test, casser le composant, cas limites, state machine, page temporaire, données simulées, robustesse ui"
  modes: "test,debug"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Stress-testing — break & state-machine

## Objectif

Découvrir les faiblesses d'un composant avant l'utilisateur en le confrontant à des états extrêmes contrôlés.

## Procédure

1. Isoler le composant cible dans une page temporaire (hors production) avec des contrôles pour changer d'état.
2. Définir les scénarios **break** : chaînes très longues, titres sur 3 lignes, tableau vide, 10 000 lignes, caractères spéciaux, langues longues, valeurs nulles/négatives, réseau lent ou hors-ligne, permissions refusées, double-clic.
3. Définir les états de la **state machine** : loading, success, empty, partial, error, stale, disabled, busy, reduced motion.
4. Ajouter un sélecteur d'état et des données simulées réalistes ; vérifier le rendu à chaque état.
5. Consigner les débordements, chevauchements, pertes de focus, blocages d'action et messages incompréhensibles.
6. Corriger les composants, puis nettoyer ou isoler la page de test.

## Règles

- Ne pas expédier la page de test avec des données factices en production.
- Ne pas tester uniquement l'état nominal.
- Signaler les états impossibles à simuler sans backend réel.

## Sortie attendue

```json
{
  "component": "InvoiceTable",
  "scenarios": ["texte long", "tableau vide", "hors-ligne", "double-clic"],
  "failures": [{ "scenario": "texte long", "issue": "débordement horizontal" }],
  "statesVerified": 11,
  "tempPageRemoved": true
}
```
