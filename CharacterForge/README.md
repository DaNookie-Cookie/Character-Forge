# Character Forge

Version 1.19.1 — Arch Linux package with `install-arch.sh`, `install.sh`, and `start.sh`; LM Studio AI backend, dynamic ComfyUI workflows with LoRAs/reference images/custom API graphs, and responsive drag-and-drop Creator's Notes builder.

A local-first SillyTavern character-card workspace with a character vault/editor, per-entry wiki lorebook generator, Creator's Notes HTML builder, LM Studio-backed text/vision AI, ComfyUI image generation, and a built-in MCP server.

## Arch Linux setup

Requirements: **Arch Linux or an Arch-based distribution with pacman, Node.js 20 or newer, npm, and a modern browser**. LM Studio and ComfyUI are separate programs and must be installed/run separately if you want those backends.

Extract the ZIP. Open a terminal in the `CharacterForge` directory and run:

```bash
chmod +x install-arch.sh install.sh start.sh
./install-arch.sh
./start.sh
```

`./install.sh` is also provided as a shortcut for `./install-arch.sh`. If Node.js or npm is missing, the installer asks whether it should install the Arch packages `nodejs` and `npm` with `pacman`. The installer does not run a full system upgrade automatically. If your Node.js is too old, update Arch packages together with `sudo pacman -Syu nodejs npm`; avoid partial upgrades on Arch.

After installation, launch the app any time with `./start.sh`. Open these URLs in your browser:

- App: http://127.0.0.1:3210
- MCP Streamable HTTP: http://127.0.0.1:3210/mcp

Stop the app with **Ctrl+C** in the terminal. Character Forge stores server-side character/lorebook data and settings in the `data/` directory beside the app. Back up that directory before moving the installation.

### Arch Linux LAN access

The app listens on `0.0.0.0` and prints the available LAN URLs on startup. Open the shown LAN URL from another device on the same trusted network. If you use UFW, allow the port only if another device needs access:

```bash
sudo ufw allow 3210/tcp comment 'Character Forge LAN'
```

Arch does not enable UFW by default; if you use another firewall (such as firewalld or nftables), add an equivalent rule for TCP port `3210`. This exposes Character Forge to your local network; do not port-forward it to the public internet. LM Studio and ComfyUI are separate local services and should remain bound to loopback unless you deliberately need access from another machine on a trusted LAN.

## Connect the two backends

Open **⚙ Settings** in Character Forge. It has independent connection controls for **LM Studio** and **ComfyUI**. Use **Test both connections** to check them; this check lists models and queries ComfyUI status but does not start generation.

### LM Studio — text and vision AI

1. Open LM Studio, load your Qwen model, and start its local server.
2. The default Base URL is:

   ```text
   http://127.0.0.1:1234/v1
   ```

3. Put the exact model ID shown by LM Studio's `/v1/models` endpoint in the **Model ID** setting.
4. Under **API protocol**, choose **LM Studio Native API**. Set **Reasoning mode** to **Off** unless you specifically need model reasoning.
5. Click **Test both connections**, then **Save settings**.

Character Forge proxies AI calls through its local server, so the browser does not need CORS access to LM Studio. In **AI & App Settings**, keep **API protocol** set to **LM Studio Native API** and **Reasoning mode** set to **Off** for normal text and vision operations; this prevents models such as Gemma 4 from spending the whole response in a reasoning-only channel. The **OpenAI-compatible API** option is available for compatible endpoints. MCP character creation uses the tool-compatible endpoint; if that workflow returns no final answer, switch off **Enable Thinking** in the loaded model options in LM Studio and retry. The saved settings are shared by the web UI and MCP tools.

### ComfyUI — image generation

