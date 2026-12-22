---
name: wcag-contrast-color
description: Applique WCAG 2.2 AA pour les contrastes et la couleur : ratio ≥ 4.5:1 pour le texte normal, ≥ 3:1 pour le texte large et les éléments non textuels, et jamais de statut transmis par la couleur seule (1.4.1, 1.4.3, 1.4.11). À utiliser pour auditer ou corriger des couleurs.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Les ratios doivent être vérifiés sur les couleurs réellement rendues.
metadata:
  author: source-browser
  version: "1.0.0"
  category: accessibility
  tags: "wcag 2.2, contraste, couleur, 1.4.1, 1.4.3, 1.4.11, aa, accessibilite, ratios"
  triggers: "contraste insuffisant, wcag, ratio de contraste, couleur seule, texte peu lisible, accessibilité couleur, 4.5:1"
  modes: "design,inspect,test,ai-edit"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Contrastes et couleur WCAG 2.2 AA

## Objectif

Garantir la lisibilité et la compréhension des couleurs pour tous les utilisateurs, y compris daltoniens.

## Procédure

1. Relever les paires texte/fond réellement rendues (y compris placeholders, labels désactivés, survols et états d'erreur).
2. Calculer le ratio : minimum 4.5:1 pour le texte normal, 3:1 pour le texte large (≥ 24 px ou ≥ 18.66 px gras) et pour les composants/éléments graphiques non textuels.
3. Corriger les combinaisons échouant en ajustant luminance ou teinte dans les tokens sémantiques, pas par des surcharges locales.
4. Vérifier que chaque statut (succès, alerte, erreur, sélection) possède un second indicateur : texte, icône, motif ou position.
5. Contrôler les états focus et les graphiques (couleurs distinguables, contraste des traits et légendes).
6. Signaler les cas non mesurables (dégradés, images) et proposer un voile ou un fond opaque.

## Règles

- Ne jamais valider un contraste à l'œil ou sur une capture compressée.
- Ne pas utiliser le texte gris sur fond coloré.
- Signaler tout statut codé uniquement par la couleur.

## Sortie attendue

```json
{
  "checkedPairs": 14,
  "failures": [{ "pair": "muted text / surface", "ratio": 3.8, "required": 4.5 }],
  "colorOnlySignals": ["badge actif"],
  "fixes": ["assombrir --color-muted-foreground à #5c5a54"]
}
```
