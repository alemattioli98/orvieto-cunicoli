import { PanoramaDB } from './db';
import { getFile, putFile } from './fileStore';
import { isRef, refKey } from './assets';

// A "data package" bundles every scene plus all referenced binary files
// (photos in IndexedDB, visura/sezione PDFs) into one portable JSON file, so a
// team can share and sync the whole tour offline.

const PKG_VERSION = 1;

async function blobToBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin);
}

function base64ToBlob(b64, type) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: type || 'application/octet-stream' });
}

// Collect every file key referenced by a scene (image refs + PDF keys),
// including per-pin attachments inside info_hotspots.
function sceneFileKeys(p) {
  const keys = [];
  ['image_url', 'thumbnail_url', 'cadastral_map_url'].forEach((f) => {
    if (isRef(p[f])) keys.push(refKey(p[f]));
  });
  ['visura_pdf_key', 'sezione_pdf_key'].forEach((f) => {
    if (p[f]) keys.push(p[f]);
  });
  (p.info_hotspots || []).forEach((h) => {
    if (isRef(h.image_url)) keys.push(refKey(h.image_url));
    if (h.pdf_key) keys.push(h.pdf_key);
  });
  return keys;
}

export async function exportPackage() {
  const scenes = PanoramaDB.list('order');
  const keys = [...new Set(scenes.flatMap(sceneFileKeys))];
  const files = {};
  for (const key of keys) {
    const blob = await getFile(key);
    if (blob) files[key] = { type: blob.type, data: await blobToBase64(blob) };
  }
  const pkg = { format: 'orvieto-package', version: PKG_VERSION, exportedAt: new Date().toISOString(), scenes, files };
  const blob = new Blob([JSON.stringify(pkg)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `orvieto-cunicoli-${stamp}.orvieto.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return { scenes: scenes.length, files: Object.keys(files).length };
}

/**
 * Import a package. mode 'replace' overwrites all scenes; 'merge' upserts by id.
 * Files are always written into IndexedDB under their original keys, so scene
 * references keep matching.
 */
export async function importPackage(file, mode = 'replace') {
  const text = await file.text();
  const pkg = JSON.parse(text);
  if (pkg?.format !== 'orvieto-package' || !Array.isArray(pkg.scenes)) {
    throw new Error('File non valido: non è un pacchetto dati Orvieto.');
  }
  // Restore files first so references resolve.
  const entries = Object.entries(pkg.files || {});
  for (const [key, f] of entries) {
    await putFile(key, base64ToBlob(f.data, f.type));
  }
  if (mode === 'merge') PanoramaDB.upsertMany(pkg.scenes);
  else PanoramaDB.replaceAll(pkg.scenes);
  return { scenes: pkg.scenes.length, files: entries.length, mode };
}
