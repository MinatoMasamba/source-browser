---
name: smart-skill-selector
description: Sélectionne automatiquement les compétences pertinentes parmi les compétences installées du projet en fonction de l'instruction utilisateur, du contexte visuel, du framework et du mode de travail. À utiliser avant d'exécuter une tâche complexe ou lorsqu'il faut mobiliser plusieurs compétences.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Lit le manifeste `skills.index.json` ou le dossier `.agents/skills`.
metadata:
  author: source-browser
  version: "1.0.0"
  category: orchestration
  tags: "compétences, skills, sélection, orchestration, routage, smart skills, pertinence"
  triggers: "quelles compétences utiliser, sélectionne les compétences, smart skills, mobilise les compétences, route la tâche"
  modes: "ai-edit,design,test,debug,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Sélection intelligente des compétences

## Objectif

Choisir un petit ensemble de compétences réellement utiles pour la tâche en cours, les ordonner, et expliquer pourquoi chacune a été retenue. Éviter de charger toutes les compétences inutilement.

## Quand utiliser cette compétence

- Une instruction utilisateur peut concerner plusieurs domaines (design + accessibilité + tests).
- Le contexte indique un framework ou un mode (Inspect, AI Edit, Design, Test, Debug, Compare, Flutter).
- Avant d'exécuter une tâche d'édition ou d'audit complexe.

## Entrées attendues

- `task` : instruction utilisateur en langage naturel.
- `context` : mode, framework, fichiers, sélecteur, type d'élément, URL.
- `agent` / `model` : agent ou modèle cible (facultatif).
- Catalogue des compétences disponibles (manifeste ou dossier).

## Procédure

1. Charger le catalogue des compétences (nom, description, tags, triggers, modes, agents).
2. Extraire les signaux de la tâche : verbes d'action (auditer, tester, corriger, inspecter, comparer), domaines (design, accessibilité, responsive, source, git, flutter), entités (fichier, bouton, formulaire, widget).
3. Ajouter les signaux du contexte : mode courant, framework détecté, présence d'une sélection, présence d'un diff Git.
4. Pour chaque compétence, calculer un score à partir des correspondances triggers/tags/description et de la compatibilité mode/agent/framework.
5. Écarter les compétences hors sujet ou incompatibles avec l'agent cible.
6. Sélectionner au maximum 3 compétences principales (et éventuellement 2 secondaires) ; ordonner : compétence d'observation avant compétence d'édition, audit avant correction, correction avant test/vérification.
7. Vérifier que la combinaison couvre le besoin sans doublon fonctionnel.
8. Retourner la liste avec score, raisons et prochaine action recommandée.

## Règles

- Ne pas sélectionner une compétence uniquement parce que son nom apparaît vaguement dans la tâche.
- Ne pas charger plus de compétences que nécessaire ; privilégier la précision.
- Toujours inclure `git-diff-review` avant/après une modification de fichiers si Git est disponible.
- Toujours inclure une compétence de vérification (test, comparaison, audit) après une modification.
- Expliquer les exclusions importantes si la demande est ambiguë.
- Ne rien exécuter qui modifie le projet pendant la sélection.

## Sortie attendue

```json
{
  "selected": [
    { "skill": "visual-picker-context", "score": 0.91, "reason": "élément sélectionné à analyser" },
    { "skill": "source-mapping", "score": 0.84, "reason": "localiser le composant du bouton" },
    { "skill": "git-diff-review", "score": 0.6, "reason": "vérifier le diff après modification" }
  ],
  "excluded": [{ "skill": "flutter-inspector", "reason": "projet React détecté" }],
  "nextAction": "exécuter visual-picker-context puis source-mapping"
}
```

## Compatibilité multi-agents

Si un résolveur de compétences est disponible (CLI `source-skills select` ou outil MCP `skills_select`), l'utiliser. Sinon, appliquer la procédure manuellement sur le catalogue fourni. Le résultat doit rester identique quel que soit le modèle.
