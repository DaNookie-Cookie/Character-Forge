import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const dataDir = join(root, 'data');
const stateFile = join(dataDir, 'state.json');
const settingsFile = join(dataDir, 'settings.json');

const defaultAI = {
  baseUrl: 'http://127.0.0.1:1234/v1',
  apiKey: '',
  model: 'Qwen3-VL-30B-A3B-Thinking',
  aiApiMode: 'lmstudio-native',
  reasoningMode: 'off',
  maxTokens: 1200,
  temperature: 0.35,
  adultContentMode: false,
  comfyBaseUrl: 'http://127.0.0.1:8188',
  comfyCheckpoint: '',
  comfyWidth: 1024,
  comfyHeight: 1024,
  comfySteps: 28,
  comfyCfg: 7,
  comfySampler: 'euler',
  comfyScheduler: 'normal',
  comfyNegativePrompt: 'low quality, blurry, malformed anatomy, extra digits, watermark, text',
  comfyLorasDefault: [],
  comfyWorkflowMode: 'built-in',
  comfyCustomWorkflow: '',
  comfyNodeOverrides: [],
  mcpServers: [{ name: 'Wiki Dataset Builder', url: 'http://127.0.0.1:3211/mcp', enabled: true }],
};

async function ensure() {
  await mkdir(dataDir, { recursive: true });
  try { await readFile(stateFile); } catch { await atomicWrite(stateFile, { version: 2, characters: [], lorebooks: [] }); }
  try { await readFile(settingsFile); } catch { await atomicWrite(settingsFile, defaultAI); }
}

async function atomicWrite(file, value) {
  const tmp = `${file}.tmp`;
  await writeFile(tmp, JSON.stringify(value, null, 2), 'utf8');
  await rename(tmp, file);
}

async function readJson(file, fallback) {
  try { return JSON.parse(await readFile(file, 'utf8')); } catch { return fallback; }
}

export async function loadState() {
  await ensure();
  const state = await readJson(stateFile, { version: 2, characters: [], lorebooks: [] });
  return { version: 2, characters: Array.isArray(state.characters) ? state.characters : [], lorebooks: Array.isArray(state.lorebooks) ? state.lorebooks : [] };
}

export async function saveState(state) {
  await ensure();
  await atomicWrite(stateFile, { version: 2, characters: state.characters || [], lorebooks: state.lorebooks || [] });
  return loadState();
}

export async function getCharacter(id) {
  const state = await loadState();
  return state.characters.find(c => c.id === id) || null;
}

export async function putCharacter(character) {
  const state = await loadState();
  const now = Date.now();
  const c = { ...character, updatedAt: now, createdAt: character.createdAt || now };
  const idx = state.characters.findIndex(x => x.id === c.id);
  if (idx >= 0) state.characters[idx] = c; else state.characters.push(c);
  await saveState(state);
  return c;
}

export async function patchCharacter(id, patch) {
  const state = await loadState();
  const idx = state.characters.findIndex(x => x.id === id);
  if (idx < 0) throw new Error(`Character ${id} not found`);
  const current = state.characters[idx];
  const next = { ...current, ...patch, data: { ...current.data, ...(patch.data || {}) }, updatedAt: Date.now() };
  delete next.data.data;
  state.characters[idx] = next;
  await saveState(state);
  return next;
}

export async function removeCharacter(id) {
  const state = await loadState();
  const before = state.characters.length;
  state.characters = state.characters.filter(c => c.id !== id);
  await saveState(state);
  return before !== state.characters.length;
}

export async function getSettings() {
  await ensure();
  return { ...defaultAI, ...(await readJson(settingsFile, {})) };
}

export async function saveSettings(settings) {
  await ensure();
  await atomicWrite(settingsFile, { ...defaultAI, ...settings });
  return getSettings();
}

export { dataDir, stateFile, settingsFile };
