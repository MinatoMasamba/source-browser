---
name: visual-regression
description: Capture, compare et valide des captures d'écran avant/après pour détecter des régressions graphiques. Gère les seuils de tolérance, les masques et la génération de rapports de différence. À utiliser après une modification visuelle ou pour un test de non-régression.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Nécessite Playwright, Chromium/CDP ou des images avant/après existantes.
metadata:
  author: source-browser
  version: "1.0.0"
  category: qualite
  tags: "régression, comparaison, screenshot, avant après, diff, pixel, visuel, baseline"
  triggers: "régression visuelle, avant après, compare les captures, screenshot diff, pixel diff, visual regression, rien n'a bougé"
  modes: "compare,test,design"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Régression visuelle

## Objectif

Déterminer si une modification a introduit un changement visuel non souhaité, en comparant des captures de référence à des captures actualisées et en produisant un rapport exploitable.

## Quand utiliser cette compétence

- Après une modification UI pour vérifier qu'aucune autre partie de l'écran n'a changé.
- Pour créer ou mettre à jour des captures de référence (baselines).
- Pour comparer deux résolutions, deux navigateurs ou deux branches.

## Entrées attendues

- URL ou maquette à capturer, sélecteurs ou zones ciblées.
- Captures de référence existantes ou mode « créer la baseline ».
- Seuil de tolérance acceptable (par défaut 0.1 % de pixels différents, ou seuil par projet).

## Procédure

1. Stabiliser l'environnement : même viewport, même `devicePixelRatio`, même polices, animations désactivées, données déterministes, attente des polices/images.
2. Capturer l'état « avant » (ou charger la baseline) et l'état « après » pour chaque scénario/viewport.
3. Comparer pixel par pixel (ou perceptual diff si disponible) et calculer le pourcentage et le nombre de pixels différents.
4. Ignorer les zones non déterministes uniquement si elles sont explicitement masquées et documentées (horloge, captcha, publicités).
5. Générer une image de différence et lister les régions modifiées (bounding boxes).
6. Décider : `passe` si sous le seuil, `régression` sinon, `baseline_update` si le changement est attendu et validé.
7. Ne mettre à jour une baseline qu'après accord explicite de l'utilisateur.

## Règles

- Ne jamais mettre à jour une baseline automatiquement en cas d'échec.
- Toujours conserver les captures avant/après et le rapport pour permettre l'audit.
- Signaler les captures manquantes ou non comparables (tailles différentes, page en erreur).
- Ne pas confondre changement dynamique légitime et régression : documenter la décision.
- Respecter les seuils configurés du projet avant d'utiliser les valeurs par défaut.

## Sortie attendue

```json
{
  "status": "regression | pass | baseline_created | needs_baseline",
  "viewport": { "width": 1440, "height": 900 },
  "thresholdPercent": 0.1,
  "diffPercent": 0.42,
  "regions": [{ "x": 120, "y": 340, "width": 180, "height": 48 }],
  "artifacts": {
    "before": "artifacts/before.png",
    "after": "artifacts/after.png",
    "diff": "artifacts/diff.png"
  },
  "notes": []
}
```

## Compatibilité multi-agents

Utiliser Playwright si disponible (`toHaveScreenshot`), sinon une capture CDP + bibliothèque d'images. Ne dépendre d'aucun outil spécifique à un agent ; exposer les artefacts par chemins relatifs.
