import { PanoramaDB } from '@/lib/db';
import { storeAsset } from '@/lib/assets';

export const Panorama = {
  list: (sortField = 'order') => Promise.resolve(PanoramaDB.list(sortField)),
  get: (id) => Promise.resolve(PanoramaDB.get(id)),
  create: (data) => Promise.resolve(PanoramaDB.create(data)),
  update: (id, data) => Promise.resolve(PanoramaDB.update(id, data)),
  delete: (id) => Promise.resolve(PanoramaDB.delete(id)),
};

// Uploaded files are stored in IndexedDB (persistent, no size limit) and the
// scene keeps an `idb://<key>` reference. This fixes large photos previously
// lost as session-only blob URLs.
export async function uploadFile(file) {
  const file_url = await storeAsset(file, 'img');
  return { file_url, isSessionOnly: false };
}
