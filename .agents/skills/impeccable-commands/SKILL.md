---
name: impeccable-commands
description: Pilote une passe de design et de critique avec le pack impeccable (init, craft, audit, polish, bolder, quieter, live) et son détecteur déterministe de 58 à 61 règles. À utiliser pour auditer, polir ou renforcer une interface existante dans un dépôt.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Les commandes /impeccable et la CLI npx impeccable sont optionnelles et à installer séparément.
metadata:
  author: source-browser
  version: "1.0.0"
  category: design
  tags: "impeccable, audit, polish, craft, bolder, quieter, live, detect, anti slop, critique, design"
  triggers: "impeccable, audit design, polish ui, bolder, quieter, craft, /impeccable, détecteur design"
  modes: "design,inspect,ai-edit,test"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# impeccable — commandes et boucle de critique

## Objectif

Appliquer une boucle de critique reproductible sur une interface existante, du diagnostic initial à la finition.

## Procédure

1. Vérifier si le pack impeccable / la CLI sont disponibles ; sinon appliquer les principes manuellement et le signaler.
2. `init` : générer ou mettre à jour `PRODUCT.md` et `DESIGN.md` avec la voie (brand ou product), les tokens actifs et les anti-références.
3. `audit` : lancer `npx impeccable detect src/` (ou le scan sans LLM équivalent) et classer les alertes par impact visuel/accessibilité.
4. `craft` / `polish` : corriger la hiérarchie, les espacements, les états et les tokens sans changer la structure métier.
5. `bolder` ou `quieter` : ajuster l'intensité expressive uniquement si le brief le demande.
6. `live` : si l'outil le permet, inspecter le rendu réel ; sinon utiliser la capture Source Browser.
7. Relancer `detect` jusqu'à zéro alerte critique et documenter les exceptions.

## Règles

- Ne pas lancer une refonte esthétique sans audit préalable.
- Ne pas introduire de nouvelles valeurs en dur pour corriger une alerte de tokens.
- Ne pas prétendre qu'une commande a tourné si l'outil n'est pas installé.

## Sortie attendue

```json
{
  "commandsRun": ["init", "audit", "polish"],
  "detectorFindings": 0,
  "criticalBefore": 4,
  "criticalAfter": 0,
  "filesChanged": ["src/styles/tokens.css", "src/components/Header.tsx"],
  "manualChecksNeeded": ["lecteur d'écran", "contraste réel"]
}
```