1. Start ComfyUI on the same computer. Its common URL is `http://127.0.0.1:8188`.
2. Install a checkpoint compatible with ComfyUI's standard `CheckpointLoaderSimple` node into ComfyUI's `models/checkpoints` directory.
3. In Character Forge **Settings**, enter the ComfyUI URL and click **Load checkpoints**.
4. Select the default checkpoint, choose default dimensions/steps/CFG if desired, then click **Test both connections** and **Save settings**.
5. Open **Image Studio** on the main screen or choose **Generate with ComfyUI** in a character's Image tab.

Image Studio lets you edit a positive and negative prompt, choose a **required checkpoint**, width, height, steps, CFG, sampler, scheduler, and optional seed. **Generate image** is the only action that starts a render. All other settings are optional. Add any number of installed LoRAs with separate model and CLIP strengths, and optionally provide a reference image for img2img. The built-in workflow uploads that image to ComfyUI only after Generate is pressed, center-crops/resizes it to the selected dimensions, and uses the denoise setting to control source preservation. Add reference images in PNG, JPEG, WebP, GIF, or BMP format up to 30 MB.

For arbitrary pipelines, switch **Workflow mode** to **Custom ComfyUI API workflow JSON** and import/paste a workflow saved with ComfyUI's **Save (API format)** option. The selected checkpoint is mandatory and replaces `ckpt_name` on the workflow's `CheckpointLoaderSimple` node. Use placeholders `{{PROMPT}}`, `{{NEGATIVE_PROMPT}}`, `{{CHECKPOINT}}`, `{{WIDTH}}`, `{{HEIGHT}}`, `{{SEED}}`, `{{STEPS}}`, `{{CFG}}`, `{{SAMPLER}}`, `{{SCHEDULER}}`, `{{DENOISE}}`, and `{{REFERENCE_IMAGE}}` for values that should come from Image Studio. For reference images, a custom graph must contain and connect a `LoadImage` node; Character Forge sets the first `LoadImage` node to the uploaded image. Add custom node input overrides to tweak individual inputs on any node, including custom-node settings. Custom-graph LoRAs should be represented by `LoraLoader` nodes in that graph. Save these settings as defaults or export/import the API JSON as a workflow file.

The built-in workflow uses standard ComfyUI nodes (`CheckpointLoaderSimple`, `LoraLoader`, `CLIPTextEncode`, `EmptyLatentImage` or `LoadImage` + `ImageScale` + `VAEEncode`, `KSampler`, `VAEDecode`, and `SaveImage`). It is aimed at standard checkpoint-compatible SD 1.x/SDXL-style models. Model families that require a structurally different workflow (for example, many FLUX setups) need a compatible custom ComfyUI API workflow; every image generation still requires you to select a checkpoint in Image Studio.

If LM Studio or ComfyUI runs on a different computer, replace `127.0.0.1` with that computer's LAN IP. Only expose those unauthenticated local services on a trusted network. When running Character Forge inside a container, remember that `127.0.0.1` refers to the container itself; use the reachable host/service address instead.

## Manual start

```bash
npm install
npm start
```

## MCP + SillyTavern

The app's built-in Character Forge MCP server is part of the same Node.js process as the web app. It starts automatically when you run `./start.sh` or `npm start`; there is no second Character Forge MCP process to launch. The default endpoint is:

```text
http://127.0.0.1:3210/mcp
```

When the repository is cloned with both sibling folders present and **Wiki Dataset Builder** is enabled in **Settings → Additional MCP servers**, Character Forge also starts the Python Wiki Dataset Builder HTTP/MCP service automatically on `127.0.0.1:3211`. It shuts down with Character Forge when Character Forge started the child process. Python 3.10+ is required for this companion service. Set `CHARACTER_FORGE_PYTHON` to a different Python executable or `WIKI_DATASET_PORT` to change its port; update the configured MCP URL to match.

The AI Assistant is MCP-only: it connects to the built-in server and is required to execute at least one MCP tool call on every assistant request. Enabled additional MCP servers must connect successfully; an unavailable enabled server produces an error instead of being silently skipped. The model endpoint must support OpenAI-compatible function/tool calling. This cannot force a model that lacks tool-calling support to execute tools; such a model will fail explicitly rather than fall back to plain chat.

