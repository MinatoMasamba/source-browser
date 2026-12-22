---
name: responsive-adaptability
description: Vérifie l'adaptativité et le responsive : largeurs représentatives (< 768 px empilé sans scroll horizontal), zoom texte 200 % sans perte fonctionnelle et remplacement des tooltips hover par du tap ou des libellés visibles sur tactile. À utiliser pour valider ou corriger une interface.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Peut utiliser le Responsive Studio de Source Browser pour changer de viewport.
metadata:
  author: source-browser
  version: "1.0.0"
  category: accessibility
  tags: "responsive, adaptatif, mobile, 768px, zoom 200%, tooltip tactile, scroll horizontal, wcag, adapt"
  triggers: "responsive, mobile, tablette, scroll horizontal, zoom 200 pourcent, tooltip tactile, adaptation écran, media query"
  modes: "design,inspect,test,compare"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Adaptativité et responsive

## Objectif

Garantir un usage complet sur mobile, tablette, desktop et avec zoom texte, sans dépendre du survol.

## Procédure

1. Tester aux largeurs représentatives : 320/375 px, 768 px, 1024 px, 1280 px+ ; vérifier que les blocs passent en pile verticale sous 768 px.
2. Rechercher tout scroll horizontal parasite, y compris dans les graphiques et tableaux (prévoir conteneur scrollable ou résumé alternatif).
3. Tester le zoom texte 200 % (et le zoom navigateur) : pas de contenu coupé, pas de chevauchement, actions toujours accessibles.
4. Remplacer les tooltips hover-only par du tap/focus ou des libellés visibles sur tactile.
5. Vérifier les cibles tactiles (≥ 44 px recommandé), les menus, les modales plein écran et la lisibilité des libellés.
6. Utiliser des media queries par contenu (`@container`) quand le composant est réutilisé dans des largeurs variables.

## Règles

- Ne pas masquer du contenu ou des actions essentielles sur mobile.
- Ne pas désactiver le zoom utilisateur (`user-scalable=no`).
- Signaler tout graphique sans alternative mobile.

## Sortie attendue

```json
{
  "viewportsChecked": ["375", "768", "1024", "1440"],
  "horizontalScroll": [],
  "zoom200": "ok | issues",
  "hoverOnlyInteractions": [],
  "changes": ["graphique en conteneur scrollable", "tooltip converti en tap"]
}
```
