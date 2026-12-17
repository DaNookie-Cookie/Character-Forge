const MAX_RESULT_BYTES = 30 * 1024 * 1024;

function baseUrl(value) {
  const raw = String(value || 'http://127.0.0.1:8188').trim().replace(/\/+$/, '');
  let u;
  try { u = new URL(raw); } catch { throw new Error('ComfyUI URL is invalid. Use a full URL such as http://127.0.0.1:8188.'); }
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) {
    throw new Error('ComfyUI URL must be an http:// or https:// URL without embedded credentials.');
  }
  return u.toString().replace(/\/+$/, '');
}

async function readResponse(res) {
  const txt = await res.text();
  if (!res.ok) throw new Error(`ComfyUI returned HTTP ${res.status}: ${txt.slice(0, 700)}`);
  try { return JSON.parse(txt); } catch { throw new Error(`ComfyUI returned a non-JSON response: ${txt.slice(0, 300)}`); }
}

async function fetchJson(url, options = {}, timeoutMs = 15000) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  return readResponse(res);
}

export async function listComfyCheckpoints(settings = {}) {
  const base = baseUrl(settings.comfyBaseUrl);
  const info = await fetchJson(`${base}/object_info/CheckpointLoaderSimple`);
  const values = info?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0];
  if (!Array.isArray(values)) throw new Error('Connected to ComfyUI, but it did not return CheckpointLoaderSimple checkpoint options.');
  return { baseUrl: base, checkpoints: values.map(String) };
}

export async function listComfyOptions(settings = {}) {
  const base = baseUrl(settings.comfyBaseUrl);
  const [checkpointInfo, loraInfo, samplerInfo] = await Promise.all([
    fetchJson(`${base}/object_info/CheckpointLoaderSimple`),
    fetchJson(`${base}/object_info/LoraLoader`).catch(() => ({})),
    fetchJson(`${base}/object_info/KSampler`).catch(() => ({})),
  ]);
  const pick = (obj, node, group, name) => {
    const value = obj?.[node]?.input?.[group]?.[name]?.[0];
    return Array.isArray(value) ? value.map(String) : [];
  };
  const checkpoints = pick(checkpointInfo, 'CheckpointLoaderSimple', 'required', 'ckpt_name');
  if (!checkpoints.length) throw new Error('Connected to ComfyUI, but it did not return checkpoint options.');
  return {
    baseUrl: base,
    checkpoints,
    loras: pick(loraInfo, 'LoraLoader', 'required', 'lora_name'),
    samplers: pick(samplerInfo, 'KSampler', 'required', 'sampler_name'),
    schedulers: pick(samplerInfo, 'KSampler', 'required', 'scheduler'),
  };
}

export async function probeBackends(settings = {}) {
  const lmBase = String(settings.baseUrl || 'http://127.0.0.1:1234/v1').trim().replace(/\/+$/, '');
  const [lm, comfy] = await Promise.all([
    (async () => {
      try {
        const u = new URL(lmBase);
        if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw new Error('Use an http(s) Base URL without embedded credentials.');
        const headers = {};
        if (settings.apiKey) headers.authorization = `Bearer ${settings.apiKey}`;
        const data = await fetchJson(`${lmBase}/models`, { headers }, 7000);
        return { ok: true, url: lmBase, models: Array.isArray(data.data) ? data.data.map(x => String(x.id || '')).filter(Boolean) : [], message: 'LM Studio / OpenAI-compatible endpoint responded.' };
      } catch (e) { return { ok: false, url: lmBase, message: e?.message || String(e) }; }
    })(),
    (async () => {
      let comfyBase = String(settings.comfyBaseUrl || 'http://127.0.0.1:8188').trim();
      try {
        comfyBase = baseUrl(comfyBase);
        const data = await fetchJson(`${comfyBase}/system_stats`, {}, 7000);
        const devices = data?.devices || [];
        const names = devices.map(d => d?.name || d?.type).filter(Boolean);
        return { ok: true, url: comfyBase, devices: names, message: `ComfyUI responded${names.length ? ` (${names.join(', ')})` : ''}.` };
      } catch (e) { return { ok: false, url: comfyBase, message: e?.message || String(e) }; }
    })(),
  ]);
  return { lmstudio: lm, comfyui: comfy };
}

function safeNumber(value, fallback, min, max, integer = false) {
  let n = Number(value);
  if (!Number.isFinite(n)) n = fallback;
  n = Math.max(min, Math.min(max, n));
  return integer ? Math.round(n) : n;
}

