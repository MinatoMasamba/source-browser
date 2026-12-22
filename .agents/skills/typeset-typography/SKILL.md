---
name: typeset-typography
description: Applique une discipline typographique : bannir les polices sur-utilisées (Inter, Arial), établir une hiérarchie nette, éviter les étiquettes tout en majuscules et ne pas accentuer systématiquement un seul mot dans chaque titre. À utiliser pour définir ou auditer la typographie d'une interface.
license: MIT
compatibility: Compatible avec CSS, Tailwind et tout agent Agent Skills.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design
  tags: "typographie, typeset, hierarchie, polices, echelle, interlignage, majuscules, titres, lisibilite"
  triggers: "typographie, choisir une police, hiérarchie des titres, échelle typographique, interlignage, trop de majuscules, typeset"
  modes: "design,ai-edit,inspect"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# typeset — discipline typographique

## Objectif

Donner une hiérarchie claire et une voix typographique cohérente, lisible sur tous les écrans.

## Procédure

1. Définir les rôles : display, titres H1–H3, corps, label, code, citation.
2. Choisir des familles justifiées par le produit ; éviter Inter/Arial par défaut sauf contrainte de marque explicite.
3. Construire une échelle modérée (ratio 1.2–1.333), avec tailles, interlignages, graisses et espacements cohérents via tokens.
4. Limiter les majuscules et le letter-spacing aux labels courts ou données tabulaires ; ne pas mettre tous les titres en caps.
5. Ne pas colorer/accentuer systématiquement un mot dans chaque titre : réserver l'emphase au sens.
6. Vérifier longueur de ligne (45–75 caractères), coupures, langues, zoom 200 % et contraste.

## Règles

- Ne pas charger plus de 2 familles (hors mono) sans justification.
- Ne pas utiliser de tailles arbitraires hors échelle.
- Signaler les labels en majuscules longs, les lignes trop larges et les contrastes faibles.

## Sortie attendue

```json
{
  "families": { "display": "Fraunces", "body": "Source Sans 3", "mono": "IBM Plex Mono" },
  "scale": [12, 14, 16, 20, 28, 40, 56],
  "issues": ["label tout en majuscules à raccourcir"],
  "changes": ["passer les titres H2 à 1.4rem / 1.25"]
}
```
