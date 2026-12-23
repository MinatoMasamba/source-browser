# Installation de Source Browser

Source Browser est une application desktop Electron (React + Vite) accompagnée de paquets Node.js, d’un serveur MCP local, d’un pont WebSocket et de 62 compétences Agent Skills. Ce guide couvre l’installation complète, la configuration des agents et le diagnostic.

## 1. Prérequis

- **Linux, macOS ou Windows** (l’installation ci-dessous cible principalement Linux).
- **Node.js ≥ 20** et **npm**.
- **Git**.
- Un navigateur Chromium/Electron fonctionnel pour l’interface (Electron est installé par npm).
- Pour les agents CLI, installez ceux que vous souhaitez utiliser :
  - **SA_agent** : binaire `sa-agent` dans le `PATH` ou `SA_AGENT_BIN`.
  - **OpenCode** : binaire `opencode` (souvent `~/.opencode/bin/opencode`).
  - **Claude Code**, **Codex**, **Gemini CLI**, **DeepSeek** : binaires correspondants dans le `PATH`.
- Optionnel pour SA_agent : **Chrome/Chromium** pour les vérifications visuelles et **bubblewrap (`bwrap`)** pour le mode isolé.

## 2. Installation rapide

```bash
git clone git@github.com:MinatoMasamba/source-browser.git
cd source-browser
./scripts/install.sh
```

L’installateur :

- installe ou met à jour le dépôt dans `~/.local/share/source-browser` ;
- installe les dépendances npm ;
- construit l’application Electron ;
- crée la commande `~/.local/bin/source-browser` ;
- installe le lanceur bureau si disponible.

Ajoutez ensuite le dossier au `PATH` si nécessaire :

```bash
export PATH="$HOME/.local/bin:$PATH"
source-browser
```

Installation directe depuis une URL Git :

```bash
SOURCE_BROWSER_REPO=git@github.com:MinatoMasamba/source-browser.git ./scripts/install.sh
```

## 3. Installation manuelle depuis un checkout

```bash
cd source-browser
npm install
npm run build
npm install -g .
source-browser
```

Pour le développement :

```bash
npm run dev
# ou
npm run build && npm run start
```

## 4. Vérification de l’installation

```bash
npm run typecheck
npm test
npm run skills:validate
npm run build
npm run smoke
```

- `npm test` exécute les tests Node.js (core, Design Library, skills, source-mapper, MCP, stockage SQLite, Widget Factory, scripts).
- `npm run smoke` lance Electron, une application de démonstration et le serveur MCP de bout en bout.
- Les tests Go de SA_agent sont séparés : dans `sa-agent/`, exécuter `go vet ./...` et `go test ./...`.

## 5. Premier lancement

```bash
source-browser
```

Options utiles :

```bash
SOURCE_BROWSER_START_URL=http://localhost:8000/ source-browser
SOURCE_BROWSER_PROJECT_ROOT=/chemin/du/projet source-browser
```

- `SOURCE_BROWSER_START_URL` : URL ouverte au démarrage (par défaut `http://localhost:8000/`).
- `SOURCE_BROWSER_PROJECT_ROOT` : dossier du projet analysé.
- `SOURCE_BROWSER_MCP_PORT` : port du hub WebSocket MCP (par défaut `4317`, bind `127.0.0.1`).
- `SOURCE_BROWSER_GEMINI_DISCOVERY` / `SA_AGENT_GEMINI_DISCOVERY` : désactiver la découverte distante avec `0`.

Un projet de démonstration est fourni :

```bash
cd fixtures/demo-app
python3 -m http.server 8000
# puis Source Browser → http://localhost:8000/
```

## 6. Agents : détection automatique

Aucune configuration manuelle n’est requise si le binaire de l’agent est installé dans le `PATH` ou dans un dossier utilisateur connu (`~/.opencode/bin`, `~/.npm-global/bin`, `~/.local/bin`, `~/.claude/local`, `~/.bun/bin`, `~/.cargo/bin`, `~/.local/share/pnpm`, `~/bin`).

