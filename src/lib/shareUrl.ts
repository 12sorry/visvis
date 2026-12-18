import type { DataFormat } from '../types/data';

export interface SharePayload {
  format: DataFormat;
  text: string;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encodeShareHash(payload: SharePayload): Promise<string> {
  const json = JSON.stringify(payload);
  const rawBytes = new TextEncoder().encode(json);

  if (typeof CompressionStream !== 'undefined') {
    try {
      const stream = new Blob([rawBytes])
        .stream()
        .pipeThrough(new CompressionStream('deflate-raw'));
      const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
      return `#v1z=${toBase64Url(compressed)}`;
    } catch {
      // Fallback to uncompressed encoding
    }
  }

  return `#v1=${toBase64Url(rawBytes)}`;
}

export async function decodeShareHash(hash: string): Promise<SharePayload | null> {
  if (!hash) return null;
  try {
    if (hash.startsWith('#v1z=')) {
      const bytes = fromBase64Url(hash.slice(5));
      if (typeof DecompressionStream === 'undefined') return null;
      const stream = new Blob([bytes as BlobPart])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'));
      const decompressed = await new Response(stream).text();
      return JSON.parse(decompressed) as SharePayload;
    }
    if (hash.startsWith('#v1=')) {
      const bytes = fromBase64Url(hash.slice(4));
      const text = new TextDecoder().decode(bytes);
      return JSON.parse(text) as SharePayload;
    }
  } catch {
    return null;
  }
  return null;
}
