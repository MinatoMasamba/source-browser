---
name: source-mapping
description: Identifie les fichiers sources probables responsables d'un élément rendu dans une interface (templates Django, composants React, widgets Flutter) à partir du sélecteur DOM, du HTML, du texte et des styles. À utiliser avant toute modification ciblée pour localiser le code exact à changer.
license: MIT
compatibility: Lit le système de fichiers du projet. Recommande Graphify ou ripgrep/grep si disponibles. Compatible avec tout agent Agent Skills.
metadata:
  author: source-browser
  version: "1.0.0"
  category: navigation-code
  tags: "source, fichier, mapping, django, react, flutter, composant, template, localiser, code"
  triggers: "fichier source probable, où est ce composant, localiser le code, source mapping, find source, quel fichier modifier"
  modes: "inspect,edit,ai-edit,debug"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Correspondance élément → fichier source

## Objectif

Relier un élément rendu dans le navigateur à un ou plusieurs fichiers source candidats, avec un niveau de confiance et des preuves (extraits de code). Le but est de modifier uniquement le code nécessaire.

## Quand utiliser cette compétence

- Un élément ou un ensemble d'éléments a été sélectionné et il faut savoir quel fichier modifier.
- L'utilisateur demande « où est défini ce bouton ? », « quel composant gère cette page ? ».
- Avant une édition visuelle ciblée, pour éviter de modifier le mauvais fichier.

## Entrées attendues

- `ElementContext` (voir la compétence `visual-picker-context`) : `selector`, `html`, `dimensions`, `parent`, `url`.
- Racine du projet ou chemins de recherche.
- Indices éventuels : framework détecté, route, nom de composant.

## Procédure

1. Détecter la stack du projet : présence de `manage.py`/`templates/` (Django), `package.json` avec React/Vue (React/Next/Vue), `pubspec.yaml` et `lib/**/*.dart` (Flutter), ou HTML statique.
2. Construire des indices à partir de l'élément : balise, `id`, classes, attributs `data-*`, texte visible, `name`, `aria-label`, structure parent/enfant.
3. Selon la stack :
   - **Django** : chercher dans `templates/**/*.html`, `templatetags`, puis vues/formulaires si le texte provient d'un contexte dynamique. Vérifier les `{% include %}` et `{% extends %}`.
   - **React/Next/Vue** : chercher dans `src/**/*.{tsx,jsx,vue,ts,js}` les classes, textes, `data-testid`, noms de composants ; remonter les imports jusqu'au composant parent.
   - **Flutter** : utiliser `flutter-inspector` ou le Dart VM Service pour obtenir le widget et le fichier ; sinon chercher dans `lib/**/*.dart` les labels, clés et classes de widgets.
   - **HTML statique** : chercher directement le markup dans `*.html`, `*.css`.
4. Classer les candidats par score (correspondances exactes de classes/texte/attributs > correspondances partielles > proximité de route).
5. Lire les extraits autour des lignes trouvées et vérifier que le code produit bien l'élément (structure, texte, classes).
6. Retourner les 3 meilleurs candidats maximum avec fichier, lignes, extrait, score et raison.

## Règles

- Lecture seule : ne rien modifier pendant le mapping.
- Ne pas proposer un fichier généré ou minifié s'il existe une source.
- Si aucun candidat fiable n'est trouvé, le dire et proposer une recherche élargie au lieu de deviner.
- Ignorer `node_modules/`, `dist/`, `build/`, `.venv/`, `android/build/`, sauf si le projet est uniquement compilé.
- Respecter les chemins relatifs au projet ; ne pas exposer de chemins système inutiles.

## Sortie attendue

```json
{
  "framework": "react",
  "candidates": [
    {
      "file": "src/components/PayButton.tsx",
      "lines": [12, 24],
      "score": 0.92,
      "reasons": ["classe btn-primary", "texte Payer"],
      "excerpt": "..."
    }
  ],
  "confidence": "high",
  "notes": []
}
```

## Compatibilité multi-agents

Utiliser Graphify s'il est disponible, sinon ripgrep/grep et lecture de fichiers. Les agents sans outil de recherche peuvent appeler l'outil MCP Source Browser `source_find`. Rester indépendant du nom des outils internes.
