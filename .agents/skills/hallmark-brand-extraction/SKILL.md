---
name: hallmark-brand-extraction
description: Extrait l'ADN visuel d'une capture d'écran ou d'une URL existante (palette, typographie, rythme, composants, ton) pour auditer, refondre ou diversifier une interface. Inspiré de podo/design-agent-skills hallmark.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Nécessite une capture, une URL ou le contexte visuel Source Browser.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design
  tags: "hallmark, marque, adn visuel, extraction, capture, url, refonte, audit, identite"
  triggers: "extrait le style, adn visuel, refonte, à partir de cette capture, hallmarque, identité de marque, diversifier le design"
  modes: "design,inspect,compare"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# hallmark — extraction d'ADN visuel

## Objectif

Comprendre précisément le langage visuel d'une interface existante avant de l'auditer, de le refondre ou de le diversifier.

## Procédure

1. Rassembler les sources : capture pleine page, états clés, URL ou code si disponible.
2. Extraire la palette réelle (4–6 couleurs dominantes avec rôles et contrastes), les familles typographiques et l'échelle de tailles.
3. Décrire le rythme : grille, espacements, rayons, bordures, ombres, densité, traitement des images/icônes.
4. Identifier les composants signature et les motifs récurrents, ainsi que les anti-patterns présents.
5. Formuler l'ADN en 3 à 5 adjectifs et une phrase de positionnement.
6. Proposer soit une conservation stricte, soit des axes de diversification explicitement reliés à l'ADN.

## Règles

- Ne pas inventer des couleurs ou polices non observées.
- Ne pas copier une marque reconnaissable à l'identique sans demande explicite.
- Signaler les éléments impossibles à déduire d'une simple capture (police exacte, comportement).

## Sortie attendue

```json
{
  "adn": ["calme", "éditorial", "dense", "artisanal"],
  "palette": [{ "hex": "#f4efe6", "role": "fond" }, { "hex": "#1f2a24", "role": "texte" }],
  "typography": { "display": "serif à fort contraste", "body": "sans-serif humaniste" },
  "signatures": ["filets fins", "titres sur deux colonnes"],
  "diversificationAxes": ["introduire un accent chaud", "casser la symétrie des en-têtes"]
}
```