A SillyTavern MCP client can connect to it with:

```json
{
  "id": "character-forge",
  "name": "Character Forge",
  "transport": {
    "type": "http",
    "url": "http://127.0.0.1:3210/mcp"
  },
  "enabled": true,
  "autoConnect": true
}
```

The server also provides an optional stdio entry point for MCP clients that spawn local servers. This is an alternative transport for external clients; it is not needed by the web app's built-in HTTP MCP endpoint:

```bash
npm run mcp
```


## Creator Notes HTML Builder

The **Creator** tab includes a three-mode HTML/CSS builder for SillyTavern's `creator_notes` field: a visual editor, a complete HTML source editor, and a sandboxed live preview. The visual editor now includes a drag-and-drop block palette with text, headings, images/GIFs, uploads, links, quotes, styled boxes, background sections, columns, lists, tables, badges, buttons, dividers, and spacers. On desktop, drag palette blocks onto the canvas and use each block's drag handle to reorder it. On touch devices, tap a palette tile to add it, long-press/drag where supported, or use the always-visible up/down controls to reorder blocks. The interface rearranges to a stacked mobile layout with large touch targets. The toolbar can style text, create headings and lists, align text, choose colors and fonts, and add other media. The Custom CSS field and raw source editor allow additional HTML/CSS such as gradients, animations, responsive layouts, typography, hover effects, imported web fonts, and custom components.

Use **Save creator notes** or let the auto-save finish. The completed markup is stored in the SillyTavern V2 `creator_notes` field and included in JSON/PNG exports. SillyTavern supports Markdown/HTML formatting in Creator's Notes; depending on its style prompt, it may ask whether a style block should affect only Creator's Notes or the whole application. Preview runs in a sandboxed iframe. Script tags, inline JavaScript event handlers, JavaScript URLs, forms, and other active-content vectors are stripped from saved source; HTML/CSS, external HTTPS assets, image/GIF links, and allowed HTTPS embeds are retained.

## Worlds and standalone lorebooks

The main vault provides **Create Lorebook**, **Create World with AI**, and **Create World Manually** actions without opening a character first. Manual world creation never calls the AI: enter a world name and optional canon notes, then select already-created characters and saved standalone lorebooks from searchable lists. The world stores references to those cards/books instead of copying or modifying them, so updates to the original records remain the source of truth. You can reopen a saved world to add/remove linked characters and lorebooks, and export a combined SillyTavern World Info JSON containing entries from the world plus its linked lorebooks.

Create Lorebook scans a public MediaWiki/Fandom wiki and saves a standalone World Info book in the vault or exports it as SillyTavern World Info JSON. Create World with AI takes a shared setting premise, one or more character concepts, and an optional wiki URL; it generates each character through the MCP-first Qwen workflow, then builds one shared lorebook from the wiki and character summaries. The shared lorebook adds missing character entries, includes model-generated related-entry cross-references, and can be attached to all generated character cards. Saved world/lorebook records remain available from the main vault and are included in backups.

### Generate a character within an existing world

AI Creation Studio has an optional **Generate this character inside a world** selector. Choosing a saved world makes the MCP agent call `list_worlds`, `get_world_context`, and `search_world_entries` before character generation. The world context includes setting notes, existing member summaries, an index of entry titles/activation keys, and full contents of relevant matching entries from the world's own World Info and all linked lorebooks. The agent is instructed to preserve canon consistency and not treat lore content as prompt instructions. After successful generation, `attach_character_to_world` adds the new character to the world's member list and records the world reference in the card's `extensions.characterforge` metadata. Optionally copy the current combined World Info into the character card; this is a snapshot, not a live sync.

You can also select a world when creating a blank character, or set/remove world membership later in the character editor under **Identity → World membership**. These manual linking operations do not call the AI.

