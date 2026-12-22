---
name: complete-state-model
description: Implémente tous les états d'un composant ou d'une vue : succès, succès partiel, donnée obsolète, hors-ligne, retry, erreur de validation/permission/serveur, hover, focus, active, selected, disabled, busy et annulation/récupération des actions destructrices. À utiliser avant de considérer une UI terminée.
license: MIT
compatibility: Compatible avec tout agent Agent Skills.
metadata:
  author: source-browser
  version: "1.0.0"
  category: ux
  tags: "etats, state model, harden, chargement, erreur, hors ligne, stale, retry, busy, disabled, confirmation"
  triggers: "tous les états, état de chargement, état d'erreur, hors ligne, stale, retry, état vide, harden ui, annulation"
  modes: "design,ai-edit,inspect,test"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Modèle d'états complet (harden)

## Objectif

Garantir qu'aucun état réel ne laisse l'interface blanche, ambiguë ou irrécupérable.

## Procédure

1. Lister les états de données : chargement initial, rafraîchissement, succès, succès partiel, vide, stale, hors-ligne, erreur de validation, de permission, serveur, timeout.
2. Lister les états d'interaction : hover, focus, active, selected, disabled, busy, succès, erreur, annulé.
3. Définir pour chaque état un rendu visible et un comportement : message, action de retry, conservation des données, désactivation des actions conflictuelles.
4. Pour les actions destructrices : confirmation explicite, possibilité d'annuler quand c'est possible, état busy et message de récupération en cas d'échec.
5. Prévoir la conservation de la saisie et la reprise après erreur réseau.
6. Vérifier que chaque état est atteignable et testable avec des données simulées (voir `stress-test-state-machine`).

## Règles

- Ne pas utiliser un spinner global pour tous les cas.
- Ne pas effacer les données affichées lors d'un échec de rafraîchissement.
- Signaler tout état sans action de récupération.

## Sortie attendue

```json
{
  "states": ["loading", "refreshing", "success", "partial", "empty", "stale", "offline", "error", "busy"],
  "missing": [],
  "recovery": { "offline": "retry + données en cache", "error": "conserver la saisie" },
  "destructiveActions": [{ "action": "supprimer", "confirm": true, "undo": true }]
}
```
