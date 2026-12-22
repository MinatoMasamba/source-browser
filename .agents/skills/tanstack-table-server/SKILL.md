---
name: tanstack-table-server
description: Configure TanStack Table v8 pour de gros jeux de données en mode serveur : manualPagination, manualSorting, manualFiltering, getRowId, indexation SQL et synchronisation de l'état dans l'URL. À utiliser pour tout tableau de bord avec tableaux volumineux.
license: MIT
compatibility: Compatible avec React et TanStack Table v8. Nécessite une API de pagination/tri/filtrage côté serveur pour le mode complet.
metadata:
  author: source-browser
  version: "1.0.0"
  category: dataviz
  tags: "tanstack table, tableau, pagination serveur, tri, filtrage, getrowid, url, sql, react"
  triggers: "tableau serveur, tanstack table, pagination, tri serveur, filtrage serveur, gros tableau, données massives"
  modes: "design,ai-edit,edit,debug"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Tableaux serveur avec TanStack Table

## Objectif

Afficher des tableaux de données volumineux avec des requêtes serveur maîtrisées, un état partageable et des performances stables.

## Procédure

1. Définir les colonnes, `getRowId` (identifiant stable) et les types de cellules.
2. Activer `manualPagination`, `manualSorting`, `manualFiltering` et transmettre l'état au backend.
3. Synchroniser pagination, tri, filtres et recherche dans l'URL (paramètres sérialisés) pour partage et retour arrière.
4. Vérifier les index SQL sur les colonnes triées/filtrées et éviter les `COUNT(*)` ou `OFFSET` non indexés.
5. Stabiliser les références : `data` et `columns` mémoïsés avec `useMemo` ; jamais `data={rows ?? []}` en littéral.
6. Prévoir les états chargement, vide, erreur, données obsolètes et la virtualisation si nécessaire (`virtualized-grid-freshness`).

## Règles

- Ne pas trier/filtrer côté client un jeu destiné au mode serveur.
- Ne pas recréer `columns` ou `data` à chaque rendu.
- Signaler les endpoints sans métadonnées de pagination (`total`, `page`, `pageSize`).

## Sortie attendue

```json
{
  "library": "tanstack-table-v8",
  "endpoint": "/api/payments?page=1&sort=-amount",
  "serverMode": { "pagination": true, "sorting": true, "filtering": true },
  "urlSync": true,
  "sqlIndexes": ["payments(created_at)", "payments(amount)"],
  "risks": []
}
```
