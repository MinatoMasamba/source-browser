---
name: normalize-search-ux
description: Réaligne les espacements, rayons et tailles qui ont dérivé entre sessions et structure l'autocomplétion, les filtres à facettes et l'état zéro résultat. À utiliser pour harmoniser un design system ou concevoir une recherche.
license: MIT
compatibility: Compatible avec tout agent Agent Skills.
metadata:
  author: source-browser
  version: "1.0.0"
  category: ux
  tags: "normalize, recherche, autocompletion, facettes, filtres, zero resultat, alignement, tokens, design system"
  triggers: "normaliser les espacements, dérive design, recherche, autocomplete, filtres à facettes, aucun résultat, search ux"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Normalisation, recherche et IA de filtrage

## Objectif

Réduire la dérive visuelle entre sessions et rendre la recherche/filtrage claire et récupérable.

## Procédure

1. **Normalize** : lister les espacements, rayons, tailles de police et ombres utilisés ; mapper chaque valeur vers le token le plus proche et corriger les écarts.
2. **Recherche** : définir le placeholder, le déclenchement de l'autocomplétion (debounce), la navigation clavier et l'annonce des résultats.
3. **Filtres à facettes** : afficher les facettes pertinentes, les compteurs, les filtres actifs et un moyen de tout effacer.
4. **État zéro résultat** : expliquer pourquoi il n'y a rien, proposer d'élargir les filtres ou corriger la requête, garder la saisie.
5. **État chargement/erreur** : squelettes ou indicateur discret, message de récupération clair.
6. Vérifier l'accessibilité clavier, les labels ARIA et le responsive.

## Règles

- Ne pas corriger les dérives par de nouvelles valeurs arbitraires.
- Ne pas masquer les filtres actifs ni la requête en cours.
- Ne pas utiliser la couleur seule pour signaler un filtre actif.

## Sortie attendue

```json
{
  "normalized": { "spacing": 12, "radius": 4, "fontSizes": 3 },
  "search": { "debounceMs": 250, "keyboard": true },
  "facets": ["statut", "date", "client"],
  "zeroResult": { "title": "Aucun résultat", "action": "Effacer le filtre date" },
  "a11yChecked": true
}
```
