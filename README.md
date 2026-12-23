# Source Browser

Navigateur de développement indépendant conçu pour collaborer avec les agents IA (SA_agent, OpenCode, Claude Code, Codex, Gemini CLI, DeepSeek et tout agent compatible MCP / Agent Skills).

Installation complète, configuration des agents et dépannage : [`INSTALLATION.md`](INSTALLATION.md).

Il réunit :

- un navigateur Chromium/Electron avec onglets, navigation et Responsive Studio ;
- un inspecteur visuel (survol, sélection, multi-sélection par clic cumulatif) qui extrait HTML, CSS calculé, dimensions, parent, capture d'écran, URL et résolution pour chaque élément sélectionné ;
- une correspondance élément → fichier source (Django, React, Flutter) ;
- un serveur MCP local et un pont WebSocket pour transmettre la sélection et exécuter des outils depuis n'importe quel agent ;
- un socle de **62 compétences génériques** au standard [agentskills.io](https://agentskills.io/specification) : 12 compétences produit/base + 50 compétences dashboards, dataviz, animations, UI/UX, design systems, accessibilité et QA, avec sélection automatique selon la tâche, le mode, le framework et l'agent ;
- une édition visuelle live (aperçu CSS), l'historique SQLite local, le diff Git, l'exécution de tests et un adaptateur d'agent configurable.

## Installation depuis le terminal

Prérequis : Git, Node.js ≥ 20 et npm (Electron 35 embarque Node 22 pour `node:sqlite`).

### Installateur Git (recommandé)

```sh
git clone <url-du-depot> source-browser
cd source-browser
./scripts/install.sh
```

L’installateur clone ou met à jour le dépôt dans `~/.local/share/source-browser`, installe les dépendances, construit l’application et crée la commande `~/.local/bin/source-browser`. Ajoutez ce dossier au `PATH` s’il ne l’est pas déjà :

```sh
export PATH="$HOME/.local/bin:$PATH"
source-browser
```

Pour installer directement depuis une URL Git :

```sh
SOURCE_BROWSER_REPO=<url-du-depot> ./scripts/install.sh
```

### npm global depuis un checkout

```sh
git clone <url-du-depot> source-browser
cd source-browser
npm install
npm run build
npm install -g .
source-browser
```

### Mises à jour

Au lancement dans un terminal interactif, `source-browser` vérifie le remote Git `origin`. Si la version distante de `package.json` est plus récente, il propose la mise à jour. Le dépôt doit avoir un remote configuré et un arbre de travail propre.

```sh
source-browser check-update   # vérifier
source-browser update         # installer la dernière version Git
source-browser --no-update-check
```

Variables utiles : `SOURCE_BROWSER_SKIP_UPDATE_CHECK=1` ou `SOURCE_BROWSER_UPDATE_CHECK=0`.

Pour publier une nouvelle version :

```sh
npm run version:patch         # ou version:minor / version:major
git add package.json package-lock.json apps packages
git commit -m "chore(release): vX.Y.Z"
git tag vX.Y.Z
git push && git push --tags
```

Les versions des workspaces internes et `SERVER_INFO` du serveur MCP sont synchronisées automatiquement.

## Développement local

```sh
git clone <url-du-depot> source-browser
cd source-browser
npm install

# Valider / reconstruire / synchroniser les compétences
npm run skills:validate
npm run skills:build
npm run skills:sync

# Lancer l'application (Vite + Electron)
npm run dev

# Ou build de production puis lancement
npm run build
npm run start
```

L'URL de départ par défaut est `http://localhost:8000/`. Elle est configurable :

```sh
SOURCE_BROWSER_START_URL=http://localhost:8000/src/app \
SOURCE_BROWSER_PROJECT_ROOT=/chemin/du/projet \
npm run start
```

Un projet de démonstration est fourni dans `fixtures/demo-app/` (servir avec `python3 -m http.server 8000` depuis ce dossier).

### Raccourci bureau

Un lanceur est installé sur le bureau : `/home/minato/Bureau/source-browser.desktop`. Il exécute `scripts/launch-desktop.sh`, qui lance directement Electron (et reconstruit l'interface si `apps/desktop/dist/index.html` est absent). Le journal de lancement est écrit dans `~/.cache/source-browser-launch.log`.

## Vérification

```sh
npm test               # compétences, source mapping, MCP, Design Library, Widget Factory, stockage SQLite
npm run typecheck
npm run build
npm run smoke          # lance Electron + fixture + inspection + MCP de bout en bout
```

## Socle de compétences génériques

Emplacement canonique : `.agents/skills/<id>/SKILL.md` (format ouvert Agent Skills).

| Compétence | Rôle |
| --- | --- |
| `visual-picker-context` | Extraire le contexte DOM/CSS/dimensions/capture d'un élément sélectionné |
| `source-mapping` | Relier un élément rendu à ses fichiers sources probables |
| `design-audit` | Auditer hiérarchie, espacement, typographie, couleurs et cohérence |
| `accessibility-audit` | Auditer et corriger les problèmes WCAG/a11y |
| `visual-regression` | Comparer les captures avant/après et détecter les régressions |
| `natural-testing` | Transformer un scénario utilisateur en test automatisé et l'exécuter |
| `git-diff-review` | Examiner le diff Git et créer des points de contrôle réversibles |
| `responsive-studio` | Vérifier et corriger le rendu mobile/tablette/desktop |
| `smart-skill-selector` | Sélectionner les compétences pertinentes selon la tâche et le contexte |
| `graphify-explorer` | Explorer l'architecture et les dépendances (Graphify ou fallback) |
| `session-replay` | Enregistrer/rejouer une session d'interactions pour diagnostiquer |
| `flutter-inspector` | Inspecter les widgets Flutter via Dart VM Service / Flutter Inspector |

### 50 compétences design, dataviz, motion et QA

| # | Compétence | Rôle |
| --- | --- | --- |
| 1 | `dashboard-typology` | Qualifier le dashboard et le persona avant de coder |
| 2 | `three-tier-metric-hierarchy` | Résultat → drivers → diagnostics |
| 3 | `five-second-fz-scan` | Indicateur critique en haut à gauche, lecture F/Z en moins de 5 s |
| 4 | `number-formatting-context` | Cibles, arrondis, unités, devises, % vs points de pourcentage |
| 5 | `chart-selection-grammar` | Choisir barres, courbes, donuts, nuages de points ou tableaux |
| 6 | `recharts-tremor-charts` | Graphiques React standards thématisés par variables CSS |
| 7 | `echarts-high-volume-viz` | ECharts Canvas/WebGL pour fortes volumétries, cartes, Sankey, heatmaps |
| 8 | `visx-d3-custom-viz` | visx/D3 réservés aux visualisations propriétaires |
| 9 | `tanstack-table-server` | TanStack Table serveur, `getRowId`, index SQL, état dans l'URL |
| 10 | `virtualized-grid-freshness` | Virtualisation 2D, `keepPreviousData`, squelettes et fraîcheur |
| 11 | `gpu-animation-constraints` | `transform`/`opacity`, pas de layout thrashing ni scroll hijacking |
| 12 | `animate-curves-frequency` | Durées et courbes selon la fréquence, animations interruptibles |
| 13 | `motion-layout-transitions` | Motion `layout`, `layoutId`, `AnimatePresence` avec `key` |
| 14 | `calibrated-spring-physics` | Ressorts secs et précis, sans bounce/elastic en UI métier |
| 15 | `css-scroll-driven-animations` | `animation-timeline`, `scroll()`, `view()` hors thread principal |
| 16 | `view-transitions-api` | Transitions de vue/route natives avec fallback |
| 17 | `css-linear-spring-approximation` | Courbes CSS `linear()` pour un feeling spring sans JS |
| 18 | `reduced-motion-safety` | `prefers-reduced-motion` et `useReducedMotion` |
| 19 | `micro-interactions-delight` | Hover, toasts, validations et confirmations après stabilisation |
| 20 | `advanced-effects-webgl` | Three.js/WebGL limité aux expériences justifiées, avec replis |
| 21 | `frontend-design` | Plan visuel en 2 passes puis code React/Tailwind anti-slop |
| 22 | `impeccable-commands` | Boucle impeccable init/craft/audit/polish et détecteur |
| 23 | `ui-ux-pro-max` | Styles, palettes, polices, graphiques et stacks hors ligne |
| 24 | `taste-frontend` | Identité forte pour landing pages, portfolios et vitrines |
| 25 | `hallmark-brand-extraction` | Extraire l'ADN visuel d'une capture ou d'une URL |
| 26 | `distinctive-editorial-frontend` | Grilles CSS et compositions éditoriales à forte personnalité |
| 27 | `typeset-typography` | Hiérarchie typographique, anti-Inter/Arial, pas de titres en caps |
| 28 | `colorize-chromatic` | Neutres teintés, couleur réservée au sens, contrastes |
| 29 | `distill-layout-anti-cards` | Supprimer la card soup et les cartes imbriquées inutiles |
| 30 | `clarify-onboarding-ux-writing` | UX writing, états vides, onboarding, erreurs récupérables |
| 31 | `dtcg-tokens` | Tokens JSON W3C DTCG 2025.10 avec `$value`, `$type`, alias |
| 32 | `token-architecture-oklch` | Primitives → sémantiques → composants en OKLCH |
| 33 | `tailwind-v4-theme` | `@theme`, `@theme inline`, tokens thématisés, zéro valeur arbitraire |
| 34 | `tailwind-v4-pitfalls` | `--color-*: initial`, collisions spacing/container, tailwind-merge |
| 35 | `design-product-docs` | `DESIGN.md` / `PRODUCT.md`, voie brand ou product, anti-références |
| 36 | `agentic-design-governance` | Métadonnées composant lisibles par machine et anti-patterns |
| 37 | `figma-fidelity-implementation` | Implémenter une maquette en réutilisant composants et tokens |
| 38 | `accessible-headless-primitives` | Radix/React Aria/Base UI via `asChild` |
| 39 | `accessible-overlays-command-palette` | Backdrop, Escape, focus trap, retour du focus, `inert`, cmdk |
| 40 | `normalize-search-ux` | Normaliser les dérives, recherche, facettes, zéro résultat |
| 41 | `wcag-contrast-color` | WCAG 2.2 AA 4.5:1 / 3:1, pas de statut par la couleur seule |
| 42 | `wcag-touch-target-focus` | Cibles 24/44 px, focus visible, alternative au drag |
| 43 | `aria-dynamic-semantics` | `dialog`/`alertdialog`, `aria-live`, roving tabindex |
| 44 | `web-design-guidelines-audit` | Audit accessibilité, formulaires et navigation |
| 45 | `react-best-practices` | Waterfalls async, bundle, état paresseux, rendus |
| 46 | `complete-state-model` | Tous les états : succès, partiel, stale, offline, retry, busy… |
| 47 | `stress-test-state-machine` | Scénarios extrêmes et page de test d'états simulés |
| 48 | `responsive-adaptability` | < 768 px, zoom 200 %, pas de scroll horizontal, tooltips tactiles |
| 49 | `deterministic-audit-ci` | Gate CI sans LLM bloquant les anti-patterns mesurables |
| 50 | `ui-polish-performance` | Finition tokens, pré-agrégation, plafond de points, LCP |

### Sélection automatique

```sh
node packages/skills/bin/source-skills.mjs list
node packages/skills/bin/source-skills.mjs validate --json
node packages/skills/bin/source-skills.mjs select \
  --task "audit accessibilité contraste du bouton" \
  --mode design --framework react --agent deepseek --json
node packages/skills/bin/source-skills.mjs show accessibility-audit
```

Le manifeste généré est `packages/skills/generated/skills.index.json`.

### Adaptateurs multi-agents (`npm run skills:sync`)

- **SA_agent** : `mcp.json` déclare le serveur MCP `source-browser` au format natif SA_agent et `skills -> .agents/skills` expose les compétences. Source Browser détecte `sa-agent` dans le `PATH`, `SA_AGENT_BIN`, `SA_AGENT_DIR` ou le dossier frère `sa-agent/`.
- **OpenCode** : `.opencode/opencode.jsonc` déclare `.agents/skills` et le serveur MCP `source-browser`. OpenCode découvre aussi nativement `.agents/skills`.
- **Claude Code** : lien `.claude/skills -> ../.agents/skills` et `.mcp.json`.
- **Codex** : lien `.codex/skills -> ../.agents/skills`, `.codex/AGENTS.md` et `.codex/config.toml`.
- **DeepSeek / modèles génériques** : `packages/skills/generated/deepseek-skills-pack.md` + manifeste JSON à injecter dans le prompt système.
- **Tous** : `AGENTS.md` à la racine résume les règles communes.

## MCP et pont navigateur

- Le navigateur Electron démarre un hub WebSocket local sur `127.0.0.1:4317` (`SOURCE_BROWSER_MCP_PORT` pour changer).
- Le serveur MCP (`packages/mcp-server/bin/source-mcp.mjs`) communique en stdio JSON-RPC 2.0 et se connecte au hub.
- Outils exposés (51) : outils navigateur, inspecteur, projet, historique, git/tests, compétences, Design Library (`design_*`) et Widget Factory (`widget_list_definitions`, `widget_list_instances`, `widget_discover_actions`, `widget_create_from_description`, `widget_update_instance`, `widget_apply_instruction`, `widget_apply_effect`, `widget_remove_effect`, `widget_save_preset`, `widget_generate_code`, `widget_list_placements`, `widget_preview_placement`, `widget_commit_placement`, `widget_undo_placement`).
- La sélection (`inspect_get_selection`) expose `context` (élément principal) et `elements` (tous les éléments sélectionnés, sans base64) ; le prompt agent inclut chaque élément avec `screenshotPath`/`hasScreenshot`, et OpenCode reçoit la capture principale via `--file` (Codex via `-i`). Dans la page, chaque clic ajoute un élément à la sélection ou retire celui déjà sélectionné ; `inspect_select` avec `additive: true` fait de même par script, tandis que `inspect_clear` vide la sélection et le hub. Les commandes agents par défaut lisent le prompt depuis le fichier temporaire via `$(cat "$PROMPT_FILE")` et les extraits `probableSource` sont plafonnés pour éviter `spawn E2BIG` sur les prompts volumineux.

### Contexte unifié automatique

À chaque mission, Source Browser construit un seul contexte unifié contenant l’instruction, le mode, le projet, l’historique récent, les compétences sélectionnées avec leur contenu, les éléments inspectés, les fichiers, les modifications visuelles et le contexte Design Library. Ce contexte est écrit dans un `PROMPT_FILE` temporaire puis transmis à l’agent choisi.

Source Browser génère aussi une configuration MCP temporaire pour le serveur local `source-browser` et l’injecte automatiquement selon l’agent : `SA_AGENT_MCP_CONFIG` pour SA_agent, `OPENCODE_CONFIG_CONTENT` pour OpenCode, `--mcp-config` pour Claude Code, `CODEX_HOME` pour Codex et `GEMINI_CONFIG_DIR` pour Gemini CLI. Aucun fichier de configuration n’est requis dans le projet ciblé. Les fichiers temporaires sont supprimés à la fin de l’exécution.

Exemple de configuration MCP (générée automatiquement par `skills:sync`) :

```json
{
  "mcpServers": {
    "source-browser": {
      "command": "node",
      "args": ["/home/minato/source-browser/packages/mcp-server/bin/source-mcp.mjs"],
      "env": { "SOURCE_BROWSER_WS_URL": "ws://127.0.0.1:4317" }
    }
  }
}
```

## Architecture

```text
.
├── .agents/skills/              # 62 compétences canoniques (Agent Skills)
├── .claude/skills -> ../.agents/skills
├── .codex/skills -> ../.agents/skills
├── .opencode/opencode.jsonc
├── .mcp.json
├── AGENTS.md
├── packages/
│   ├── core/                    # constantes, modes, construction du prompt agent
│   ├── skills/                  # parsing, validation, manifeste, sélecteur, adaptateurs, CLI
│   ├── dom-inspector/           # script injecté (overlay, sélection, CSS, extraction)
│   ├── source-mapper/           # Django / React / Flutter, détection de framework
│   ├── mcp-server/              # hub WebSocket, bridge, serveur MCP stdio, outils
│   ├── design-library/          # catalogue 62 ressources, connecteurs, prompt, import local
│   ├── widget-factory/          # registre 43 widgets, moteur, codegen, placement, actions
│   └── storage/                 # SQLite local (sessions, sélections, edits, skills, messages, design, widgets)
├── apps/desktop/                # Electron + React + TypeScript + Tailwind
│   ├── electron/main.mjs        # fenêtre, IPC, hub, CDP/capture, agents, git, tests
│   ├── electron/preload.cjs
│   └── src/App.tsx              # interface 3 panneaux + panneau inférieur
├── fixtures/demo-app/           # application HTML de test
└── scripts/smoke.mjs            # test E2E Electron + sélection + style + MCP
```

## Fonctionnalités implémentées

- Interface 3 panneaux : explorateur (Pages / Fichiers / Historique), navigateur, agent IA.
- Panneau inférieur : Console, Network, DOM, Git Diff, Tests, Compétences.
- Design Library : 28 catégories, 62 ressources, sources connectées ou liens externes sans faux aperçus, favoris, collections, prompt et import local SHA-256.
- Widget Factory : 43 types / 7 familles, création par description, variantes, effets et préréglages séparés des actions, code HTML/CSS/JS, React, Tailwind et Flutter, prévisualisation DOM, intégration durable HTML/template avec marqueurs et empreinte, rechargement, vérification de présence et annulation ciblée ; cibles répétées avec portée explicite et clé stable ; actions métier « À connecter » sans API inventée.
- Modes : Browse, Inspect, Edit, AI Edit, Design, Test, Debug, Compare, Flutter (UI).
- Inspecteur : survol, clic, multi-sélection cumulative (clic pour ajouter/retirer), liste des éléments sélectionnés dans le panneau Agent, envoi de tous les éléments à l'agent (prompt + MCP), capture d'écran de l'élément principal, extraction CSS/DOM, sélection par script, effacement global.
- Source mapping : Django, React, Flutter (heuristiques), Graphify (fallback exploration).
- Édition visuelle live (hauteur, largeur, padding, rayon, couleurs) avec historique SQLite.
- Responsive Studio : presets Desktop / Tablette / Mobile.
- Agent : adaptateur CLI configurable pour SA_agent, OpenCode, Claude Code, Codex, Gemini CLI, DeepSeek et mode générique (prompt). Délai maximal par défaut : 30 min, surchargeable via `SOURCE_BROWSER_AGENT_TIMEOUT_MS` ou `settings.agentTimeoutMs` / `settings.agentTimeouts[agent]`. SA_agent reçoit le prompt via `-prompt-file`, ses modèles configurables et le serveur MCP Source Browser. Détection des binaires via le `PATH` utilisateur (dossiers `~/.opencode/bin`, `~/.npm-global/bin`, `~/.local/bin`, etc.) même quand l’application est lancée depuis le raccourci bureau.
- Sécurité locale : bind `127.0.0.1`, contexte Electron isolé, pas de secrets dans les contextes stockés.
- 50 compétences design/dataviz/motion/design-system/accessibilité/QA conformes au standard Agent Skills, sélectionnables par tâche, mode, framework et agent.
- Raccourci bureau : `/home/minato/Bureau/source-browser.desktop` (script `scripts/launch-desktop.sh`).
- Installation terminal, versionnement Git et vérification de mise à jour interactive (`source-browser`, `scripts/install.sh`, `scripts/version.mjs`).
- Licence open source MIT (`LICENSE`).

## Étapes suivantes prévues

- Flutter Inspector réel via Dart VM Service (WebSocket) dans Electron.
- Moteur de régression visuelle par pixels et tests naturels Playwright intégrés.
- Session Replay (enregistrement/rejeu d'événements) et Graphify natif.
- Éditeur Monaco et application des modifications directement dans les fichiers sources (au-delà de l'intégration ciblée Widget Factory HTML/templates).
- Packaging binaire Electron Linux/Windows/macOS (`electron-builder`) en complément de l’installation terminal.

## Licence

MIT — voir [`LICENSE`](LICENSE).
