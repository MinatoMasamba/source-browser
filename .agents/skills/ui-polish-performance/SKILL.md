---
name: ui-polish-performance
description: Effectue une passe finale de finition et de performance UI : corriger les écarts aux tokens jusqu'à zéro alerte, pré-agréger les données côté backend, plafonner les points par graphique (environ 1 000 max) et optimiser le LCP. À utiliser avant livraison.
license: MIT
compatibility: Compatible avec tout agent Agent Skills et les outils de mesure du projet (Lighthouse, DevTools, CI).
metadata:
  author: source-browser
  version: "1.0.0"
  category: performance
  tags: "polish, performance, lcp, tokens, pre-agregation, graphiques, plafond de points, finition, livraison"
  triggers: "passe finale, polish ui, optimiser le lcp, zéro alerte, pré-agrégation, trop de points graphique, performance dashboard"
  modes: "inspect,test,design,ai-edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Finition et performance UI

## Objectif

Livrer une interface cohérente avec le design system et rapide sur les données réelles.

## Procédure

1. **Cohérence** : lancer le détecteur (`deterministic-audit-ci`) et corriger les écarts aux tokens, contrastes et espacements jusqu'à zéro alerte critique.
2. **Données** : vérifier que les agrégations sont faites côté backend, que les requêtes sont indexées et que les réponses sont mises en cache quand c'est pertinent.
3. **Graphiques** : plafonner les points affichés (viser ≤ 1 000 par graphique, agréger ou échantillonner au-delà), virtualiser les listes/tableaux.
4. **Chargement** : optimiser le LCP (image/texte principal prioritaire, préchargement des polices critiques, suppression du JS bloquant), différer le reste.
5. **Rendu** : vérifier le nombre de rendus, la taille du bundle et l'absence de layout shifts majeurs (CLS).
6. **Validation finale** : test clavier, lecteur d'écran si possible, mobile, reduced motion et comparaison visuelle ; documenter les métriques avant/après.

## Règles

- Ne pas micro-optimiser sans mesure.
- Ne pas dégrader l'accessibilité pour gagner un point de performance.
- Signaler tout point plafonné ou agrégé qui pourrait induire l'utilisateur en erreur.

## Sortie attendue

```json
{
  "detectorAlerts": 0,
  "pointsPerChartMax": 1000,
  "backendAggregation": true,
  "lcpMsBefore": 3200,
  "lcpMsAfter": 1800,
  "checks": { "keyboard": true, "mobile": true, "reducedMotion": true },
  "notes": []
}
```