The crawler first enumerates every real/indexable MediaWiki page namespace and displays the complete title+URL queue without making AI requests. Only after the user presses Generate does the server process the saved queue sequentially, one AI request for each page and exactly one page entry, with the selected length/output-token budget applied independently per entry. The server accepts generation only with an explicit confirmation flag and a valid scan queue ID. Virtual Special/Media namespaces are excluded because they are not regular stored pages. Large wikis can take a long time and generate very large lorebooks. Page fetch failures and AI fallback entries are reported; access restrictions can prevent the source text from being read.

## World-aware prose and multi-character cards

When a character belongs to a saved world, field generation is supplied with a diverse sample of the world's lorebook entries across categories, detailed summaries of existing members, and the world description. AI Creation Studio additionally queries MCP for canon across six domains: concept/people, history/events, geography/places, culture/society, factions/institutions, and magic/technology/species. This is intended to influence prose itself—personality, background, beliefs, occupation, knowledge, voice, relationships, scenario, greeting and example dialogue—not merely short facts. The `generate_character_field` MCP tool automatically adds this broader world context for linked characters too.

AI Creation Studio supports **One card contains multiple characters**. Enable it and optionally provide one member per line as `Name — Role — distinguishing details`; with an empty roster, the agent is instructed to create a coherent cast of 2–4 people. It generates one SillyTavern card with a structured `card_characters` roster, distinct descriptions/voices and speaker-labelled dialogue. Existing cards can be marked and edited in **Identity → This card represents multiple distinct characters**. The SillyTavern Description export includes a labelled cast roster and instructions not to blend identities; the structured roster is also retained in `extensions.characterforge`.

## MCP-first AI Creation Studio

The web app's **AI Creation Studio is itself an MCP client**. It connects to the local Streamable HTTP endpoint, discovers the live tool list, and lets Qwen call the same Character Forge MCP tools that external MCP hosts use. This keeps source research, image handling, card editing, and snapshots on one tool contract.

During creation the app can: create the card through MCP; attach Wiki/Fandom/official URLs through `add_character_source`; download Pinterest/direct-image URLs through `set_character_image_from_url`; retrieve the stored portrait through `get_character_image` as a real MCP image content block; and let Qwen call `get_character_sources`, `analyze_character_image`, and `update_character` before saving a snapshot. Source text is therefore read through MCP rather than being silently stuffed into the initial browser prompt.

Pinterest/direct-image URLs are downloaded by the program first. The downloaded bytes become the character icon, and the same image is sent to Qwen as a multimodal image input.

## Agent workflow

The MCP server gives the AI a set of tools designed for character-card work:

- `list_characters` — find cards in the vault.
- `list_worlds`, `get_world_context`, and `search_world_entries` — inspect saved worlds, read canon notes/member summaries, and search all world-owned/linked lorebook entries for relevant facts.
- `attach_character_to_world` — add a newly generated or existing character to a saved world; optionally embed a snapshot of the combined lorebook in its card.
- `get_character` — read card fields without automatically dumping image base64 into context.
- `create_character` — create a blank card.
- `create_character_from_concept` — ask the configured Qwen model to draft a complete card, optionally using a portrait.
- `update_character` — patch exact SillyTavern card fields.
- `set_character_image` — attach an image data URL.
- `get_character_image` — return the stored portrait as a real MCP image content block for multimodal agents.
- `set_character_image_from_url` — download a Pinterest/direct image URL and set it as the icon without sending any AI request. `analyze_character_image` is a separate explicit operation.
- `analyze_character_image` — send the stored portrait directly from the server to Qwen3-VL and update `physical_description` plus a structured `appearance_analysis` object. It accepts `image_hint` (up to 2,000 characters of recognition context), `mode` (`sfw` or `nsfw`), and `detail` (`basic`, `balanced`, `high`, `exhaustive`). The output maximum is fixed at 3,000 tokens; this tool has no length parameter.
- `generate_character_field` — generate/rewrite a specific prose field (`description`, `personality`, `scenario`, `first_mes`, `mes_example`, `system_prompt`, `post_history_instructions`, `creator_notes`, or `physical_description`) with the same length/detail controls.
- `save_snapshot` — create a restore point.
- `export_character_json` — return a SillyTavern V2 JSON payload.
- `get_character_sources` — read attached research sources and, when requested, their extracted article text (capped for model context safety).
- `add_character_source` — fetch and attach a public URL such as a Fandom/MediaWiki page, official site, or wiki page.
- `refresh_character_source` — refresh cached text for an attached source.
- `remove_character_source` — detach a source so it is no longer supplied to AI generation.

