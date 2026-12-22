---
name: number-formatting-context
description: Formate et contextualise les nombres d'une interface : cible ou période précédente, arrondi des grands montants, unités, devises, pourcentages et points de pourcentage. À utiliser pour toute métrique ou tableau de bord financier.
license: MIT
compatibility: Compatible avec tout agent Agent Skills.
metadata:
  author: source-browser
  version: "1.0.0"
  category: dashboard
  tags: "formatage, nombres, devise, pourcentage, points de pourcentage, kpi, arrondi, unites"
  triggers: "formater les nombres, montants, devise, pourcentage, points de pourcentage, arrondir, unités, kpi sans contexte"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Contextualisation et formatage numérique

## Objectif

Rendre chaque chiffre lisible, comparable et non ambigu sans masquer l'information précise.

## Procédure

1. Associer chaque valeur à une période ou une cible (vs hier, vs mois dernier, objectif).
2. Formater les grands montants lisiblement (`4.2m`, `12,5 k`) et fournir la valeur exacte dans un titre, une infobulle ou un drill-down.
3. Afficher systématiquement l'unité ou la devise ; ne jamais laisser un nombre nu dans un KPI.
4. Distinguer explicitement **pourcentage** (%) et **points de pourcentage** (pp).
5. Choisir la locale et la précision de manière cohérente ; éviter les décimales inutiles.
6. Vérifier les signes, les zéros, les valeurs négatives et les variations par rapport à une base nulle.

## Règles

- Ne pas mélanger plusieurs formats dans une même colonne.
- Ne jamais afficher un pourcentage sans définir le dénominateur.
- Signaler toute variation calculée sur une base trop faible ou nulle.

## Sortie attendue

```json
{
  "metrics": [
    { "label": "CA du jour", "value": "4.2m CDF", "comparison": "+12,3 % vs hier", "exact": "4 214 500 CDF" }
  ],
  "issues": []
}
```
