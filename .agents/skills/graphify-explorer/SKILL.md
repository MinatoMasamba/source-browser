---
name: graphify-explorer
description: Explore l'architecture d'un projet et les dépendances entre fichiers, composants, routes et assets pour évaluer l'impact d'une modification. Utilise Graphify s'il est installé, sinon ripgrep, grep et parcours de fichiers. À utiliser pour comprendre un projet ou trouver les dépendances d'un élément.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Lit uniquement les fichiers du projet. Graphify est optionnel.
metadata:
  author: source-browser
  version: "1.0.0"
  category: architecture
  tags: "graphify, architecture, dépendances, graphe, impact, explorer, projet, imports, routes"
  triggers: "explore l'architecture, graphify, dépendances, impact d'une modification, qu'est-ce qui utilise ce composant, carte du projet"
  modes: "inspect,debug,ai-edit,design"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Explorateur Graphify

## Objectif

Comprendre la structure d'un projet et les relations entre ses éléments avant de modifier du code, afin d'évaluer l'impact et de rester minimal.

## Quand utiliser cette compétence

- L'utilisateur veut comprendre l'architecture ou l'organisation du projet.
- Il faut savoir quels fichiers dépendent d'un composant, d'une route, d'une classe ou d'un asset.
- Avant une refactorisation ou une modification d'API.

## Entrées attendues

- Racine du projet.
- Nœud de départ : fichier, composant, route, élément sélectionné, ou question d'architecture.
- Profondeur d'exploration souhaitée (par défaut 2 niveaux).

## Procédure

1. Vérifier si Graphify est disponible (commande CLI ou serveur MCP) et l'utiliser en priorité.
2. Sinon, établir la carte de base : manifests et points d'entrée (`package.json`, `manage.py`, `pubspec.yaml`, `pyproject.toml`, `config/urls.py`, `lib/main.dart`).
3. Identifier les relations utiles à la question :
   - imports/exports et composants parents ;
   - routes → vues/templates/composants ;
   - templates → `extends`/`include` et fichiers statiques ;
   - widgets Flutter et dépendances ;
   - CSS/tokens utilisés.
4. Limiter la profondeur et le nombre de fichiers pour ne pas noyer l'agent ; ignorer `node_modules/`, `dist/`, `build/`, `.venv/`, `android/build/`.
5. Produire un graphe textuel ou JSON (nœuds, arêtes, type de relation) et un résumé des points d'impact.
6. Pour toute modification envisagée, lister les fichiers directement touchés, les fichiers dépendants à vérifier et les tests concernés.

## Règles

- Lecture seule ; ne jamais modifier le projet.
- Ne pas afficher de secrets contenus dans des fichiers de configuration ou `.env`.
- Ne pas parcourir des dossiers sans rapport avec le périmètre demandé.
- Si Graphify n'est pas disponible, le dire et utiliser les outils de recherche disponibles.
- Distinguer les dépendances confirmées des dépendances probables.

## Sortie attendue

```json
{
  "tool": "graphify | ripgrep-fallback",
  "start": "src/components/Card.tsx",
  "nodes": ["Card.tsx", "styles/card.css", "pages/Home.tsx"],
  "edges": [
    { "from": "Home.tsx", "to": "Card.tsx", "type": "import" },
    { "from": "Card.tsx", "to": "card.css", "type": "style-import" }
  ],
  "impact": { "direct": ["Card.tsx"], "indirect": ["Home.tsx"], "tests": ["tests/home.spec.ts"] },
  "notes": []
}
```

## Compatibilité multi-agents

Graphify ou l'outil MCP `source_explore` s'il est disponible ; sinon utiliser les recherches natives de l'agent (grep/glob/lecture). Ne pas supposer d'outil propriétaire.
