#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v python3 >/dev/null 2>&1; then
  echo "Python is required. Install it on Arch Linux with: sudo pacman -S python"
  exit 1
fi
python3 - <<'PY'
import sys
if sys.version_info < (3,10): raise SystemExit('Python 3.10+ is required; install the current python package with pacman.')
print(f'Python {sys.version.split()[0]} OK. No pip packages are needed.')
PY
chmod +x start.sh start-mcp.sh mcp_server.py wiki_dataset_builder.py
echo "Install check complete. Start the app with ./start.sh"