function safeJsonClone(value) {
  try { return JSON.parse(JSON.stringify(value)); } catch { throw new Error('Custom workflow must be valid JSON.'); }
}

function normalizeWorkflowObject(value) {
  let workflow = value;
  if (workflow && typeof workflow === 'object' && workflow.prompt && typeof workflow.prompt === 'object') workflow = workflow.prompt;
  if (!workflow || typeof workflow !== 'object' || Array.isArray(workflow) || !Object.keys(workflow).length) {
    throw new Error('Custom workflow must be a non-empty ComfyUI API-format JSON object (the graph saved in API format).');
  }
  for (const [id, node] of Object.entries(workflow)) {
    if (!node || typeof node !== 'object' || typeof node.class_type !== 'string' || !node.inputs || typeof node.inputs !== 'object') {
      throw new Error(`Custom workflow node ${id} is not in ComfyUI API format. Use Save (API format) from ComfyUI.`);
    }
  }
  return workflow;
}

function replaceWorkflowTokens(value, tokens) {
  if (typeof value === 'string') {
    let out = value;
    for (const [key, replacement] of Object.entries(tokens)) out = out.split(`{{${key}}}`).join(String(replacement));
    return out;
  }
  if (Array.isArray(value)) return value.map(item => replaceWorkflowTokens(item, tokens));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceWorkflowTokens(item, tokens)]));
  return value;
}

function applyCustomOverrides(workflow, overrides) {
  if (!Array.isArray(overrides)) return;
  for (const row of overrides.slice(0, 100)) {
    const nodeId = String(row?.nodeId ?? '').trim();
    const inputKey = String(row?.input ?? '').trim();
    if (!nodeId || !inputKey || ['__proto__', 'constructor', 'prototype'].includes(inputKey) || !Object.prototype.hasOwnProperty.call(workflow, nodeId)) continue;
    const node = workflow[nodeId];
    if (!node.inputs || typeof node.inputs !== 'object') node.inputs = {};
    let value = row.value;
    if (typeof value === 'string') {
      try { value = JSON.parse(value); } catch { /* keep unquoted value as a string */ }
    }
    node.inputs[inputKey] = value;
  }
}

