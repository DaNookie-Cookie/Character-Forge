#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$HERE"

PORT="${CHARACTER_FORGE_PORT:-3210}"
if [[ ! "$PORT" =~ ^[0-9]+$ ]] || (( PORT < 1 || PORT > 65535 )); then
  echo "Invalid CHARACTER_FORGE_PORT: $PORT (expected an integer from 1 to 65535)." >&2
  exit 2
fi
URL="http://127.0.0.1:${PORT}"

# If this exact app is already running, treat start.sh as idempotent rather than
# launching a second Node process and crashing with EADDRINUSE.
if command -v curl >/dev/null 2>&1 && curl -fsS --max-time 2 "$URL/" 2>/dev/null | grep -qi '<title>Character Forge</title>'; then
  echo "Character Forge is already running at $URL"
  echo "Open that address in your browser. No second server was started."
  exit 0
fi

# Detect any other process listening on the requested port before installing
# dependencies or launching Node. server.mjs also handles EADDRINUSE safely.
if command -v ss >/dev/null 2>&1 && ss -H -ltn "sport = :${PORT}" 2>/dev/null | grep -q .; then
  echo "Cannot start Character Forge: TCP port $PORT is already in use." >&2
  ss -ltnp "sport = :${PORT}" 2>/dev/null || true
  echo >&2
  echo "If this is an existing Character Forge instance, open $URL instead." >&2
  echo "To stop an older instance, press Ctrl+C in the terminal where it is running." >&2
  if [[ "$PORT" == "3210" ]]; then
    echo "To start another instance on a different port: CHARACTER_FORGE_PORT=3212 ./start.sh" >&2
  fi
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20 or newer is required. Install Node.js, then rerun this script." >&2
  exit 1
fi
NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
if (( NODE_MAJOR < 20 )); then
  echo "Detected Node.js $(node --version). Character Forge requires Node.js 20 or newer." >&2
  echo "Install a current Node.js LTS release and rerun this script." >&2
  exit 1
fi
if [[ ! -d node_modules/@modelcontextprotocol/node || ! -d node_modules/@modelcontextprotocol/server || ! -d node_modules/zod || ! -d node_modules/playwright-core ]]; then
  echo "Dependencies not found; running npm install…"
  npm install
fi
echo "Starting Character Forge on port $PORT…"
echo "Open $URL in your browser."
exec npm start
