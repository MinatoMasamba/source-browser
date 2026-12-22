---
name: session-replay
description: Enregistre puis rejoue une session d'interactions utilisateur dans une interface (clics, saisies, navigation, redimensionnement) pour reproduire un bug ou revérifier un parcours. Produit un script reproductible et un rapport. À utiliser pour diagnostiquer un problème intermittent ou documenter un parcours.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Nécessite un enregistreur (Source Browser, Playwright trace, ou journal d'événements).
metadata:
  author: source-browser
  version: "1.0.0"
  category: diagnostic
  tags: "session, replay, rejouer, enregistrement, reproduction, bug, interactions, parcours"
  triggers: "rejoue la session, reproduis le parcours, session replay, enregistre les interactions, replay"
  modes: "debug,test,compare"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Rejeu de session

## Objectif

Reproduire fidèlement une séquence d'interactions enregistrée afin d'observer un bug, de comparer le comportement attendu et réel, et de fournir un scénario reproductible minimal.

## Quand utiliser cette compétence

- Un bug intermittent ou un parcours complexe doit être reproduit.
- L'utilisateur souhaite rejouer une session enregistrée dans Source Browser.
- Il faut convertir une session en test automatisé ou en rapport de diagnostic.

## Entrées attendues

- Journal de session : événements horodatés (navigation, clic, saisie, scroll, resize), sélecteurs ou coordonnées.
- État initial : URL, viewport, données, utilisateur.
- Résultat attendu par l'utilisateur.

## Procédure

1. Valider le journal : ordre, types d'événements, absence de secrets (masquer les saisies sensibles).
2. Reconstituer l'état initial (URL, viewport, stockage de session si nécessaire).
3. Rejouer les événements un par un en attendant les stabilisations réseau/DOM entre les étapes.
4. Après chaque étape, si un élément n'est plus présent, localiser le sélecteur alternatif (rôle, texte, `data-testid`) ou signaler que le parcours a divergé.
5. Capturer les états clés (avant/après l'étape fautive), les erreurs console et les requêtes réseau en échec.
6. Identifier l'étape minimale qui reproduit le problème et créer un scénario réduit.
7. Comparer avec le résultat attendu et rapporter l'écart précisément.

## Règles

- Ne jamais enregistrer ni rejouer de mots de passe, jetons ou données personnelles sensibles.
- Ne pas rejouer une session qui effectue des actions irréversibles (paiement réel, suppression) sans confirmation explicite.
- Signaler toute divergence et ne pas inventer d'événements manquants.
- Les rejeux doivent être reproductibles : documenter viewport, données et préconditions.
- Ne pas modifier l'application pendant le diagnostic.

## Sortie attendue

```json
{
  "sessionId": "sess-2026-12-19-001",
  "replayedEvents": 14,
  "status": "reproduced | not_reproduced | diverged | blocked",
  "failingStep": { "index": 9, "action": "click", "target": "button.confirm" },
  "observation": "le bouton reste désactivé",
  "expected": "le bouton devient actif",
  "minimalScenario": ["ouvrir /checkout", "saisir 5000 CDF", "cliquer Continuer"],
  "artifacts": ["artifacts/replay-step9.png"],
  "consoleErrors": []
}
```

## Compatibilité multi-agents

Utiliser l'enregistreur de Source Browser, une trace Playwright, ou le journal fourni. Si aucun moteur de rejeu n'est disponible, produire le scénario reproductible et marquer `blocked` avec la raison.
