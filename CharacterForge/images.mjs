import { assertSafeUrl } from './sources.mjs';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  'image/jpeg','image/png','image/webp','image/gif','image/avif','image/bmp','image/tiff'
]);

function decodeEntities(text) {
  return String(text || '')
    .replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x2F;/gi, '/').replace(/&#47;/gi, '/');
}

function unescapeJsonUrl(value) {
  return decodeEntities(String(value || ''))
    .replace(/\\u002F/gi, '/')
    .replace(/\\\//g, '/')
    .replace(/\\u0026/gi, '&')
    .replace(/\\u003D/gi, '=')
    .replace(/\\u003F/gi, '?');
}

function extractMetaImage(html) {
  const candidates = [];
  const tags = String(html || '').match(/<meta\s+[^>]*>/gi) || [];
  for (const tag of tags) {
    const property = tag.match(/(?:property|name)=["']([^"']+)["']/i)?.[1]?.toLowerCase();
    if (!property || !['og:image','og:image:secure_url','twitter:image','twitter:image:src'].includes(property)) continue;
    const content = tag.match(/content=["']([^"']+)["']/i)?.[1];
    if (content) candidates.push(decodeEntities(content));
  }
  const jsonRe = /(?:\"(?:image_url|imageUrl|contentUrl|url)\"\s*:\s*\"(https?:\\?\/\\?\/[^\"']+)\"|https?:\/\/i\.pinimg\.com\/[^\"'\s\\]+)/gi;
  for (const m of String(html || '').matchAll(jsonRe)) {
    const value = unescapeJsonUrl(m[1] || m[0]);
    if (/^https?:\/\//i.test(value)) candidates.push(value);
  }
  return candidates.find(u => /\.(?:jpe?g|png|webp|gif|avif)(?:[?#]|$)/i.test(u) || /pinimg\.com/i.test(u)) || candidates[0] || '';
}

async function fetchWithSafeRedirects(rawUrl, { accept='*/*' } = {}) {
  let u = await assertSafeUrl(rawUrl);
  for (let i = 0; i < 5; i++) {
    const res = await fetch(u, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'user-agent': 'CharacterForge/1.0 (+local character image resolver)',
        accept,
      },
      signal: AbortSignal.timeout(30000),
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      u = await assertSafeUrl(new URL(res.headers.get('location'), u).href);
      continue;
    }
    return { res, url: u };
  }
  throw new Error('Too many redirects while resolving the image URL.');
}

async function readBytes(res) {
  const len = Number(res.headers.get('content-length') || 0);
  if (len > MAX_IMAGE_BYTES) throw new Error('Image is larger than the 8 MB safety limit.');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_IMAGE_BYTES) throw new Error('Image is larger than the 8 MB safety limit.');
  return buf;
}

export async function fetchCharacterImage(rawUrl) {
  const first = await fetchWithSafeRedirects(rawUrl, { accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8' });
  const type = (first.res.headers.get('content-type') || '').split(';')[0].toLowerCase();
  if (type.startsWith('image/') && type !== 'image/svg+xml') {
    const buf = await readBytes(first.res);
    return {
      data_url: `data:${type};base64,${buf.toString('base64')}`,
      source_url: rawUrl,
      resolved_url: first.url.href,
      content_type: type,
      bytes: buf.length,
      source_kind: 'direct-image',
    };
  }

  const html = await first.res.text();
  const imageUrl = extractMetaImage(html);
  if (!imageUrl) throw new Error('Could not find an image in that page. Use a direct image URL or a Pinterest Pin URL.');
  const second = await fetchWithSafeRedirects(imageUrl, { accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8' });
  const imageType = (second.res.headers.get('content-type') || '').split(';')[0].toLowerCase();
  if (!imageType.startsWith('image/') || imageType === 'image/svg+xml') throw new Error('The resolved URL did not return a supported raster image.');
  if (!ALLOWED_TYPES.has(imageType)) throw new Error(`Unsupported image type: ${imageType}`);
  const buf = await readBytes(second.res);
  return {
    data_url: `data:${imageType};base64,${buf.toString('base64')}`,
    source_url: rawUrl,
    resolved_url: second.url.href,
    content_type: imageType,
    bytes: buf.length,
    source_kind: /(?:^|\.)pinterest\./i.test(new URL(rawUrl).hostname) || /pin\.it/i.test(new URL(rawUrl).hostname) ? 'pinterest-pin' : 'web-page',
  };
}
