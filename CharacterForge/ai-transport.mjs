import http from 'node:http';
import https from 'node:https';

// Local models can take many minutes to produce the first response byte when
// generating thousands of tokens at only a few tokens per second. Node fetch's
// built-in Undici client has a 300-second header timeout, so use node:http(s)
// with an explicit total AI-request timeout instead.
const configured = Number.parseInt(process.env.CHARACTER_FORGE_AI_TIMEOUT_MS || '', 10);
export const AI_REQUEST_TIMEOUT_MS = Number.isFinite(configured) && configured >= 1_000
  ? Math.min(configured, 3 * 60 * 60 * 1000)
  : 90 * 60 * 1000;

export async function fetchAi(target, options = {}) {
  let parsed;
  try { parsed = new URL(target); }
  catch { throw new Error('AI backend URL is invalid. Check the LM Studio Base URL in Character Forge Settings.'); }
  const transport = parsed.protocol === 'https:' ? https : parsed.protocol === 'http:' ? http : null;
  if (!transport) throw new Error(`Unsupported AI backend URL protocol: ${parsed.protocol}`);
  const minutes = Math.max(1, Math.ceil(AI_REQUEST_TIMEOUT_MS / 60_000));
  const timeoutError = () => {
    const error = new Error(`AI request exceeded its ${minutes}-minute timeout. Character Forge now allows slow local-model responses up to ${minutes} minutes. Reduce the requested output length or check the LM Studio server and model status.`);
    error.code = 'CHARACTER_FORGE_AI_TIMEOUT';
    return error;
  };

  return await new Promise((resolve, reject) => {
    let timer;
    let settled = false;
    let abortListener;
    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (options.signal && abortListener) options.signal.removeEventListener('abort', abortListener);
    };
    const fail = error => {
      if (settled) return;
      settled = true;
      cleanup();
      const code = error?.code;
      if (code === 'CHARACTER_FORGE_AI_TIMEOUT') reject(error);
      else if (code === 'ECONNREFUSED') reject(new Error(`Cannot connect to the AI backend at ${parsed.origin}. Make sure LM Studio is running and its server is enabled.`));
      else reject(error);
    };

    const req = transport.request(parsed, {
      method: options.method || 'GET',
      headers: options.headers || {},
    }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(Buffer.from(chunk)));
      response.on('error', fail);
      response.on('end', () => {
        if (settled) return;
        settled = true;
        cleanup();
        const text = Buffer.concat(chunks).toString('utf8');
        const status = response.statusCode || 0;
        resolve({
          ok: status >= 200 && status < 300,
          status,
          statusText: response.statusMessage || '',
          headers: response.headers,
          text: async () => text,
          json: async () => JSON.parse(text),
        });
      });
    });

    timer = setTimeout(() => req.destroy(timeoutError()), AI_REQUEST_TIMEOUT_MS);
    req.on('error', fail);
    if (options.signal) {
      abortListener = () => req.destroy(options.signal.reason instanceof Error ? options.signal.reason : new Error('AI request was cancelled.'));
      if (options.signal.aborted) abortListener();
      else options.signal.addEventListener('abort', abortListener, { once: true });
    }
    req.end(options.body);
  });
}
