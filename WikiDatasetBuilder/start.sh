#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v python3 >/dev/null 2>&1; then echo "Python 3 is missing. On Arch Linux run: sudo pacman -S python"; exit 1; fi
python3 - <<'PY'
import sys
if sys.version_info < (3,10): raise SystemExit('Python 3.10+ is required.')
PY
python3 wiki_dataset_builder.py
