#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DESKTOP_DIR="$PROJECT_DIR/apps/desktop"
ELECTRON_BIN="$PROJECT_DIR/node_modules/.bin/electron"
LOG_FILE="$HOME/.cache/source-browser-launch.log"

mkdir -p "$(dirname "$LOG_FILE")"
cd "$PROJECT_DIR"

export PATH="$HOME/.opencode/bin:$HOME/.npm-global/bin:$HOME/.claude/local:$HOME/.local/bin:$HOME/.bun/bin:$HOME/.cargo/bin:$HOME/bin:$PATH"

if [ ! -x "$ELECTRON_BIN" ]; then
  echo "Electron introuvable. Lancez npm install dans $PROJECT_DIR" >>"$LOG_FILE"
  exit 1
fi

if [ ! -f "$DESKTOP_DIR/dist/index.html" ]; then
  if ! npm run build >>"$LOG_FILE" 2>&1; then
    echo "Échec du build Source Browser. Consultez $LOG_FILE" >>"$LOG_FILE"
    exit 1
  fi
fi

export ELECTRON_DISABLE_SECURITY_WARNINGS=true
exec "$ELECTRON_BIN" apps/desktop >>"$LOG_FILE" 2>&1