function makeWorkflow(payload, settings, uploadedReference = null) {
  const checkpoint = String(payload.checkpoint || '').trim();
  if (!checkpoint) throw new Error('Select a ComfyUI checkpoint before generating an image.');
  const promptText = String(payload.prompt || '').trim();
  if (!promptText) throw new Error('Enter an image prompt first.');
  if (promptText.length > 12000) throw new Error('The image prompt is too long (maximum 12,000 characters).');
  const negative = String(payload.negativePrompt ?? settings.comfyNegativePrompt ?? 'low quality, blurry, malformed anatomy, extra digits, watermark, text').slice(0, 12000);
  const width = Math.round(safeNumber(payload.width, settings.comfyWidth || 1024, 64, 2048, true) / 8) * 8;
  const height = Math.round(safeNumber(payload.height, settings.comfyHeight || 1024, 64, 2048, true) / 8) * 8;
  const steps = safeNumber(payload.steps, settings.comfySteps || 28, 1, 100, true);
  const cfg = safeNumber(payload.cfg, settings.comfyCfg || 7, 1, 30);
  const sampler = String(payload.sampler || settings.comfySampler || 'euler').slice(0, 80);
  const scheduler = String(payload.scheduler || settings.comfyScheduler || 'normal').slice(0, 80);
  const seedValue = payload.seed === null || payload.seed === undefined || String(payload.seed).trim() === '' ? NaN : Number(payload.seed);
  const seed = Number.isSafeInteger(seedValue) && seedValue >= 0 ? seedValue : Math.floor(Math.random() * 2 ** 32);
  const denoise = safeNumber(payload.denoise, 0.65, 0.01, 1);
  const loras = Array.isArray(payload.loras) ? payload.loras.filter(x => x && String(x.name || '').trim()).slice(0, 12).map(x => ({
    name: String(x.name).slice(0, 500), strengthModel: safeNumber(x.strengthModel, 1, -10, 10), strengthClip: safeNumber(x.strengthClip, 1, -10, 10),
  })) : [];
  const custom = String(payload.customWorkflow || '').trim();
  let workflow;
  if (custom) {
    let parsed;
    try { parsed = JSON.parse(custom); } catch { throw new Error('Custom workflow JSON is invalid. Fix its syntax or turn off Custom API workflow.'); }
    workflow = normalizeWorkflowObject(safeJsonClone(parsed));
    const tokens = { PROMPT: promptText, NEGATIVE_PROMPT: negative, CHECKPOINT: checkpoint, WIDTH: width, HEIGHT: height, SEED: seed, STEPS: steps, CFG: cfg, SAMPLER: sampler, SCHEDULER: scheduler, DENOISE: denoise, REFERENCE_IMAGE: uploadedReference?.comfyName || '' };
    workflow = replaceWorkflowTokens(workflow, tokens);
    let checkpointNodes = 0;
    for (const node of Object.values(workflow)) {
      if (node.class_type === 'CheckpointLoaderSimple') { node.inputs.ckpt_name = checkpoint; checkpointNodes++; }
    }
    if (!checkpointNodes) throw new Error('Custom workflow must contain at least one CheckpointLoaderSimple node so the required selected checkpoint is actually used.');
    if (uploadedReference) {
      const imageNodes = Object.values(workflow).filter(node => node.class_type === 'LoadImage');
      if (!imageNodes.length) throw new Error('A reference image was selected, but the custom workflow has no LoadImage node. Add a LoadImage node and connect it in ComfyUI, then export in API format.');
      const first = imageNodes[0];
      first.inputs.image = uploadedReference.comfyName;
    }
    applyCustomOverrides(workflow, payload.nodeOverrides);
  } else {
    workflow = {};
    const add = (id, class_type, inputs) => { workflow[String(id)] = { class_type, inputs }; return String(id); };
    add(1, 'CheckpointLoaderSimple', { ckpt_name: checkpoint });
    let prevModel = '1', prevClip = '1', id = 2;
    for (const lora of loras) {
      const next = String(id++);
      add(next, 'LoraLoader', { lora_name: lora.name, strength_model: lora.strengthModel, strength_clip: lora.strengthClip, model: [prevModel, 0], clip: [prevClip, 1] });
      prevModel = next; prevClip = next;
    }
    const positiveId = String(id++); add(positiveId, 'CLIPTextEncode', { text: promptText, clip: [prevClip, 1] });
    const negativeId = String(id++); add(negativeId, 'CLIPTextEncode', { text: negative, clip: [prevClip, 1] });
    let latent;
    if (uploadedReference) {
      const loadId = String(id++); add(loadId, 'LoadImage', { image: uploadedReference.comfyName });
      const scaleId = String(id++); add(scaleId, 'ImageScale', { upscale_method: 'lanczos', width, height, crop: 'center', image: [loadId, 0] });
      latent = String(id++); add(latent, 'VAEEncode', { pixels: [scaleId, 0], vae: ['1', 2] });
    } else latent = String(id++), add(latent, 'EmptyLatentImage', { width, height, batch_size: 1 });
    const samplerId = String(id++); add(samplerId, 'KSampler', { seed, steps, cfg, sampler_name: sampler, scheduler, denoise: uploadedReference ? denoise : 1, model: [prevModel, 0], positive: [positiveId, 0], negative: [negativeId, 0], latent_image: [latent, 0] });
    const decodeId = String(id++); add(decodeId, 'VAEDecode', { samples: [samplerId, 0], vae: ['1', 2] });
    add(id++, 'SaveImage', { filename_prefix: 'CharacterForge', images: [decodeId, 0] });
  }
  const effective = { checkpoint, prompt: promptText, negativePrompt: negative, width, height, steps, cfg, sampler, scheduler, seed, denoise: uploadedReference ? denoise : 1, loras, referenceImage: uploadedReference?.name || null, workflowMode: custom ? 'custom-api' : 'built-in', customNodeOverrides: Array.isArray(payload.nodeOverrides) ? payload.nodeOverrides.length : 0 };
  return { workflow, settings: effective };
}

