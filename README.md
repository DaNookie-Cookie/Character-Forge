# Character Forge

A local-first toolkit for building and managing SillyTavern character cards and world lorebooks. This repository contains the Character Forge application and a companion wiki dataset tool.

> [!IMPORTANT]
> **Vibe-coded project:** Character Forge is a vibe-coded, AI-assisted project. Code has been created and iterated on with AI assistance and may contain bugs, incomplete behavior, weak assumptions, or security issues. Treat it as experimental software. Review the code and test it in your own environment before relying on it. Do not expose it to the public internet or use it with sensitive data unless you have independently assessed the risks. See [VIBE_CODED_NOTICE.md](VIBE_CODED_NOTICE.md).

## What's included

| Directory | Description | Documentation |
|---|---|---|
| `CharacterForge/` | Node.js web app for creating, editing, importing, and exporting SillyTavern character cards; generating appearance descriptions with a vision model; managing lorebooks; using LM Studio and ComfyUI; and exposing local MCP tools. | [Character Forge guide](CharacterForge/README.md) |
| `WikiDatasetBuilder/` | Local Python tool for importing MediaWiki XML dumps or crawling permitted MediaWiki sources, classifying pages with a local LM Studio model, and exporting datasets for Character Forge. | [Wiki Dataset Builder guide](WikiDatasetBuilder/README.md) |

## Quick start

### Character Forge

Requirements: Node.js 20 or newer and npm. LM Studio and ComfyUI are optional external services used for AI features and image generation.

```bash
cd CharacterForge
./start.sh
```

The start script checks the Node.js version and installs npm dependencies when they are missing. The Character Forge MCP HTTP endpoint is hosted by the same server and starts automatically. When the sibling `WikiDatasetBuilder/` folder is present, Python 3.10+ is installed, and that server is enabled in Settings, the companion Wiki Dataset Builder MCP service starts automatically too. To install dependencies manually instead:

```bash
cd CharacterForge
npm install
npm start
```

Open [http://127.0.0.1:3210](http://127.0.0.1:3210). The default port can be changed with the `CHARACTER_FORGE_PORT` environment variable:

```bash
CHARACTER_FORGE_PORT=3212 ./start.sh
```

Configure your LM Studio and ComfyUI endpoints in the app's Settings. They are separate services and are not installed by Character Forge. The AI Assistant is MCP-only and must successfully call at least one MCP tool on every request. Use a model and OpenAI-compatible endpoint that support function calling; if tool calling is unsupported or an enabled MCP server is unavailable, the assistant reports an error instead of switching to plain chat.

### Wiki Dataset Builder

Requirements: Python 3.10 or newer. The tool uses Python's standard library and does not require third-party pip packages.

```bash
cd WikiDatasetBuilder
./install.sh
./start.sh
```

Open [http://127.0.0.1:3211](http://127.0.0.1:3211). The service binds to loopback by default. Import a MediaWiki XML dump or use a source only when you have permission to access and process it. Review the [Wiki Dataset Builder guide](WikiDatasetBuilder/README.md) for its source-use restrictions and workflow details.

## Data and backups

- Character Forge stores application data and settings in `CharacterForge/data/`.
- Wiki Dataset Builder stores its SQLite database, configuration, job state, and downloaded assets in `WikiDatasetBuilder/workspace/`.
- Back up those directories before upgrading, moving, or reinstalling the applications.
- Do not put API keys, passwords, private character data, or other secrets into Git commits.

**Repository hygiene note:** Runtime data/configuration paths are present in this repository's current tracked files. Treat anything committed under those paths as repository-visible, not private local storage. Do not assume that deleting a file in a later commit removes copies from Git history.

## Network and security

Both applications are intended for local use. Character Forge listens on all network interfaces and applies a private-network client check; it does not provide per-user authentication. Wiki Dataset Builder binds to loopback by default. Keep them on trusted machines and networks, do not configure router port forwarding, and do not expose either service directly to the public internet.

LM Studio and ComfyUI may also provide unauthenticated local APIs. Keep those services restricted to loopback or another deliberately trusted network. Review the component guides before enabling LAN access or connecting external MCP servers.

## Project status

This is an experimental, actively evolving project. Features may change, and automated tests or release guarantees may be limited. Back up your data and verify important exports before deleting or replacing source records.

See [VIBE_CODED_NOTICE.md](VIBE_CODED_NOTICE.md) for the project's development-status notice.

## License

No license file is currently included in this repository. Unless the project owner adds a license or gives you permission, do not assume that reuse, modification, or redistribution is granted.
