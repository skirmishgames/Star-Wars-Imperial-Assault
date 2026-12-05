// Browser storage: custom cards in IndexedDB, print queue and settings in localStorage.
const DB_NAME = 'swia-cards';
const STORE = 'cards';
let dbp = null;

function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
  }
  return dbp;
}

function tx(mode, fn) {
  return db().then((d) => new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const s = t.objectStore(STORE);
    const r = fn(s);
    t.oncomplete = () => res(r && 'result' in r ? r.result : undefined);
    t.onerror = () => rej(t.error);
  }));
}

export const cards = {
  all: () => tx('readonly', (s) => s.getAll()).then((l) => (l || []).sort((a, b) => (b.updated || 0) - (a.updated || 0))),
  get: (id) => tx('readonly', (s) => s.get(id)),
  put: (c) => { c.updated = Date.now(); return tx('readwrite', (s) => s.put(c)); },
  remove: (id) => tx('readwrite', (s) => s.delete(id)),
};

export function newId() {
  return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// Print queue: [{ src: 'iacp' | 'custom', id, qty }]
const QKEY = 'swia-queue';
const SKEY = 'swia-settings';

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function write(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* storage full or blocked */ }
}

const listeners = new Set();
export const queue = {
  items: () => read(QKEY, []),
  qty(src, id) { return (queue.items().find((q) => q.src === src && q.id === id) || {}).qty || 0; },
  set(src, id, qty) {
    let l = queue.items().filter((q) => !(q.src === src && q.id === id));
    if (qty > 0) {
      const old = queue.items().findIndex((q) => q.src === src && q.id === id);
      const item = { src, id, qty: Math.min(99, qty) };
      if (old >= 0) l.splice(old, 0, item); else l.push(item);
    }
    write(QKEY, l);
    listeners.forEach((f) => f());
  },
  add(src, id, n = 1) { queue.set(src, id, queue.qty(src, id) + n); },
  clear() { write(QKEY, []); listeners.forEach((f) => f()); },
  count: () => queue.items().reduce((a, q) => a + q.qty, 0),
  onChange(f) { listeners.add(f); },
};

export const settings = {
  get: () => ({ paper: 'letter', backs: 'none', backStyle: 'iacp', marks: true, theme: 'light', ...read(SKEY, {}) }),
  set(patch) { write(SKEY, { ...settings.get(), ...patch }); },
};

/** JSON backup of all custom cards, pictures included. */
export async function exportBackup() {
  const list = await cards.all();
  return JSON.stringify({ app: 'swia.skirmishgames.app', version: 1, exported: new Date().toISOString(), cards: list }, null, 1);
}

export async function importBackup(text) {
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : data.cards;
  if (!Array.isArray(list)) throw new Error('This file has no cards in it.');
  let n = 0;
  for (const c of list) {
    if (!c || !c.kind) continue;
    if (!c.id) c.id = newId();
    await tx('readwrite', (s) => s.put(c));
    n++;
  }
  return n;
}
