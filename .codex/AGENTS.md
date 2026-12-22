# Source Browser — instructions agents

Ce dépôt contient un socle de compétences génériques compatible avec SA_agent, OpenCode, Claude Code, Codex, DeepSeek et tout agent respectant la spécification Agent Skills (https://agentskills.io/specification).

## Emplacement canonique

- Compétences : `.agents/skills/<id>/SKILL.md`
- Manifeste : `packages/skills/generated/skills.index.json`
- Sélection automatique : `npx source-skills select --task "..." --mode inspect --framework react`

## Règles multi-agents

1. Charger d'abord les métadonnées du manifeste, puis le `SKILL.md` des seules compétences pertinentes.
2. Ne pas dépendre du nom d'un outil propre à un agent : utiliser l'équivalent disponible.
3. Les compétences d'audit et de lecture ne modifient jamais le projet.
4. Après une modification de fichiers, charger `git-diff-review` et une compétence de vérification.
5. Ne jamais committer, pousser ou exposer de secrets sans demande explicite.

## Compétences disponibles (62)

| Compétence | Catégorie | Description |
| --- | --- | --- |
| `accessibility-audit` | accessibilite | Détecte et corrige les problèmes d'accessibilité d'une interface web selon WCAG (contrastes, alternatives textuelles, la… |
| `accessible-headless-primitives` | components | S'appuie sur des primitives headless accessibles (Radix UI, React Aria, Base UI, shadcn/ui) pour les comportements compl… |
| `accessible-overlays-command-palette` | components | Gère les overlays et palettes de commandes (modales, cmdk, Base UI) avec clic backdrop, touche Escape, piège de focus, r… |
| `advanced-effects-webgl` | animation | Encadre les effets avancés (shaders, scènes Three.js/WebGL, parallaxes multicouches) pour les limiter aux expériences ex… |
| `agentic-design-governance` | design-system | Documente chaque composant avec des métadonnées lisibles par machine (props, variantes, états, usages, anti-patterns) po… |
| `animate-curves-frequency` | animation | Choisit la courbe d'accélération et la durée d'une animation selon la fréquence d'interaction, autorise l'interruption e… |
| `aria-dynamic-semantics` | accessibility | Applique les rôles et attributs ARIA dynamiques : role dialog/alertdialog avec aria-modal, aria-live pour les toasts, or… |
| `calibrated-spring-physics` | animation | Calibre la physique de ressort (stiffness et damping) pour des réactions sèches et précises sans rebond, et proscrit les… |
| `chart-selection-grammar` | dataviz | Choisit le type de graphique adapté à l'intention de comparaison : barres pour les catégories, courbes pour les tendance… |
| `clarify-onboarding-ux-writing` | ux-writing | Rédige l'interface du point de vue de l'utilisateur final (zéro jargon de prompt), soigne les états vides, le premier la… |
| `colorize-chromatic` | design | Maîtrise chromatique : rester neutre par défaut, réserver la couleur au sens (alerte, cible, action), teinter les noirs … |
| `complete-state-model` | ux | Implémente tous les états d'un composant ou d'une vue : succès, succès partiel, donnée obsolète, hors-ligne, retry, erre… |
| `css-linear-spring-approximation` | animation | Génère des courbes CSS linear() pour approximer un ressort ou une animation M3 Expressive sans runtime JavaScript sur le… |
| `css-scroll-driven-animations` | animation | Déporte les animations liées au scroll hors du thread principal avec CSS animation-timeline, scroll() et view(). À utili… |
| `dashboard-typology` | dashboard | Qualifie un tableau de bord avant tout code (opérationnel, analytique, stratégique ou tactique) et aligne la profondeur … |
| `design-audit` | design | Analyse la qualité visuelle et la cohérence d'une interface (hiérarchie, espacement, typographie, couleurs, contraste, a… |
| `design-product-docs` | design-system | Génère et maintient DESIGN.md et PRODUCT.md portables (format Google Stitch) précisant la voie brand ou product, les ant… |
| `deterministic-audit-ci` | qa | Exécute un audit déterministe sans LLM en intégration continue (ex. npx impeccable detect src/) pour bloquer contrastes … |
| `distill-layout-anti-cards` | design | Lutte contre la « card soup » : retire bordures et fonds superflus quand l'espace blanc suffit, et interdit l'imbricatio… |
| `distinctive-editorial-frontend` | design | Compose des mises en page éditoriales à forte personnalité (grilles CSS, typographie expressive, arrière-plans superposé… |
| `dtcg-tokens` | design-system | Structure les tokens de design en JSON W3C DTCG 2025.10 avec $value, $type, $description et alias {palette.x.y}. À utili… |
| `echarts-high-volume-viz` | dataviz | Utilise Apache ECharts (Canvas/WebGL, chargement progressif) pour les visualisations à forte volumétrie, cartes géograph… |
| `figma-fidelity-implementation` | design | Convertit une maquette Figma ou une image en interface en réutilisant strictement les composants et tokens existants ava… |
| `five-second-fz-scan` | dashboard | Applique le test des 5 secondes et la lecture en F/Z aux tableaux de bord : indicateur critique en haut à gauche, vue pr… |
| `flutter-inspector` | flutter | Inspecte les widgets d'une application Flutter via Flutter Inspector et le Dart VM Service (et non le DOM), identifie le… |
| `frontend-design` | design | Base de direction visuelle en deux passes : plan de design compact (4–6 hex nommés, rôles typographiques, principes) pui… |
| `git-diff-review` | git | Inspecte les modifications en cours (git diff/status), vérifie qu'elles sont minimales et cohérentes, crée des points de… |
| `gpu-animation-constraints` | animation | Encadre les animations web pour préserver les performances GPU : privilégier transform et opacity, éviter les recalculs … |
| `graphify-explorer` | architecture | Explore l'architecture d'un projet et les dépendances entre fichiers, composants, routes et assets pour évaluer l'impact… |
| `hallmark-brand-extraction` | design | Extrait l'ADN visuel d'une capture d'écran ou d'une URL existante (palette, typographie, rythme, composants, ton) pour a… |
| `impeccable-commands` | design | Pilote une passe de design et de critique avec le pack impeccable (init, craft, audit, polish, bolder, quieter, live) et… |
| `micro-interactions-delight` | animation | Ajoute de la finesse aux états hover, toasts, validations et confirmations uniquement après stabilisation de la mise en … |
| `motion-layout-transitions` | animation | Utilise Motion (motion/react, ex-framer-motion) pour les transitions de layout : props layout et layoutId pour les éléme… |
| `natural-testing` | tests | Convertit un scénario utilisateur en langage naturel en test automatisé exécutable (Playwright ou équivalent), l'exécute… |
| `normalize-search-ux` | ux | Réaligne les espacements, rayons et tailles qui ont dérivé entre sessions et structure l'autocomplétion, les filtres à f… |
| `number-formatting-context` | dashboard | Formate et contextualise les nombres d'une interface : cible ou période précédente, arrondi des grands montants, unités,… |
| `react-best-practices` | react | Applique plus de 40 règles React classées par impact (8 catégories) : éliminer les waterfalls async, réduire le bundle c… |
| `recharts-tremor-charts` | dataviz | Implémente des graphiques React standards et des dashboards SaaS avec Recharts, shadcn/ui charts et Tremor, thématisés p… |
| `reduced-motion-safety` | accessibility | Respecte WCAG 2.2 et la préférence prefers-reduced-motion en enveloppant chaque animation CSS et en utilisant useReduced… |
| `responsive-adaptability` | accessibility | Vérifie l'adaptativité et le responsive : largeurs représentatives (< 768 px empilé sans scroll horizontal), zoom texte … |
| `responsive-studio` | responsive | Vérifie et corrige le rendu d'une interface sur différentes tailles d'écran (mobile, tablette, ordinateur) : débordement… |
| `session-replay` | diagnostic | Enregistre puis rejoue une session d'interactions utilisateur dans une interface (clics, saisies, navigation, redimensio… |
| `smart-skill-selector` | orchestration | Sélectionne automatiquement les compétences pertinentes parmi les compétences installées du projet en fonction de l'inst… |
| `source-mapping` | navigation-code | Identifie les fichiers sources probables responsables d'un élément rendu dans une interface (templates Django, composant… |
| `stress-test-state-machine` | qa | Rend le composant cible sur une page temporaire pour le soumettre à des scénarios extrêmes (break) et visualise chaque é… |
| `tailwind-v4-pitfalls` | design-system | Évite les pièges Tailwind v4 : neutraliser la palette par défaut avec --color-*: initial, préfixer les espacements pour … |
| `tailwind-v4-theme` | design-system | Projette les tokens dans Tailwind CSS v4 avec @theme, :root et @theme inline pour les tokens sémantiques thématisés, et … |
| `tanstack-table-server` | dataviz | Configure TanStack Table v8 pour de gros jeux de données en mode serveur : manualPagination, manualSorting, manualFilter… |
| `taste-frontend` | design | Réserve la direction artistique forte (design-taste-frontend) aux landing pages, portfolios et sites vitrines, et la déc… |
| `three-tier-metric-hierarchy` | dashboard | Organise un dashboard selon la méthode 3-tier metric hierarchy : bandeau KPI de résultat en haut, drivers explicatifs au… |
| `token-architecture-oklch` | design-system | Sépare les tokens en trois couches Primitives → Sémantiques → Composants et définit les couleurs en OKLCH pour conserver… |
| `typeset-typography` | design | Applique une discipline typographique : bannir les polices sur-utilisées (Inter, Arial), établir une hiérarchie nette, é… |
| `ui-polish-performance` | performance | Effectue une passe finale de finition et de performance UI : corriger les écarts aux tokens jusqu'à zéro alerte, pré-agr… |
| `ui-ux-pro-max` | design | Exploite une base hors ligne de styles, palettes, paires de polices, types de graphiques et stacks (React, Next.js, Vue,… |
| `view-transitions-api` | animation | Utilise l'API native View Transitions pour des changements de vue ou de route fluides, en réservant Motion aux gestes co… |
| `virtualized-grid-freshness` | dataviz | Virtualise lignes et colonnes d'une grille massive avec TanStack Virtual (100k × 50 cellules), gère la fraîcheur des don… |
| `visual-picker-context` | inspection | Extrait et normalise le contexte visuel et technique d'un élément sélectionné dans une interface web (HTML, CSS calculé,… |
| `visual-regression` | qualite | Capture, compare et valide des captures d'écran avant/après pour détecter des régressions graphiques. Gère les seuils de… |
| `visx-d3-custom-viz` | dataviz | Réserve visx et D3.js aux visualisations propriétaires nécessitant un contrôle fin du DOM/SVG, sans réécrire les graphiq… |
| `wcag-contrast-color` | accessibility | Applique WCAG 2.2 AA pour les contrastes et la couleur : ratio ≥ 4.5:1 pour le texte normal, ≥ 3:1 pour le texte large e… |
| `wcag-touch-target-focus` | accessibility | Applique WCAG 2.2 pour les cibles tactiles, le focus et le glisser-déposer : cible minimale de 24 × 24 px CSS (44 px rec… |
| `web-design-guidelines-audit` | accessibility | Audite systématiquement le code UI généré face aux Web Interface Guidelines (accessibilité, UX, ergonomie des formulaire… |
