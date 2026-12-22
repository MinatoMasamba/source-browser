# Recette Agent Engine — SA_agent dans Source Browser

**Date :** 22 décembre 2026  
**Périmètre :** fidélité du parcours Agent Engine SA_agent → Source Browser → MCP → Fast Check, selon la grille pondérée de l’audit design.  
**Résultat : 97 / 100 (97 %)** — seuil strictement supérieur à 95 % atteint, avec une réserve explicitement identifiée sur la revue visuelle par un modèle vision réel.

## Grille pondérée

| Domaine | Pondération | Points obtenus | Preuve exécutée |
|---|---:|---:|---|
| Découverte et connexion aux outils | 10 | 10 | `agentList` détecte `sa-agent` ; 52 outils MCP exposés ; connexion MCP réelle de SA_agent et appels aboutis. |
| Inspection et compréhension du contexte | 15 | 15 | `inspect_get_selection`, `browser_evaluate`, `browser_get_dom`, `browser_console`, `project_explore`, `source_find` ; sélection et contexte élément transmis dans le prompt. |
| Design Library et compétences | 15 | 15 | `design_sources`, `design_search`, `design_get`, `design_prompt`, `skills_load`, `skills_select` et sélection automatique de compétences. |
| Widget Factory et prototypage | 15 | 15 | `widget_list_definitions`, `widget_create_from_description`, `widget_generate_code`, `widget_preview_placement`, `widget_commit_placement`, `widget_undo_placement`, `widget_list_instances`, `widget_list_placements`. |
| Modification des sources | 10 | 10 | `ecrire_fichier` sur un fichier de thème et commit de widget sur `index.html` ; restauration exacte après undo vérifiée. |
| Vérification visuelle et responsive | 20 | 17 | Captures avant/après, `browser_set_viewport` 390/768/1440, `browser_evaluate` sans débordement détecté, `inspect_apply_style`, `browser_soft_refresh`, `browser_console`. **Réserve de 3 points :** pas de revue sémantique par un modèle vision réel durant ce test. |
| Tests et autocorrection | 10 | 10 | `tests_run` avec code 0 ; Fast Check déclenché sur écriture ; détection d’erreur réelle, correction et arrêt des corrections sans progrès couverts par les tests Go. |
| Permissions et traçabilité | 5 | 5 | Liste d’autorisations MCP explicite sans joker sur `tests_run` ou commandes arbitraires ; refus des commandes libres ; refus explicite prioritaire ; événements JSONL `tool_start`/`tool_finish` interprétés dans la transcript. |
| **Total** | **100** | **97** | **97 %** |

## Test de bout en bout exécuté

Commande :

```bash
cd /home/minato/source-browser
SMOKE_SA_AGENT=1 SA_AGENT_BIN=/home/minato/.local/bin/sa-agent npm run smoke
```

Le test lance Electron, le vrai binaire SA_agent, le serveur MCP Source Browser et une API de modèle locale simulée sur `localhost`. Il ne nécessite aucune clé externe. Il exécute 34 requêtes successives avec appels réels aux outils MCP, puis vérifie :

- la détection de SA_agent et le modèle sélectionné ;
- la transmission de l’élément inspecté dans le prompt ;
- l’exécution d’outils navigateur, Design Library, compétences, Widget Factory, workspace et Git ;
- le retour de `browser_set_viewport` mobile à 390 px et l’absence de débordement horizontal ;
- la présence effective de l’outil MCP dans SA_agent et les événements de trace `-events` ;
- la prévisualisation, le commit puis l’undo d’un widget avec restauration du fichier ;
- une écriture `theme.json` et le Fast Check `internal:json {file} : ok` transmis au modèle suivant.

## Autres suites

| Suite | Résultat |
|---|---|
| Tests Go SA_agent | ✅ |
| Tests Source Browser (`npm test`) | ✅ 54 tests |
| Typecheck TypeScript | ✅ |
| Build Vite/Electron | ✅ |
| Smoke standard Source Browser | ✅ |
| Smoke SA_agent complet | ✅ 34 requêtes, 52 outils MCP exposés |

## Limites restantes

1. **Revue visuelle sémantique** : les captures et contrôles responsives déterministes sont validés, mais l’analyse réelle des captures par un modèle vision n’a pas été exécutée dans ce smoke.
2. **Outils périphériques non exercés dans ce scénario SA_agent** : navigation interactive (`browser_click`, `browser_type`, `browser_navigate`), favoris/collections Design Library, certains effets/préréglages Widget Factory et `history_list` restent couverts par les tests de package mais pas tous par un appel SA_agent dans cette recette.

Ces limites expliquent les 3 points retirés. La score porte sur la fidélité fonctionnelle à la grille Agent Engine ; il ne constitue pas une certification exhaustive de chacun des 52 outils dans toutes les combinaisons possibles.
