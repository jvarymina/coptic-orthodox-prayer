// تخزين محلي IndexedDB للقراءة بدون إنترنت
let dbp;
function open() {
  return dbp ||= new Promise((ok, no) => {
    const r = indexedDB.open('cop', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('prayers', {keyPath:'id'}); r.result.createObjectStore('meta', {keyPath:'id'}); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
async function run(store, mode, fn) {
  const db = await open();
  return new Promise((ok, no) => {
    const tx = db.transaction(store, mode), req = fn(tx.objectStore(store));
    tx.oncomplete = () => ok(req?.result); tx.onerror = () => no(tx.error);
  });
}
export const local = {
  get: (s, id) => run(s, 'readonly', o => o.get(id)),
  all: s => run(s, 'readonly', o => o.getAll()),
  put: (s, v) => run(s, 'readwrite', o => o.put(v)),
  del: (s, id) => run(s, 'readwrite', o => o.delete(id))
};