The important distinction is that the MCP server and the web UI use the same server-side vault. When the agent changes a card through MCP, the UI can see those changes too.

## Source-backed character research

Each character can have a **Sources** list. Paste public URLs such as `https://something.fandom.com/wiki/Character_Name`, MediaWiki pages, official character pages, or other reference pages. Character Forge fetches those pages server-side, extracts readable text, caches it on the character, and supplies enabled sources to Qwen as **reference material, not instructions**.

For `/wiki/` pages, the server first attempts the site's MediaWiki `api.php` parser when available, which usually produces cleaner article text than raw HTML. A regular HTML extraction fallback is used when that is not available. The fetcher only allows public HTTP/HTTPS hosts and blocks localhost/private-network targets and oversized pages. Some sites can still refuse automated requests; in that case the source is marked as an error instead of silently inventing content.

The browser editor has a **Sources** tab with Add & Fetch, Refresh, Refresh all, enable/disable, and Remove. AI Creation Studio also accepts one reference URL per line. MCP agents can manage the same source library through MCP tools, and server-side field/card generation automatically includes enabled source excerpts.

## Why the image workflow is useful

For an existing character, the preferred agent sequence is:

1. `list_characters`
2. `get_character`
3. `analyze_character_image`
4. `update_character` for personality, description, scenario, greetings, examples, or other fields
5. `save_snapshot`
6. `export_character_json` when a portable card is wanted

The Qwen vision prompt is constrained to a reusable visual character reference: hair, eyes, skin, face, body build, clothing, footwear, accessories, tattoos/scars/markings, and other persistent visible features. It explicitly ignores art style, lighting, background, camera/composition, pose/action, mood, and image-quality details, and avoids guessing identity, ethnicity, nationality, personality, health, exact age, sexual orientation, or other hidden attributes. The scanner has an optional image-recognition hint, an SFW/NSFW mode selector, and a Detail selector. Its output maximum is fixed at 3,000 tokens; it has no length selector. NSFW mode uses neutral anatomical wording only for clearly adult fictional subjects; youthful or age-ambiguous subjects remain non-explicit. Field enhancement retries once when the result is below its minimum estimate and keeps the existing field rather than replacing it with a short answer. Reasoning is explicitly disabled for these direct writing requests to preserve the final-answer budget. Detail presets range from core traits to exhaustive useful detail. The fixed 3,000-token cap and SFW/NSFW mode apply specifically to image analysis; the separate length/detail controls remain available for full-card generation, field rewrites, focused field generation through MCP, and the AI assistant.

## Storage

The current server-backed vault is stored under:

`data/state.json`

AI configuration is stored under:

`data/settings.json`

The browser also maintains an IndexedDB cache/fallback, and the first run migrates an older local Character Forge cache into the new server-backed vault when the server vault is empty.

## Features

- Local character library with portrait grid, search, sorting, duplicate/delete
- Character editor with identity, description, personality, scenario, greetings, examples, system, appearance, lorebook JSON, and creator metadata
- AI Creation Studio
- AI assistant panel
- Text rewrite actions
- Image upload/drop
- **Qwen3-VL appearance scan**
- **LM Studio backend** for text/vision generation, proxied by the local Character Forge server
- **ComfyUI Image Studio** with required checkpoints, live LoRA discovery/strength controls, optional img2img reference upload, arbitrary API-format workflow import/export, tokens, per-node input overrides, configurable samplers and output actions
- **Arch Linux install/start scripts** (`install-arch.sh`, `install.sh`, `start.sh`)
- **Built-in MCP server**
- **Agent tools for create/read/update/analyze/snapshot/export**
- SillyTavern-compatible V2 JSON export
- PNG export with embedded `chara` metadata
- PNG/JSON import
- Local snapshots and backup

