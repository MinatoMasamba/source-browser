---
name: natural-testing
description: Convertit un scénario utilisateur en langage naturel en test automatisé exécutable (Playwright ou équivalent), l'exécute, et rapporte les résultats avec preuves (captures, logs, étapes). À utiliser pour tester un parcours, vérifier une fonctionnalité ou reproduire un bug.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Nécessite Playwright ou le serveur MCP Source Browser pour exécuter les tests.
metadata:
  author: source-browser
  version: "1.0.0"
  category: tests
  tags: "test, e2e, playwright, scénario, parcours utilisateur, automatisation, naturel, bug"
  triggers: "teste le parcours, écris un test, vérifie que, reproduis le bug, natural testing, scénario utilisateur"
  modes: "test,debug,ai-edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Tests en langage naturel

## Objectif

Transformer une intention de test décrite en langage naturel en scénario exécutable fiable, l'exécuter et fournir un rapport clair avec preuves tangibles.

## Quand utiliser cette compétence

- L'utilisateur demande de tester un parcours ou de vérifier un comportement.
- Un bug doit être reproduit avant correction.
- Après une modification, il faut vérifier que le parcours principal fonctionne toujours.

## Entrées attendues

- Description en langage naturel du scénario (étapes, données, résultat attendu).
- URL de départ ou application à lancer.
- Framework de test existant (`playwright.config.*`, dossier `tests/`, `e2e/`).

## Procédure

1. Reformuler le scénario en étapes explicites : précondition, actions, assertions, nettoyage.
2. Identifier les sélecteurs robustes : rôle accessible (`getByRole`), label (`getByLabel`), texte stable, `data-testid` ; éviter les sélecteurs CSS fragiles.
3. Créer ou compléter un test dans le dossier de tests existant du projet, en respectant ses conventions et son style.
4. Utiliser des données de test dédiées ; ne jamais utiliser de données de production ni de secrets.
5. Exécuter le test seul, puis la suite concernée si elle est rapide.
6. En cas d'échec : collecter message d'erreur, capture d'écran, trace, et diff avec le comportement attendu.
7. Distinguer un bug applicatif d'un test instable ou mal écrit ; corriger le test si nécessaire sans masquer un vrai défaut.
8. Nettoyer les artefacts temporaires et rapporter les résultats.

## Règles

- Ne pas modifier le code applicatif pour faire passer un test sans accord explicite.
- Ne pas supprimer ni affaiblir des assertions existantes.
- Ne pas utiliser de temporisations fixes longues ; privilégier les attentes d'état.
- Ne jamais exécuter de test destructif sur un environnement partagé sans confirmation.
- Indiquer clairement ce qui a été exécuté et ce qui ne l'a pas été.

## Sortie attendue

```json
{
  "scenario": "un marchand crée un paiement puis le client confirme",
  "testFile": "backend/e2e/test_payment.py",
  "command": "pytest backend/e2e/test_payment.py",
  "status": "passed | failed | blocked",
  "steps": [
    { "step": "connexion marchand", "status": "passed" },
    { "step": "confirmation client", "status": "passed" }
  ],
  "artifacts": ["artifacts/failure.png"],
  "failureAnalysis": null
}
```

## Compatibilité multi-agents

S'il n'y a pas de framework de test, proposer Playwright et demander accord avant installation. En l'absence d'exécution possible, fournir le test prêt à exécuter et le marquer `blocked` avec la raison.
