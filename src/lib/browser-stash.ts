/**
 * A small IndexedDB store for work that must survive a full page load, such
 * as a sign-in redirect: unlike localStorage it keeps File objects, so an
 * uploaded video waiting to be sent is not lost. Entries expire.
 */
const DB_NAME = "vidy";
const STORE = "stash";
const VERSION = 1;

interface Entry<T> {
  savedAt: number;
  value: T;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB unavailable"));
  });
}

function run<R>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<R>): Promise<R> {
  return openDb().then(
    (db) =>
      new Promise<R>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(req.result);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error("IndexedDB transaction failed"));
        };
      }),
  );
}

export async function stashPut<T>(key: string, value: T): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const entry: Entry<T> = { savedAt: Date.now(), value };
  await run("readwrite", (s) => s.put(entry, key));
}

/** Reads and deletes an entry; null when missing, unreadable or older than maxAgeMs. */
export async function stashTake<T>(key: string, maxAgeMs: number): Promise<T | null> {
  if (typeof indexedDB === "undefined") return null;
  try {
    const entry = await run<Entry<T> | undefined>("readonly", (s) => s.get(key) as IDBRequest<Entry<T> | undefined>);
    if (!entry) return null;
    await run("readwrite", (s) => s.delete(key));
    return Date.now() - entry.savedAt <= maxAgeMs ? entry.value : null;
  } catch {
    return null;
  }
}

export async function stashDelete(key: string): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  try {
    await run("readwrite", (s) => s.delete(key));
  } catch {
    // Nothing to clean up.
  }
}
