// Lưu trữ trên máy bằng IndexedDB
const DB_NAME = 'docsach';
const VERSION = 2;
let dbp;

function open() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        const has = (n) => d.objectStoreNames.contains(n);
        if (!has('books')) d.createObjectStore('books', { keyPath: 'id' });
        if (!has('contents')) d.createObjectStore('contents', { keyPath: 'id' });
        if (!has('files')) d.createObjectStore('files', { keyPath: 'id' });
        if (!has('bookmarks')) d.createObjectStore('bookmarks', { keyPath: 'id' }).createIndex('bookId', 'bookId');
        if (!has('sessions')) d.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true }).createIndex('date', 'date');
        if (!has('notes')) d.createObjectStore('notes', { keyPath: 'id' }).createIndex('bookId', 'bookId'); // ghi chú (bản 2)
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  return dbp;
}

async function run(store, mode, fn) {
  const d = await open();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Giao dịch bị huỷ'));
  });
}

export const db = {
  get: (s, k) => run(s, 'readonly', (st) => st.get(k)),
  all: (s) => run(s, 'readonly', (st) => st.getAll()),
  put: (s, v) => run(s, 'readwrite', (st) => st.put(v)),
  del: (s, k) => run(s, 'readwrite', (st) => st.delete(k)),
  byIndex: (s, idx, v) => run(s, 'readonly', (st) => st.index(idx).getAll(v)),
  async delWhere(s, idx, v) {
    const items = await db.byIndex(s, idx, v);
    for (const it of items) await db.del(s, it.id);
    return items.length;
  },
};

export async function deleteBook(id) {
  await db.del('books', id);
  await db.del('contents', id);
  await db.del('files', id);
  await db.delWhere('bookmarks', 'bookId', id);
  await db.delWhere('notes', 'bookId', id);
}

// Xin trình duyệt giữ dữ liệu lâu dài (không tự xoá khi máy đầy)
export async function persist() {
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch {}
}