- **SA_agent** est aussi détecté via `SA_AGENT_BIN`, `SA_AGENT_DIR`, le binaire `sa-agent` voisin, ou `~/.local/bin/sa-agent`. Pour compiler SA_agent depuis ses sources : `go build -o sa-agent .`, puis placer le binaire dans le `PATH` ou définir `SA_AGENT_BIN`.
- **OpenCode**, **Claude Code**, **Codex**, **Gemini CLI**, **DeepSeek** sont détectés par leur nom de commande.
- Le mode **Générique (prompt)** est toujours disponible et permet de visualiser le prompt construit.

Surcharges optionnelles dans `settings.json` (profil utilisateur Source Browser) :

```json
{
  "agent": "sa-agent",
  "agentCommands": {
    "opencode": "opencode run --format json --agent build \"$(cat \"$PROMPT_FILE\")\""
  },
  "agentModels": {},
  "agentTimeouts": {},
  "agentMaxSteps": 80
}
```

### Clés API des agents

Les clés API ne sont **jamais** stockées dans le dépôt Source Browser. Elles restent dans la configuration propre à chaque agent :

- SA_agent : `agent.json` / `secrets.enc` dans son dossier de configuration, ou variables `AGENT_API_KEY`, `GROQ_API_KEY`, `GEMINI_API_KEY`, etc. ;
- OpenCode : `opencode auth` / `~/.config/opencode` ;
- Claude Code, Codex, Gemini CLI, DeepSeek : leur configuration utilisateur habituelle.

## 7. Contexte unifié envoyé aux agents

À chaque demande, Source Browser construit un contexte unique et le transmet à l’agent :

- instruction utilisateur, mode, projet courant ;
- historique récent de la session ;
- compétences sélectionnées automatiquement ou manuellement, avec leur contenu `SKILL.md` ;
- élément(s) inspecté(s), fichiers joints, modifications visuelles ;
- contexte Design Library (injecté sans être affiché dans l’interface) ;
- liste des outils MCP Source Browser.

Le prompt est écrit dans un fichier temporaire référencé par `PROMPT_FILE` (et `PROMPT` si sa taille est inférieure à 60 Ko). Les fichiers runtime sont supprimés après l’exécution.

### Configuration MCP automatique

Source Browser démarre son hub MCP local et génère une configuration temporaire du serveur `source-browser` pour l’agent choisi :

- **SA_agent** : `SA_AGENT_MCP_CONFIG` / `SOURCE_BROWSER_MCP_CONFIG` ;
- **OpenCode** : `OPENCODE_CONFIG_CONTENT` ;
- **Claude Code** : `--mcp-config` ;
- **Codex** : `CODEX_HOME` temporaire avec `config.toml` ;
- **Gemini CLI** : `GEMINI_CONFIG_DIR` temporaire avec `settings.json`.

Le projet ciblé n’a donc pas besoin de contenir `mcp.json`, `.mcp.json` ou `.opencode/opencode.jsonc`. Si ces fichiers existent déjà, les serveurs MCP existants sont conservés et `source-browser` est fusionné pour SA_agent.

Outils MCP disponibles (plus de 50) : navigateur et inspecteur, DOM/CSS, captures, Responsive Studio, navigation/évaluation JS, console, tests, diff Git, historique, compétences, Design Library et Widget Factory.

## 8. Compétences (Agent Skills)

Les compétences canoniques sont dans `.agents/skills/<id>/SKILL.md`. Elles sont également exposées par :

```bash
npm run skills:validate
npm run skills:build
npm run skills:sync
npm run skills:select -- --task "audit accessibilité contraste" --mode design --json
```

`skills:sync` met à jour le manifeste et les adaptateurs multi-agents (`.claude/skills`, `.codex/skills`, `.mcp.json`, `mcp.json`, `.opencode/opencode.jsonc`). Dans Source Browser, les compétences sélectionnées sont en plus injectées directement dans le prompt de l’agent, avec leur contenu, ce qui évite toute dépendance à une configuration locale.

