function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const KEY = 'orvieto_panoramas';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); }
  catch { return []; }
}

function save(arr) {
  localStorage.setItem(KEY, JSON.stringify(arr));
}

export const PanoramaDB = {
  list(sortField = 'order') {
    return load().sort((a, b) => (a[sortField] ?? 0) - (b[sortField] ?? 0));
  },
  get(id) {
    return load().find(p => p.id === id) || null;
  },
  create(data) {
    const arr = load();
    const item = { id: uuid(), created_at: new Date().toISOString(), ...data };
    arr.push(item);
    save(arr);
    return item;
  },
  update(id, data) {
    const arr = load();
    const idx = arr.findIndex(p => p.id === id);
    if (idx === -1) throw new Error('Panorama not found');
    arr[idx] = { ...arr[idx], ...data };
    save(arr);
    return arr[idx];
  },
  delete(id) {
    save(load().filter(p => p.id !== id));
  },
  // Bulk operations for data-package import.
  replaceAll(arr) {
    save(Array.isArray(arr) ? arr : []);
  },
  upsertMany(arr) {
    const byId = Object.fromEntries(load().map(p => [p.id, p]));
    (arr || []).forEach(p => { if (p && p.id) byId[p.id] = { ...byId[p.id], ...p }; });
    save(Object.values(byId));
  },
};
