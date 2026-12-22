---
name: accessibility-audit
description: Détecte et corrige les problèmes d'accessibilité d'une interface web selon WCAG (contrastes, alternatives textuelles, labels, rôles ARIA, navigation clavier, focus, hiérarchie de titres, formulaires). À utiliser pour un audit d'accessibilité ou avant de livrer un composant.
license: MIT
compatibility: Compatible avec tout agent Agent Skills. Peut utiliser axe-core, l'API Accessibility de CDP, ou le HTML/CSS fourni.
metadata:
  author: source-browser
  version: "1.0.0"
  category: accessibilite
  tags: "accessibilité, a11y, wcag, contraste, aria, clavier, focus, lecteur d'écran, labels"
  triggers: "audit accessibilité, a11y, wcag, contraste insuffisant, aria, navigation clavier, accessibility audit"
  modes: "design,inspect,ai-edit,test"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Audit d'accessibilité

## Objectif

Identifier les barrières d'accessibilité dans le périmètre sélectionné et fournir des corrections précises, vérifiables et conformes aux WCAG 2.2 niveau AA lorsque possible.

## Quand utiliser cette compétence

- Demande explicite d'audit d'accessibilité ou de conformité WCAG.
- Un composant interactif (bouton, formulaire, modale, menu) est créé ou modifié.
- Un problème de clavier, de focus, de contraste ou de lecteur d'écran est signalé.

## Entrées attendues

- HTML et contexte visuel de l'élément ou de l'écran.
- Styles calculés (notamment `color`, `background-color`, tailles de police).
- Si disponible : résultat axe-core, arbre d'accessibilité, captures.

## Procédure

1. Vérifier la sémantique : balises natives (`button`, `a`, `label`, `h1..h6`, `main`, `nav`) plutôt que des `div` cliquables.
2. Vérifier les alternatives : `alt` des images, `aria-label`/texte des boutons icônes, noms accessibles des champs.
3. Vérifier les formulaires : association `label`/`for`, messages d'erreur reliés (`aria-describedby`), `required`, autocomplete.
4. Vérifier le contraste texte/fond (4.5:1 texte normal, 3:1 grand texte et composants UI) à partir des couleurs calculées.
5. Vérifier la navigation clavier et le focus visible : ordre logique, piège de focus dans les modales, retour du focus.
6. Vérifier les rôles et états ARIA : ne pas surcharger, `aria-expanded`, `aria-hidden`, `aria-live` pour messages dynamiques.
7. Vérifier la hiérarchie des titres et la structure de landmarks.
8. Vérifier le zoom/texte agrandi et le responsive (relayer vers `responsive-studio` si nécessaire).
9. Classer chaque constat : `critique`, `grave`, `modéré`, `mineur` avec critère WCAG associé.
10. Proposer un correctif concret et un test de vérification manuel ou automatisé.

## Règles

- Ne jamais supprimer un attribut ARIA sans vérifier son utilité.
- Ne pas corriger un contraste par une valeur non conforme au thème sans le signaler.
- Ne pas modifier le comportement fonctionnel ; limiter les changements au périmètre.
- Signaler si un test nécessite un lecteur d'écran réel ou un outil externe non disponible.
- Ne pas prétendre à une conformité complète si l'audit est partiel.

## Sortie attendue

```json
{
  "scope": "formulaire de paiement",
  "level": "WCAG 2.2 AA (partiel)",
  "issues": [
    {
      "severity": "grave",
      "wcag": "1.4.3 Contrast",
      "element": "button.pay",
      "observation": "contraste texte/fond 3.1:1",
      "fix": "passer le texte à #ffffff sur #1d4ed8 (5.9:1)"
    }
  ],
  "passed": ["labels associés", "focus visible"],
  "manualTests": ["parcours clavier Tab/Entrée", "lecteur d'écran"]
}
```

## Compatibilité multi-agents

Utiliser axe-core/Playwright/Lighthouse si disponibles, sinon l'API Accessibility de CDP ou l'analyse du HTML/CSS. Rester neutre vis-à-vis des noms d'outils et signaler les vérifications non réalisées.
