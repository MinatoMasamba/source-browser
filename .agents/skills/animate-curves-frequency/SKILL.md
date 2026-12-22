---
name: animate-curves-frequency
description: Choisit la courbe d'accélération et la durée d'une animation selon la fréquence d'interaction, autorise l'interruption en cours de route et audite le résultat. Inspiré du workflow emilkowalski/skills animate et review-animations.
license: MIT
compatibility: Compatible avec CSS, React et Motion. Les commandes /emil:animate et /emil:review-animations peuvent être citées si le pack correspondant est installé.
metadata:
  author: source-browser
  version: "1.0.0"
  category: animation
  tags: "animate, easing, courbe, duree, frequence, interruption, micro-interaction, review animations"
  triggers: "quelle durée animation, easing, courbe d'accélération, animation trop lente, animate, review animations"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# animate — courbes et fréquence

## Objectif

Donner à chaque interaction une animation rapide, naturelle et interruptible, adaptée à sa fréquence d'usage.

## Procédure

1. Classer l'interaction : fréquente (hover, clic répété), occasionnelle (ouverture de panneau) ou rare (onboarding).
2. Choisir la durée : très courte pour le feedback (< 100 ms), courte pour les transitions d'état (150–250 ms), plus longue uniquement pour les transitions de vue (250–400 ms).
3. Choisir l'easing : sortie décélérée pour les entrées, accélérée pour les sorties, courbe douce pour les déplacements ; pas de bounce/elastic dans une UI métier.
4. Rendre l'animation interruptible : la nouvelle interaction annule ou redirige l'animation en cours sans saut.
5. Auditer : cohérence des durées/easings entre composants, absence d'animation gratuite, fallback reduced motion.
6. Si le pack emilkowalski est disponible, exécuter `/emil:review-animations` et corriger les écarts.

## Règles

- Ne pas dépasser 400 ms pour une interaction courante.
- Ne pas animer à chaque frappe clavier ou chaque scroll.
- Ne jamais bloquer une action utilisateur en attendant la fin de l'animation.

## Sortie attendue

```json
{
  "interaction": "ouverture panneau",
  "frequency": "occasionnelle",
  "durationMs": 200,
  "easing": "cubic-bezier(0.2, 0, 0, 1)",
  "interruptible": true,
  "reducedMotionFallback": "fondu instantané",
  "issues": []
}
```
