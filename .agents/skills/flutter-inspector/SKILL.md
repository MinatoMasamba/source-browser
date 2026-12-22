---
name: flutter-inspector
description: Inspecte les widgets d'une application Flutter via Flutter Inspector et le Dart VM Service (et non le DOM), identifie le widget et le fichier Dart responsables, et modifie le code Flutter de façon ciblée. À utiliser pour toute interface Flutter native.
license: MIT
compatibility: Nécessite une application Flutter en mode debug, le Dart VM Service et Flutter DevTools/Inspector. Ne remplace pas l'inspection DOM d'une WebView.
metadata:
  author: source-browser
  version: "1.0.0"
  category: flutter
  tags: "flutter, widget, dart, vm service, inspecteur, devtools, mobile, natif"
  triggers: "widget flutter, inspecteur flutter, dart vm service, application flutter, écran flutter, flutter inspector"
  modes: "flutter,inspect,ai-edit,debug"
  agents: "opencode,claude-code,codex,deepseek,generic"
---

# Inspection Flutter

## Objectif

Retrouver le widget, la clé, les contraintes et le fichier Dart responsable d'un élément d'interface Flutter, puis guider une modification ciblée compatible avec l'architecture Flutter du projet.

## Quand utiliser cette compétence

- L'application cible est une application Flutter native (ou un rendu Flutter qui n'expose pas de DOM).
- L'utilisateur sélectionne un widget ou décrit un élément d'un écran Flutter.
- Le mode Source Browser est `Flutter`.

## Entrées attendues

- URL du Dart VM Service (ex. `ws://127.0.0.1:8181/ws`) ou session DevTools active.
- Identifiant du widget sélectionné, ou description visuelle/arbre de widgets.
- Code source Flutter (`pubspec.yaml`, `lib/**/*.dart`).

## Procédure

1. Vérifier que l'application tourne en mode debug avec le Dart VM Service activé (Flutter Inspector n'est pas disponible en release).
2. Se connecter au VM Service (WebSocket) et utiliser les extensions Flutter Inspector :
   - récupérer l'arbre de widgets ;
   - identifier le widget sélectionné via son `valueId`/diagnostic node ;
   - lire la création location (fichier, ligne, colonne) si fournie.
3. Si la création location n'est pas disponible, chercher dans `lib/**/*.dart` les clés (`Key`), textes, classes de widgets et remonter le widget parent.
4. Relever les propriétés utiles : type de widget, contraintes, taille rendue, thème (`Theme.of(context)`), `MediaQuery`, états.
5. Ne jamais confondre l'inspection DOM (WebView) avec un widget Flutter natif : si l'interface est une WebView, utiliser `visual-picker-context`.
6. Proposer une modification Flutter idiomatique : widget dédié, `const` quand possible, `ThemeData`/tokens, pas de `setState` inutile.
7. Vérifier avec `flutter analyze` et les tests/widget tests pertinents ; proposer `flutter test` pour le widget modifié.
8. Signaler les limites : hot reload non exécuté, VM Service inaccessible, version de Flutter.

## Règles

- Ne pas dépendre d'un sélecteur CSS ni d'un screenshot DOM pour identifier un widget Flutter.
- Ne pas modifier la logique métier pour corriger un problème de layout.
- Respecter l'accessibilité Flutter (`Semantics`, `tooltip`, cibles tactiles).
- Ne pas exposer de secrets ni désactiver les vérifications de sécurité du VM Service sur un réseau public.
- Ne pas prétendre avoir inspecté un widget si la connexion VM Service n'a pas pu être établie.

## Sortie attendue

```json
{
  "connected": true,
  "vmService": "ws://127.0.0.1:8181/ws",
  "widget": {
    "type": "ElevatedButton",
    "key": null,
    "source": { "file": "lib/screens/payment_screen.dart", "line": 42, "column": 13 },
    "constraints": "BoxConstraints(0<=w<=360, h=48)",
    "size": { "width": 180, "height": 48 }
  },
  "proposedFile": "lib/screens/payment_screen.dart",
  "checks": ["flutter analyze", "flutter test"],
  "notes": []
}
```

## Compatibilité multi-agents

Utiliser les outils disponibles pour appeler le Dart VM Service/Flutter Inspector (MCP, DevTools, script Dart/Node). En l'absence de connexion, s'appuyer sur le code et la description fournie, et marquer l'inspection comme non réalisée.