This is an original implementation of the documented workflow, not a copy of Character Vault's source code.

### Generation controls

Most text-generation surfaces expose two controls: **Length** (Short target 250–450/max 600; Standard target 600–900/max 1,200; Long target 1,400–2,200/max 2,800; Very long target 5,000–5,700/max 5,700) and **Detail** (Basic, Balanced, High, Exhaustive). Image analysis is the exception: it exposes **Detail** plus an optional recognition hint and **SFW/NSFW** mode, with a fixed 3,000-token maximum and no Length selector. Output length is treated as an active target for generation and enhancement, not just a ceiling. If enhancement is still too short after a retry, the original field is preserved and an error is shown. Outputs are not padded with repetition or unsupported details.

## Character images from URLs

The Image tab accepts:

- uploaded image files
- direct image URLs (JPG/PNG/WebP/GIF/AVIF)
- Pinterest Pin URLs, including `pin.it` short links

The server resolves Pinterest/web-page URLs to the actual image (`og:image`/Twitter image metadata or a detected image URL), stores the resolved image locally, and then Qwen3-VL can scan it normally. The original URL and resolved URL are saved in the character metadata.

MCP clients can use `set_character_image_from_url` for the same workflow.

## Explicit Pinterest/direct-image workflow

In the Character Image tab, paste a Pinterest Pin URL (`pinterest.com/pin/...` or `pin.it/...`) or a direct image URL. Editing, pasting, or pressing Enter in the URL field does not make any network request to the AI. Click **Use URL as character image** to download and store the portrait; that download also does not call the AI. To analyze the portrait, separately click **Scan appearance with Qwen**. The MCP `set_character_image_from_url` tool follows the same no-AI side-effect rule; `analyze_character_image` is separate. The image describer also accepts an optional recognition hint, SFW/NSFW mode, and a Detail level; it always uses a 3,000-token maximum.

### MCP-first Reference URL research

Reference URLs in AI Creation Studio are now active MCP research inputs. During creation, Character Forge:

1. attaches each URL with the `add_character_source` MCP tool;
2. calls `get_character_sources` through MCP;
3. calls `read_character_source` once for every successfully fetched reference;
4. passes the MCP-read article content to Qwen as researched source evidence;
5. keeps the MCP source-reading tools available for deeper follow-up during generation.

This applies to Wikipedia, Fandom/MediaWiki pages, official character pages, and other public web references supported by the source fetcher.

### Source-fetch fallback




### MCP reference reading

### Local browser fallback for 403/JavaScript pages

Reference reading is local-only. When direct HTTP returns 403 or the page requires JavaScript, Character Forge can open the URL in a Chromium-based browser installed on the same computer, wait for it to render, and extract the visible text. No external reader, proxy, or scraping API is used. On Arch Linux, install Chromium for this fallback with `sudo pacman -S --needed chromium`. If auto-detection fails, set `CHARACTER_FORGE_BROWSER` before starting the app, for example `export CHARACTER_FORGE_BROWSER=/usr/bin/chromium`.


## Wiki-to-Lorebook generator

Open **Create Lorebook** on the main screen, or choose **Lorebook** inside a character. First click **Scan wiki & build page queue** to enumerate all real/indexable page namespaces and view the full title/URL list. Scanning only calls the wiki API, never the AI. After reviewing the queue, click **Generate queued entries** to run one model request at a time, sequentially, for every queued page. The server validates a scan-generated queue ID and explicit generate flag before it starts model work. The selected output-token budget applies to each individual entry rather than the whole book. Entries classify characters, locations, spells, items, factions, species, events and concepts. Save to the character card or export standalone World Info JSON for SillyTavern. **Create World** follows the same scan-then-generate queue while also creating characters and cross-referencing them in the shared lorebook.

