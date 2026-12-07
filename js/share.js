import { isValidAppData, migrateAppData } from './storage.js';

function bytesToBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encodeDataToShareHash(data, { includeHistory = true } = {}) {
  const payloadData = includeHistory
    ? data
    : {
        ...data,
        tasks: (data.tasks || []).map((t) => ({
          ...t,
          lastDoneAt: null,
          history: []
        }))
      };

  const json = JSON.stringify(payloadData);
  const rawBytes = new TextEncoder().encode(json);

  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    writer.write(rawBytes);
    writer.close();
    const compressedBuffer = await new Response(cs.readable).arrayBuffer();
    const compressedBytes = new Uint8Array(compressedBuffer);
    return `gz.${bytesToBase64Url(compressedBytes)}`;
  }

  return `raw.${bytesToBase64Url(rawBytes)}`;
}

export async function decodeDataFromShareHash(hashStr) {
  if (!hashStr || !hashStr.startsWith('#import=')) return null;
  const token = hashStr.slice('#import='.length).trim();
  if (!token) return null;

  let jsonText = '';
  if (token.startsWith('gz.')) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('お使いのブラウザは圧縮データの展開に対応していません');
    }
    const bytes = base64UrlToBytes(token.slice(3));
    const ds = new DecompressionStream('gzip');
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const decompressedBuffer = await new Response(ds.readable).arrayBuffer();
    jsonText = new TextDecoder().decode(decompressedBuffer);
  } else if (token.startsWith('raw.')) {
    const bytes = base64UrlToBytes(token.slice(4));
    jsonText = new TextDecoder().decode(bytes);
  } else {
    throw new Error('共有URLの形式が正しくありません');
  }

  const parsed = JSON.parse(jsonText);
  if (!isValidAppData(parsed)) {
    throw new Error('有効なマドログデータではありません');
  }
  return migrateAppData(parsed);
}

export function buildShareUrl(hashToken) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#import=${hashToken}`;
}

export function clearUrlHash() {
  if (window.location.hash) {
    history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }
}
