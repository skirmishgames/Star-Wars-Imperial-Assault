// Your own missions and campaigns, kept in this browser.
const DB_NAME = 'swia-missions';
const STORE = 'items';
let dbp = null;

function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
      req.onsuccess = () => res(req.result);
      req.onerror = () => { dbp = null; rej(req.error); };
    });
  }
  return dbp;
}

function tx(mode, fn) {
  return db().then((d) => new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => res(r && 'result' in r ? r.result : undefined);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));
}

export const items = {
  all: () => tx('readonly', (s) => s.getAll()).then((l) => (l || []).sort((a, b) => String(b.updated).localeCompare(String(a.updated)))),
  get: (id) => tx('readonly', (s) => s.get(id)),
  put: (item) => { item.updated = new Date().toISOString(); return tx('readwrite', (s) => s.put(item)); },
  remove: (id) => tx('readwrite', (s) => s.delete(id)),
};

/** Save a file to the person's device. */
export function download(name, data, type = 'application/json') {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
