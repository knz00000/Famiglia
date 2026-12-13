const DB = 'casa', STORE = 'kv';
let dbPromise;

function open() {
  return dbPromise ??= new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function run(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => res(req?.result);
    t.onerror = t.onabort = () => rej(t.error);
  });
}

export const get = (key, fallback) => run('readonly', s => s.get(key)).then(v => v === undefined ? fallback : v);
export const set = (key, value) => run('readwrite', s => s.put(value, key));

export async function exportAll() {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE);
    const s = t.objectStore(STORE);
    const keys = s.getAllKeys(), values = s.getAll();
    t.oncomplete = () => res(Object.fromEntries(keys.result.map((k, i) => [k, values.result[i]])));
    t.onerror = () => rej(t.error);
  });
}

export const importAll = data => run('readwrite', s => {
  s.clear();
  for (const [k, v] of Object.entries(data)) s.put(v, k);
});//
//  store.js
//  
//
//  Created by Enzo Lavolta on 13/12/2026.
//