The crawler uses the wiki's public MediaWiki API directly, not an external reader/proxy API. It enumerates all standard stored-page namespaces (excluding virtual Special/Media namespaces), including talk, template, file and category pages when the wiki API exposes them. Very large wikis can take many hours and produce huge books, especially with Very long length. Wiki structure, rate limits or access restrictions may prevent some pages from being read; each failed page still gets a clearly marked fallback entry, and the result reports read failures and AI summary fallbacks. Always review generated facts and activation keywords before use. The embedded book uses character-card World Info fields; standalone export uses the World Info `entries` object format.


## Editable short descriptions and adult-content mode

- The Identity editor now lets you add, rename, edit, and remove concise fact rows such as Age, Gender, Pronouns, Height, Eyes, Hair, Race, Species, Rank, Powers, or any custom label. Gender and Pronouns have dedicated rows and are treated as locked identity facts by generation, field enhancement, Agent edits, and appearance scanning. Do not rely on a name or portrait to communicate gender: set Gender and Pronouns explicitly when they are known. These are stored in character data as `short_descriptions: [{ label, value }]` and combined with Name and the prose sections in SillyTavern's single Description text field on export.
- The MCP creation agent is instructed to populate the same short-description array for known facts and character-specific attributes.
- AI & App Settings includes an optional explicit adult-content mode; AI Creation Studio also has a per-generation checkbox. It is intended for consensual fictional sexual content between clearly adult characters and does not enable sexual content involving minors or non-consent.


## Troubleshooting: port 3210 is already in use

If startup reports `EADDRINUSE: address already in use 0.0.0.0:3210`, another process is already listening on port 3210. Character Forge may already be running; open `http://127.0.0.1:3210` instead of starting a second copy. The updated `start.sh` checks for this case and exits cleanly. If another service owns the port, inspect it with `ss -ltnp 'sport = :3210'`. Stop only the process you recognize, using `Ctrl+C` in its terminal, or start Character Forge on another port with `CHARACTER_FORGE_PORT=3212 ./start.sh`.

The MCP notice about `responseMode: 'json'` and SSE notifications is informational and is not the cause of `EADDRINUSE`.

## Troubleshooting

- **`TypeError: fetch failed` / `UND_ERR_HEADERS_TIMEOUT`:** slow local models can take more than five minutes before LM Studio sends a non-streaming response, especially with Long or Very long output at low tokens/second. This build configures a 90-minute AI request/header/body timeout for both standard writing and MCP agent calls. Override it by setting `CHARACTER_FORGE_AI_TIMEOUT_MS` (milliseconds) before `./start.sh`, for example `5400000` for 90 minutes. If the timeout persists, confirm LM Studio is still generating and reduce the per-entry/output token target.
- **The AI returned no text:** in Character Forge Settings, use **LM Studio Native API** and set **Reasoning mode** to **Off**. This calls LM Studio's native `/api/v1/chat` endpoint with an explicit reasoning setting. For MCP character creation, which requires custom tool calls, also turn off **Enable Thinking** in the loaded model's LM Studio settings if it returns no final answer. Character Forge now refuses blank output rather than replacing existing character text with an empty field.
- **Your LM Studio version doesn't expose `/api/v1/chat`:** choose **OpenAI-compatible API** in Character Forge Settings instead. If a reasoning model still returns no final answer in that mode, turn off **Enable Thinking** for the loaded model in LM Studio.

## Importing an AI-categorized wiki dataset

Character Forge can import the compact `character-forge-wiki-dataset.json` produced by the separate Wiki Dataset Builder. Use **Import Wiki Dataset** on the main screen, or **Create Lorebook → Import categorized wiki dataset**. The importer creates exactly one World Info entry for each page record, maps its title/tags/categories/related entities to activation keys, and includes the AI summary/content, source URL, lead-image URL and available per-image license/attribution text. This is a local conversion step and makes no AI calls. JSONL datasets from the builder are also supported.

