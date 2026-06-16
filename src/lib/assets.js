import { putFile, getFile } from './fileStore';

// All uploaded media (photos, PDFs) live in IndexedDB and are referenced from
// scene records by an `idb://<key>` string. External URLs and inline data URLs
// pass through untouched, so previously-pasted links keep working.

const PREFIX = 'idb://';
const urlCache = new Map(); // ref -> objectURL (per session)

export const isRef = (s) => typeof s === 'string' && s.startsWith(PREFIX);
export const refKey = (ref) => (isRef(ref) ? ref.slice(PREFIX.length) : null);

function newKey(prefix = 'asset') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/** Store a File/Blob in IndexedDB; returns an `idb://<key>` reference. */
export async function storeAsset(file, prefix = 'asset') {
  const key = newKey(prefix);
  await putFile(key, file);
  return PREFIX + key;
}

/** Resolve a stored ref to a usable object URL. URLs/data URLs pass through. */
export async function resolveAsset(ref) {
  if (!ref || !isRef(ref)) return ref || '';
  if (urlCache.has(ref)) return urlCache.get(ref);
  const blob = await getFile(refKey(ref));
  if (!blob) return '';
  const url = URL.createObjectURL(blob);
  urlCache.set(ref, url);
  return url;
}

/** Resolve the media fields of a scene to usable URLs (for display/rendering). */
export async function resolvePanoramaMedia(p) {
  const [image_url, thumbnail_url, cadastral_map_url] = await Promise.all([
    resolveAsset(p.image_url),
    resolveAsset(p.thumbnail_url),
    resolveAsset(p.cadastral_map_url),
  ]);
  return { ...p, image_url, thumbnail_url, cadastral_map_url };
}

export async function resolveAllMedia(list) {
  return Promise.all((list || []).map(resolvePanoramaMedia));
}
