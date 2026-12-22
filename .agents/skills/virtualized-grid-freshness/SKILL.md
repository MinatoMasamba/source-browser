---
name: virtualized-grid-freshness
description: Virtualise lignes et colonnes d'une grille massive avec TanStack Virtual (100k × 50 cellules), gère la fraîcheur des données (keepPreviousData, squelettes, last refreshed) et les pièges de performance. À utiliser pour les grilles et listes très volumineuses.
license: MIT
compatibility: Compatible avec React et @tanstack/react-virtual. nécessite des données paginées ou virtualisées côté serveur pour les très grands jeux.
metadata:
  author: source-browser
  version: "1.0.0"
  category: dataviz
  tags: "virtualisation, tanstack virtual, grille, performance, keepPreviousData, skeleton, fraicheur, react"
  triggers: "virtualiser, grille massive, tanstack virtual, 100k lignes, liste longue, latence, last refreshed, stale data"
  modes: "design,ai-edit,edit,debug"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Virtualisation 2D et fraîcheur des données

## Objectif

Rendre fluide l'affichage de très grandes grilles/ listes tout en indiquant clairement la fraîcheur des données.

## Procédure

1. Estimer le volume (lignes × colonnes) ; virtualiser dès que la grille dépasse quelques centaines de lignes ou 20 colonnes.
2. Virtualiser lignes et colonnes avec `@tanstack/react-virtual` et des tailles de ligne/colonne stables ou mesurées.
3. Utiliser `placeholderData: keepPreviousData` (TanStack Query) pour éviter les sauts vides lors des changements de page/filtre.
4. Afficher des squelettes au premier chargement, un indicateur discret de chargement ultérieur et un horodatage `last refreshed`.
5. Distinguer `stale` / `refreshing` / `error` dans l'UI ; prévoir un bouton rafraîchir.
6. Vérifier que les tableaux/valeurs sont mémoïsés et que les colonnes ne sont pas recréées à chaque rendu.

## Règles

- Ne pas virtualiser sans hauteur fixe/mesurée : risque de cellules invisibles ou décalées.
- Ne pas masquer l'obsolescence des données.
- Signaler les tris/filtres non indexés ou les `COUNT(*)` coûteux avant optimisation front.

## Sortie attendue

```json
{
  "virtualizedRows": 120,
  "totalRows": 100000,
  "columns": 50,
  "keepPreviousData": true,
  "states": ["loading", "refreshing", "stale", "error"],
  "lastRefreshed": "2026-12-19T04:10:00Z",
  "perfRisks": []
}
```
