#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$HERE"

if [[ "$(uname -s)" != "Linux" ]]; then
  echo "This installer is for Arch Linux and Arch-based Linux distributions only."
  exit 1
fi
if ! command -v pacman >/dev/null 2>&1; then
  echo "pacman was not found. Use this package on Arch Linux or an Arch-based distribution."
  echo "Install Node.js 20+ and npm with your distribution's package manager, then run npm install here."
  exit 1
fi

install_node_packages() {
  if [[ "$EUID" -eq 0 ]]; then
    pacman -S --needed nodejs npm
  elif command -v sudo >/dev/null 2>&1; then
    sudo pacman -S --needed nodejs npm
  else
    echo "sudo is required to install Node.js/npm. Install them manually with:"
    echo "  su -c 'pacman -S --needed nodejs npm'"
    exit 1
  fi
}

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Character Forge requires Node.js 20 or newer and npm."
  read -r -p "Install the Arch packages 'nodejs' and 'npm' using pacman? [Y/n] " answer
  case "${answer:-Y}" in
    [nN]|[nN][oO])
      echo "Install dependencies, then run ./install-arch.sh again."
      exit 1
      ;;
    *) install_node_packages ;;
  esac
fi

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Node.js/npm could not be found after package installation."
  exit 1
fi
NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
if (( NODE_MAJOR < 20 )); then
  echo "Detected Node.js $(node --version), but Character Forge requires Node.js 20+."
  echo "On Arch, update your system and Node.js together (avoid partial upgrades):"
  echo "  sudo pacman -Syu nodejs npm"
  exit 1
fi

chmod +x "$HERE/start.sh" "$HERE/install.sh" 2>/dev/null || true
printf '\nInstalling Character Forge npm dependencies...\n'
npm install
printf '\nInstallation complete. Start Character Forge with:\n  ./start.sh\n\nOpen:\n  http://127.0.0.1:3210\n\nOptional browser fallback for JavaScript-heavy wiki pages:\n  sudo pacman -S --needed chromium\n'
