const prefix = 'pakkom-lab:';
const database = 'pakkom-lab-datasets-v1';

export function readSetting(key, fallback) {
  const raw = localStorage.getItem(prefix + key);
  return raw === null ? fallback : JSON.parse(raw);
}

export function saveSetting(key, value) {
  localStorage.setItem(prefix + key, JSON.stringify(value));
}

function openDataset() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('samples', {keyPath: 'id'});
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function datasetOperation(mode, operation) {
  const db = await openDataset();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('samples', mode);
      const request = operation(tx.objectStore('samples'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const listSamples = () => datasetOperation('readonly', store => store.getAll());
export const saveSample = sample => datasetOperation('readwrite', store => store.put(sample));

export async function resetLab() {
  await datasetOperation('readwrite', store => store.clear());
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(prefix)) localStorage.removeItem(key);
  }
}
