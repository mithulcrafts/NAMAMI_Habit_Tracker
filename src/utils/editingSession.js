import { STORAGE_KEY, PROTECTED_KEY, StorageConflictError } from './stateStorage'

const SNAPSHOT_KEYS = [STORAGE_KEY, PROTECTED_KEY, 'namami-state']
const serialize = state => JSON.stringify(state ?? null)

const checkedStorage = async storage => {
  const snapshot = Object.fromEntries(await Promise.all(SNAPSHOT_KEYS.map(async key => [key, await storage.getItem(key)])))
  let expected = serialize(snapshot[STORAGE_KEY])
  return {
    snapshot,
    async save(state) {
      const current = await storage.getItem(STORAGE_KEY)
      const next = serialize(state)
      if (serialize(current) !== expected && serialize(current) !== next) {
        throw new StorageConflictError(current, await storage.getItem(PROTECTED_KEY))
      }
      // For a non-IndexedDB driver, retain the new snapshot before its primary
      // write. A failed second write is recoverable and Retry remains safe.
      await storage.setItem(PROTECTED_KEY, state)
      await storage.setItem(STORAGE_KEY, state)
      expected = next
    },
    release: async () => {},
  }
}

// Tabs do not own a persistent lock. IndexedDB serializes each short save
// transaction; compare the loaded version before replacing any stored records.
const indexedDBSession = async (storage, indexedDB) => {
  const config = storage.config()
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(config.name)
    request.onupgradeneeded = () => { request.transaction.abort() }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  let closed = false
  db.onversionchange = () => { closed = true; db.close() }
  let snapshot
  try {
    // Read matching primary/protected copies in one transaction. A save in
    // another tab must not create a false mismatch halfway through loading.
    snapshot = await new Promise((resolve, reject) => {
      const transaction = db.transaction(config.storeName, 'readonly')
      const store = transaction.objectStore(config.storeName)
      const records = {}
      for (const key of SNAPSHOT_KEYS) {
        const request = store.get(key)
        request.onsuccess = () => { records[key] = request.result ?? null }
      }
      transaction.oncomplete = () => resolve(records)
      transaction.onabort = () => reject(transaction.error || new Error('Storage read was interrupted.'))
      transaction.onerror = () => { /* onabort reports the failure */ }
    })
  } catch (error) { db.close(); throw error }
  let expected = serialize(snapshot[STORAGE_KEY])
  return {
    snapshot,
    save: state => new Promise((resolve, reject) => {
      if (closed) { reject(new Error('Browser storage was closed. Retry to reconnect.')); return }
      let failure
      const next = serialize(state)
      const transaction = db.transaction(config.storeName, 'readwrite')
      const store = transaction.objectStore(config.storeName)
      const request = store.get(STORAGE_KEY)
      request.onsuccess = () => {
        const current = request.result ?? null
        if (serialize(current) !== expected && serialize(current) !== next) {
          const recovery = store.get(PROTECTED_KEY)
          recovery.onsuccess = () => {
            failure = new StorageConflictError(current, recovery.result ?? null)
            transaction.abort()
          }
          return
        }
        // Primary and protected snapshots commit together, or neither does.
        store.put(state, PROTECTED_KEY)
        store.put(state, STORAGE_KEY)
      }
      transaction.oncomplete = () => { expected = next; resolve() }
      transaction.onabort = () => reject(failure || transaction.error || new Error('Storage transaction was interrupted.'))
      transaction.onerror = () => { /* onabort reports the failure */ }
    }),
    async release() { closed = true; db.close() },
  }
}

export const openEditingSession = async (storage, { indexedDB = globalThis.indexedDB } = {}) => {
  await storage.ready?.()
  const supportsTransactions = storage.driver?.() === storage.INDEXEDDB && storage.INDEXEDDB && indexedDB
  if (supportsTransactions) return indexedDBSession(storage, indexedDB)
  return checkedStorage(storage)
}
