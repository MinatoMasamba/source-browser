---
name: clarify-onboarding-ux-writing
description: Rédige l'interface du point de vue de l'utilisateur final (zéro jargon de prompt), soigne les états vides, le premier lancement et les messages de récupération d'erreur. À utiliser pour tout texte d'interface, onboarding ou erreur.
license: MIT
compatibility: Compatible avec tout agent Agent Skills.
metadata:
  author: source-browser
  version: "1.0.0"
  category: ux-writing
  tags: "ux writing, clarte, onboarding, etat vide, message d'erreur, jargon, microcopy, premiers pas"
  triggers: "texte de l'interface, message d'erreur, état vide, onboarding, microcopy, UX writing, clair et concis, jargon"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# clarify & onboard — UX writing

## Objectif

Rendre chaque écran compréhensible et actionnable avec des textes courts, concrets et orientés utilisateur.

## Procédure

1. Identifier l'utilisateur, sa tâche et le vocabulaire qu'il emploie réellement ; bannir le jargon interne ou de prompt.
2. Réécrire titres, labels et aides selon la formule : action claire + bénéfice ou conséquence.
3. Concevoir les états vides : expliquer ce qui apparaîtra ici, pourquoi c'est vide et l'action pour démarrer.
4. Préparer le premier lancement : 1 à 3 étapes maximum, chacune facultative si possible, avec progression visible.
5. Rédiger les erreurs en trois parties : ce qui s'est passé, ce que l'utilisateur peut faire, comment réessayer ; éviter les codes bruts.
6. Vérifier la cohérence terminologique sur toute l'interface et la lisibilité à 200 % de zoom.

## Règles

- Ne pas blâmer l'utilisateur ni afficher de messages techniques non traduits.
- Ne pas utiliser de texte générique « Une erreur est survenue » sans action de récupération.
- Ne pas multiplier les modales d'onboarding bloquantes.

## Sortie attendue

```json
{
  "emptyState": { "title": "Aucune facture", "body": "Vos factures apparaîtront ici après le premier paiement.", "action": "Créer une facture" },
  "errorState": { "title": "Connexion perdue", "body": "Vos modifications sont conservées.", "action": "Réessayer" },
  "terminology": ["facture", "paiement", "client"]
}
```
