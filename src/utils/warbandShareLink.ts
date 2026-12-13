import type { Warband } from '../types/game';

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Strips transient active battle/aftermath state and creates a clean shareable snapshot.
 */
function buildSharePayload(warband: Warband): Warband {
  return {
    ...warband,
    activeBattle: null,
    activeAftermath: null,
  };
}

function sanitizeImportedWarband(parsed: Warband): Warband {
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !parsed.name ||
    !parsed.factionId ||
    !Array.isArray(parsed.fighters)
  ) {
    throw new Error('Invalid warband data in link');
  }
  return {
    ...parsed,
    id: `wb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    activeBattle: null,
    activeAftermath: null,
  };
}

/**
 * Generates a short Cloudflare KV-backed URL (`https://bdc.palanka.org/?s=abc1234`),
 * falling back to compressed inline URL (`?warband=z1...`) if offline or unavailable.
 */
export async function createShortWarbandLink(warband: Warband): Promise<{ url: string; isShort: boolean }> {
  const payload = buildSharePayload(warband);
  try {
    const res = await fetch('/api/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = (await res.json()) as { id?: string; url?: string };
      if (data?.url) {
        return { url: data.url, isShort: true };
      }
      if (data?.id && typeof window !== 'undefined') {
        return { url: `${window.location.origin}/?s=${data.id}`, isShort: true };
      }
    }
  } catch {
    // Offline or API unavailable -> fall back to inline link
  }
  const fallbackUrl = await encodeWarbandShareLink(payload);
  return { url: fallbackUrl, isShort: false };
}

export async function fetchWarbandFromShortId(shortId: string): Promise<Warband> {
  const res = await fetch(`/api/share/${encodeURIComponent(shortId)}`);
  if (!res.ok) {
    throw new Error(`Short link not found (${res.status})`);
  }
  const parsed = (await res.json()) as Warband;
  return sanitizeImportedWarband(parsed);
}

export async function encodeWarbandShareLink(warband: Warband, origin?: string): Promise<string> {
  const json = JSON.stringify(buildSharePayload(warband));
  const rawBytes = new TextEncoder().encode(json);

  let param: string;
  try {
    if (typeof CompressionStream !== 'undefined') {
      const stream = new Blob([rawBytes.buffer as ArrayBuffer])
        .stream()
        .pipeThrough(new CompressionStream('deflate-raw'));
      const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
      param = `z1.${toBase64Url(compressed)}`;
    } else {
      param = `p1.${toBase64Url(rawBytes)}`;
    }
  } catch {
    param = `p1.${toBase64Url(rawBytes)}`;
  }

  const base =
    origin ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://bdc.palanka.org/');
  const url = new URL(base);
  url.searchParams.set('warband', param);
  return url.toString();
}

export async function decodeWarbandFromParam(param: string): Promise<Warband> {
  if (!param) throw new Error('Empty warband parameter');

  let jsonBytes: Uint8Array;
  if (param.startsWith('z1.')) {
    const compressed = fromBase64Url(param.slice(3));
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Browser does not support DecompressionStream');
    }
    const stream = new Blob([compressed.buffer as ArrayBuffer])
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'));
    jsonBytes = new Uint8Array(await new Response(stream).arrayBuffer());
  } else if (param.startsWith('p1.')) {
    jsonBytes = fromBase64Url(param.slice(3));
  } else {
    throw new Error('Unsupported warband link format');
  }

  const parsed = JSON.parse(new TextDecoder().decode(jsonBytes)) as Warband;
  return sanitizeImportedWarband(parsed);
}