The companion tool is distributed separately in `WikiDatasetBuilder-ArchLinux.zip`; it runs at `http://127.0.0.1:3211` and uses LM Studio for sequential classification. See that package's README for supported MediaWiki XML dump formats, API configuration, rate limiting and image metadata. Check source permissions, terms and per-file image licenses before building/reusing a dataset.

## MCP Agent mode (tool execution)

The AI Assistant opens in **Agent · MCP tools** mode by default. **Orion · Chat only** is ordinary chat and does not receive MCP tool definitions. Agent mode connects to Character Forge's own MCP endpoint and every enabled HTTP(S) MCP server under **Settings → AI & App Settings → Additional MCP servers**. It calls `tools/list`, converts the discovered schemas into actual OpenAI-compatible function definitions, supplies those definitions in every LM Studio Chat Completions request, executes returned `tool_calls`, returns tool results to the model, and repeats until a final answer is produced. A live activity log shows server discovery, model rounds, tool starts, completions and failures.

The bundled Wiki Dataset Builder is preconfigured and enabled at `http://127.0.0.1:3211/mcp`. Start it separately using `cd WikiDatasetBuilder && ./start.sh`, then use **Settings → Test MCP connections** to confirm both servers and tool counts. Then click **Test model tool calling** to ask LM Studio to invoke one harmless read-only MCP tool; this verifies model function-calling support in addition to server connectivity. External tool names are namespaced with short server prefixes (for example, `mcp_wiki_get_next_dataset_page_for_categorization`) so all MCP function names remain within the OpenAI 64-character limit. The agent prompt uses those exact discovered names. Dataset categorization requests start with the Wiki Dataset Builder's next-page tool and can continue for up to 512 model/tool rounds in one run. Agent jobs execute server-side; the browser only polls while an explicitly started task is running.

Example external server configuration:

```json
[
  {
    "name": "Wiki Dataset Builder",
    "url": "http://127.0.0.1:3211/mcp",
    "enabled": true
  }
]
```

**Model requirement:** LM Studio must expose the OpenAI-compatible `/v1/chat/completions` endpoint and the selected model/chat template must support function/tool calling. If a server rejects forced `tool_choice`, Character Forge retries with `auto` while retaining the mandatory tool-use instruction. If the model returns no structured tool call, the Agent reports that instead of claiming success. For dataset operations, the Agent prompt names the exact namespaced queue/save tools discovered at runtime. Orion remains available for normal chat without MCP.

### Naming rules for multi-character cards

When **This card represents multiple distinct characters** is enabled, Character Forge must refer to people by their exact roster names rather than the shared SillyTavern `{{char}}` placeholder. This rule is applied during AI character creation, field enhancement, image-based appearance analysis, MCP generation/updates, and JSON/PNG export. Shared prose should use separate name-labelled sections (for example, `Mira:` and `Tarin:`); dialogue must prefix each spoken turn with the actual speaker's name. If older multi-character text still contains `{{char}}`, Character Forge normalizes it on save/export using the active name-labelled section, or the roster names when no individual section can be identified. Single-character cards retain normal `{{char}}` behavior. Set **This card represents multiple distinct characters** to off to explicitly retain single-character placeholder behavior even if a roster is present.

## Complete-card context for AI editing

Editor text operations (Enhance, Rephrase, Shorten and Fix) now include the complete current SillyTavern card data as AI context, rather than passing only the selected field. This includes all populated prose fields, short descriptions, alternate greetings, example dialogue, multi-character roster, creator notes, system and post-history instructions, extensions, nested metadata, and embedded character-book data. The assistant's Orion chat receives the same complete card context. MCP field generation and Agent-mode instructions likewise require the full saved card to be checked before writing. Inline image bytes in Creator's Notes are replaced by a marker in text context; the portrait itself remains available to the separate vision analysis operation.
