#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOCAL_REPO="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_URL="${1:-${SOURCE_BROWSER_REPO:-}}"
INSTALL_DIR="${SOURCE_BROWSER_HOME:-${XDG_DATA_HOME:-$HOME/.local/share}/source-browser}"
BIN_DIR="${SOURCE_BROWSER_BIN_DIR:-$HOME/.local/bin}"

if [ -z "$REPO_URL" ] && [ -d "$LOCAL_REPO/.git" ]; then
  REPO_URL="$LOCAL_REPO"
fi

if [ -z "$REPO_URL" ]; then
  echo "Usage : $0 <url-du-depot-git>" >&2
  echo "Ou : SOURCE_BROWSER_REPO=<url-du-depot-git> $0" >&2
  exit 1
fi

if ! command -v git >/dev/null 2>&1; then
  echo "Git est requis." >&2
  exit 1
fi
if ! command -v npm >/dev/null 2>&1; then
  echo "Node.js et npm sont requis (Node.js >= 20)." >&2
  exit 1
fi

if [ -d "$INSTALL_DIR/.git" ]; then
  echo "Mise à jour de Source Browser dans $INSTALL_DIR…"
  git -C "$INSTALL_DIR" fetch --tags --prune
  git -C "$INSTALL_DIR" pull --ff-only
elif [ -e "$INSTALL_DIR" ]; then
  echo "$INSTALL_DIR existe déjà mais n'est pas un dépôt Git." >&2
  echo "Déplacez-le ou définissez SOURCE_BROWSER_HOME vers un autre dossier." >&2
  exit 1
else
  echo "Installation de Source Browser dans $INSTALL_DIR…"
  mkdir -p "$(dirname "$INSTALL_DIR")"
  git clone "$REPO_URL" "$INSTALL_DIR"
fi

cd "$INSTALL_DIR"
npm install --no-audit --no-fund
npm run build

chmod +x "$INSTALL_DIR/bin/source-browser.mjs"
mkdir -p "$BIN_DIR"
ln -sfn "$INSTALL_DIR/bin/source-browser.mjs" "$BIN_DIR/source-browser"

echo ""
echo "Source Browser est installé."
echo "Commande : $BIN_DIR/source-browser"
case ":$PATH:" in
  *":$BIN_DIR:"*) ;;
  *)
    echo "Ajoutez $BIN_DIR au PATH pour lancer simplement « source-browser » :"
    echo "  export PATH=\"$BIN_DIR:\$PATH\""
    ;;
esac