## 9. Fonctionnalités du navigateur et des outils

- Navigateur intégré Electron avec onglets, navigation, retour/avant, rechargement et Responsive Studio.
- Inspecteur visuel : survol, sélection, multi-sélection cumulative, extraction HTML/CSS calculé/dimensions/parent/capture.
- Édition visuelle live avec historique SQLite et envoi des changements à l’agent.
- Console, Network, DOM, Git Diff, Tests, Compétences dans le panneau inférieur.
- Design Library : catalogue local, favoris, collections, prompts, import local SHA-256.
- Widget Factory : 43 types de widgets, variantes, effets, aperçu DOM, génération HTML/CSS/JS, React, Tailwind et Flutter, intégration et annulation vérifiées.
- Clone Studio : référence URL/image/ZIP/Figma/HTML, comparaison côte à côte, overlay, diff, versions, phases de reconstruction.
- Sessions agent persistantes, file d’attente de messages pendant une génération, reprise de contexte, erreurs API visibles, ouverture automatique de l’aperçu pendant le travail.
- Captures enregistrées dans `.agent-cache/screenshots/` du projet ciblé pour rester accessibles aux agents.

## 10. Permissions et sécurité

- Le hub MCP écoute uniquement sur `127.0.0.1`.
- Les agents ne doivent pas écrire dans `/tmp` ni hors du projet ciblé ; les ressources et fichiers de travail vont dans `assets/` ou `.agent-cache/`.
- SA_agent possède ses propres modes : `supervised`, `read-only`, `isolated` (nécessite `bwrap`).
- Aucune clé API ni secret n’est commité dans le dépôt.
- Les permissions fines des agents restent gérées par leurs CLI respectifs ; évitez les règles `external_directory: "allow"` globales.

## 11. Mises à jour

```bash
source-browser check-update
source-browser update
```

Variables : `SOURCE_BROWSER_SKIP_UPDATE_CHECK=1` ou `SOURCE_BROWSER_UPDATE_CHECK=0`.

## 12. Dépannage

### Un agent n’apparaît pas

Vérifiez que son binaire est exécutable et dans le `PATH` :

```bash
which sa-agent opencode claude codex gemini deepseek
```

Pour SA_agent, définissez éventuellement `SA_AGENT_BIN=/chemin/sa-agent` puis redémarrez Source Browser.

### La liste des modèles est vide

- Vérifiez que l’agent est installé et que ses clés API sont configurées.
- SA_agent : `sa-agent -quiet -models-json` doit renvoyer un JSON avec `models`.
- OpenCode : `opencode models` doit fonctionner.

### Les outils MCP ne répondent pas

- Vérifiez que le port `4317` n’est pas occupé par une autre instance : `ss -ltnp | grep 4317`.
- Redémarrez Source Browser pour recréer le hub.
- `SOURCE_BROWSER_MCP_PORT=4318 source-browser` permet de changer de port.

### Erreur `external_directory` dans OpenCode

L’agent tente d’écrire hors du projet (souvent `/tmp`). Téléchargez les ressources directement dans `assets/` du projet ciblé, ou dans `.agent-cache/`, sans élargir `external_directory: "allow"`.

### Capture ou lecture d’image refusée

Les captures sont désormais créées dans `<projet>/.agent-cache/screenshots/`. Si le projet n’est pas inscriptible, Source Browser utilise le dossier de données de l’application.

### Port ou fenêtre Electron déjà utilisés

Fermez les autres instances Source Browser ou définissez un autre port MCP :

```bash
SOURCE_BROWSER_MCP_PORT=4318 source-browser
```

### Réinitialiser les données locales

Les sessions, favoris et historiques SQLite se trouvent dans le dossier `userData` d’Electron (`~/.config/@source-browser/desktop/` sous Linux). Sauvegardez puis supprimez `source-browser.db` uniquement si une réinitialisation complète est souhaitée.

## 13. Licence

MIT — voir [`LICENSE`](LICENSE).
