#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v python3 >/dev/null 2>&1; then echo "Install Python 3.10+ with your distribution's package manager first."; exit 1; fi
python3 - <<'PY'
import sys
if sys.version_info < (3,10): raise SystemExit('Python 3.10+ required')
print('Python version OK. No third-party dependencies are required.')
PY
chmod +x start.sh start-mcp.sh mcp_server.py wiki_dataset_builder.py