async function uploadReferenceImage(base, dataUrl, filename = 'character-forge-reference.png') {
  if (!dataUrl) return null;
  const match = String(dataUrl).match(/^data:(image\/(?:png|jpeg|webp|gif|bmp));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) throw new Error('Reference image must be a PNG, JPEG, WebP, GIF, or BMP image.');
  const mime = match[1].toLowerCase();
  const buffer = Buffer.from(match[2].replace(/\s/g, ''), 'base64');
  if (!buffer.length || buffer.length > MAX_RESULT_BYTES) throw new Error('Reference image is empty or larger than the 30 MB limit.');
  const safeName = String(filename || 'character-forge-reference.png').replace(/[^a-z0-9._-]/gi, '_').slice(-120) || 'character-forge-reference.png';
  const form = new FormData();
  form.append('image', new Blob([buffer], { type: mime }), safeName);
  form.append('type', 'input');
  form.append('overwrite', 'true');
  const response = await fetch(`${base}/upload/image`, { method: 'POST', body: form, signal: AbortSignal.timeout(60000) });
  const uploaded = await readResponse(response);
  if (!uploaded.name) throw new Error('ComfyUI received the reference image but did not return its stored filename.');
  const comfyName = [uploaded.subfolder, uploaded.name].filter(Boolean).join('/');
  return { name: safeName, comfyName, subfolder: uploaded.subfolder || '', type: uploaded.type || 'input' };
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function generateComfyImage(settings, payload, onProgress = () => {}) {
  const base = baseUrl(settings.comfyBaseUrl);
  if (!String(payload.checkpoint || '').trim()) throw new Error('Select a ComfyUI checkpoint before generating an image.');
  if (!String(payload.prompt || '').trim()) throw new Error('Enter an image prompt first.');
  const uploadedReference = payload.referenceImageDataUrl ? await uploadReferenceImage(base, payload.referenceImageDataUrl, payload.referenceImageName) : null;
  const { workflow, settings: effective } = makeWorkflow(payload, settings, uploadedReference);
  onProgress({ stage: 'submitting', message: uploadedReference ? 'Reference image uploaded. Submitting workflow to ComfyUI…' : 'Submitting workflow to ComfyUI…', settings: effective });
  const submitted = await fetchJson(`${base}/prompt`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: workflow, client_id: 'character-forge' }),
  }, 30000);
  const promptId = String(submitted.prompt_id || '');
  if (!promptId) {
    const detail = submitted.error?.message || submitted.error || submitted.node_errors || JSON.stringify(submitted);
    throw new Error(`ComfyUI did not accept the workflow: ${JSON.stringify(detail).slice(0, 1200)}`);
  }
  onProgress({ stage: 'running', message: 'ComfyUI is generating the image…', promptId, settings: effective });
  const deadline = Date.now() + 15 * 60 * 1000;
  let history;
  while (Date.now() < deadline) {
    await sleep(1200);
    try {
      const response = await fetchJson(`${base}/history/${encodeURIComponent(promptId)}`, {}, 20000);
      history = response?.[promptId] || response?.[String(promptId)];
    } catch (e) {
      // Temporary history fetch errors are often transient while a long render is running.
      if (Date.now() + 20000 >= deadline) throw e;
      continue;
    }
    if (!history) continue;
    const status = history.status || {};
    if (status.status_str === 'error' || status.completed === false && Array.isArray(status.messages) && status.messages.some(m => JSON.stringify(m).includes('execution_error'))) {
      throw new Error(`ComfyUI generation failed: ${JSON.stringify(status.messages || status).slice(0, 1400)}`);
    }
    const imageOutput = Object.values(history.outputs || {}).flatMap(o => Array.isArray(o.images) ? o.images : [])[0];
    if (!imageOutput) {
      if (status.completed === true || status.status_str === 'success') throw new Error('ComfyUI finished the workflow but did not return an image. Check that the workflow has a SaveImage node.');
      continue;
    }
    onProgress({ stage: 'downloading', message: 'Retrieving generated image from ComfyUI…', promptId, settings: effective });
    const u = new URL(`${base}/view`);
    u.searchParams.set('filename', String(imageOutput.filename || ''));
    u.searchParams.set('subfolder', String(imageOutput.subfolder || ''));
    u.searchParams.set('type', String(imageOutput.type || 'output'));
    const response = await fetch(u, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`Could not retrieve the ComfyUI output (HTTP ${response.status}).`);
    const mime = (response.headers.get('content-type') || '').split(';')[0].toLowerCase();
    if (!mime.startsWith('image/')) throw new Error(`ComfyUI output was not an image (${mime || 'unknown content type'}).`);
    const array = await response.arrayBuffer();
    if (array.byteLength > MAX_RESULT_BYTES) throw new Error('Generated image exceeds the 30 MB transfer limit. Reduce its resolution in Image Studio.');
    const dataUrl = `data:${mime};base64,${Buffer.from(array).toString('base64')}`;
    onProgress({ stage: 'complete', message: 'Image generated.', promptId, settings: effective });
    return { promptId, image: dataUrl, mime, filename: String(imageOutput.filename || 'character-forge-image.png'), settings: effective };
  }
  throw new Error('ComfyUI did not finish within 15 minutes. Check the ComfyUI queue and server logs.');
}
