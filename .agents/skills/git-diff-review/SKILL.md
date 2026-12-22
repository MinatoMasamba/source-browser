---
name: git-diff-review
description: Inspecte les modifications en cours (git diff/status), vérifie qu'elles sont minimales et cohérentes, crée des points de contrôle pour annuler facilement, et présente un résumé avant validation. À utiliser après toute modification ou avant de valider/annuler des changements.
license: MIT
compatibility: Nécessite Git. Compatible avec tout agent Agent Skills.
metadata:
  author: source-browser
  version: "1.0.0"
  category: git
  tags: "git, diff, revue, annuler, checkpoint, historique, modification, sécurité"
  triggers: "git diff, montre les changements, revue des modifications, annule, annuler les changements, avant après, checkpoint"
  modes: "edit,ai-edit,compare,debug"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Revue Git et points de contrôle

## Objectif

Donner à l'utilisateur une visibilité exacte sur les changements avant de les accepter, et garantir un retour arrière sûr sans jamais committer sans demande explicite.

## Quand utiliser cette compétence

- Après une modification de code par un agent ou une édition visuelle.
- Quand l'utilisateur veut voir les changements, les annuler ou les valider.
- Avant d'appliquer une série de modifications, pour créer un point de contrôle.

## Entrées attendues

- Racine du dépôt Git et périmètre éventuel (fichiers/dossiers).
- État courant du dépôt.

## Procédure

1. Avant modification : vérifier `git status` et créer un point de contrôle réversible si le dépôt est propre ou si l'utilisateur le demande (par exemple un stash nommé ou une branche `source-browser/checkpoint-<horodatage>`), sans perturber le travail existant.
2. Après modification : exécuter `git status --short` et `git diff -- <périmètre>` (inclure les fichiers non suivis pertinents via leur contenu).
3. Résumer les changements par fichier : ajouts, suppressions, logique modifiée, styles modifiés.
4. Vérifier que seuls les fichiers nécessaires sont touchés et qu'aucun secret, fichier généré, binaire ou artefact n'a été ajouté.
5. Signaler les risques : changements de comportement, suppression de code, rupture d'API, tests non exécutés.
6. Proposer au choix : garder, annuler un fichier, annuler tout, ou créer un commit (uniquement sur demande explicite).
7. Pour annuler : restaurer uniquement le périmètre concerné ; ne jamais lancer `git reset --hard` ni `git checkout .` sans confirmation explicite.
8. Ne jamais exécuter de commit, push ou amend sans demande explicite.

## Règles

- Toujours inspecter `git status` et `git diff` avant de conclure.
- Ne jamais supprimer le travail non commité de l'utilisateur.
- Ne jamais pousser vers un dépôt distant sans instruction claire.
- Ne pas modifier la configuration Git.
- Rapporter fidèlement les fichiers non suivis et les fichiers ignorés non concernés.

## Sortie attendue

```json
{
  "root": "/chemin/projet",
  "checkpoint": "source-browser/checkpoint-2026-12-19T03-20",
  "files": [
    { "path": "src/Button.tsx", "status": "modified", "summary": "hauteur 48px -> 40px" }
  ],
  "risks": [],
  "tests": "non exécutés",
  "nextActions": ["garder", "annuler src/Button.tsx", "créer un commit"]
}
```

## Compatibilité multi-agents

Utiliser les commandes Git standard via le terminal ou l'outil MCP Source Browser `git_diff`. Ne pas supposer de nom d'outil spécifique ; si Git est indisponible, le signaler clairement.
