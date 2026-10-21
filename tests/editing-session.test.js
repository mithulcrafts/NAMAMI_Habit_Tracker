import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, it, vi } from 'vitest'
import { openEditingSession } from '../src/utils/editingSession'
import { loadStoredState } from '../src/utils/stateStorage'
import { makeState } from './fixtures'

let idb, storage
const config = { name: 'namami', storeName: 'state' }
const KEY = 'namami-state-v1'
const PROTECTED = 'namami-state-v1-protected'
const transaction = async (mode, run) => {
  const db = await new Promise((resolve, reject) => {
    const req = idb.open(config.name)
    req.onupgradeneeded = () => req.result.createObjectStore(config.storeName)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(config.storeName, mode)
      const req = run(tx.objectStore(config.storeName))
      tx.oncomplete = () => resolve(req.result)
      tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
}
const open = () => openEditingSession(storage, { indexedDB: idb })
beforeEach(async () => {
  idb = new IDBFactory()
  storage = {
    config: () => config, ready: async () => {}, driver: () => 'asyncStorage', INDEXEDDB: 'asyncStorage',
    setItem: vi.fn((key, value) => transaction('readwrite', store => store.put(value, key))),
    getItem: key => transaction('readonly', store => store.get(key)),
  }
  await storage.setItem(KEY, makeState())
})

it('opens two copies immediately without acquiring browser locks or writing a lease', async () => {
  const locks = { request: vi.fn(() => { throw new Error('A browser lock must not be requested') }) }
  const [a, b] = await Promise.all([
    openEditingSession(storage, { indexedDB: idb, locks }), open(),
  ])
  expect(locks.request).not.toHaveBeenCalled()
  expect(await storage.getItem('namami-edit-session-lock')).toBeUndefined()
  expect(await storage.getItem(KEY)).toEqual(makeState())
  await Promise.all([a.release(), b.release()])
})

it('ignores an unexpired lease left by an older build without deleting records', async () => {
  const legacyLease = { owner: 'old-tab', expiresAt: Date.now() + 600000 }
  await storage.setItem('namami-edit-session-lock', legacyLease)
  const a = await open()
  await a.save(makeState({ customQuotes: ['Still editable'] }))
  await a.release()
  const b = await open()
  expect(b.snapshot[KEY].customQuotes).toEqual(['Still editable'])
  expect(await storage.getItem('namami-edit-session-lock')).toEqual(legacyLease)
  await b.release()
})

it('reopens repeatedly without waiting for an earlier connection to release', async () => {
  const old = await open()
  const saved = makeState({ manualAdjustment: 10 })
  await old.save(saved)
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const next = await open()
    expect(next.snapshot[KEY]).toEqual(saved)
    await next.save(saved)
    await next.release()
  }
  expect(await storage.getItem(KEY)).toEqual(saved)
  await old.release()
})

it('accepts identical saves from two copies without a false conflict', async () => {
  const [a, b] = await Promise.all([open(), open()])
  const same = makeState({ customQuotes: ['Identical update'] })
  await Promise.all([a.save(same), b.save(same)])
  expect(await storage.getItem(KEY)).toEqual(same)
  expect(await storage.getItem(PROTECTED)).toEqual(same)
  await Promise.all([a.release(), b.release()])
})

it('atomically rejects an actual stale save while retaining the newer data', async () => {
  const [a, b] = await Promise.all([open(), open()])
  const changes = [makeState({ customQuotes: ['A'] }), makeState({ customQuotes: ['B'] })]
  const results = await Promise.allSettled([a.save(changes[0]), b.save(changes[1])])
  expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1)
  const winner = changes[results.findIndex(result => result.status === 'fulfilled')]
  expect(results.find(result => result.status === 'rejected').reason.name).toBe('StorageConflictError')
  expect(await storage.getItem(KEY)).toEqual(winner)
  expect(await storage.getItem(PROTECTED)).toEqual(winner)
  await Promise.all([a.release(), b.release()])
})

it('loads consistent copies even when another copy saves during hydration', async () => {
  const a = await open()
  await a.save(makeState())
  const b = await open()
  const latest = makeState({ customQuotes: ['Changed after B opened'] })
  await a.save(latest)
  expect(await loadStoredState(storage, state => state, b.snapshot)).toEqual(makeState())
  await expect(b.save(makeState({ customQuotes: ['Stale B edit'] }))).rejects.toMatchObject({ name: 'StorageConflictError' })
  expect(await storage.getItem(KEY)).toEqual(latest)
  await Promise.all([a.release(), b.release()])
})

it('supports the existing storage fallback without browser locks', async () => {
  storage.driver = () => 'localStorageWrapper'
  const a = await openEditingSession(storage, { indexedDB: undefined })
  const b = await openEditingSession(storage, { indexedDB: undefined })
  const latest = makeState({ manualAdjustment: 20 })
  await a.save(latest)
  await expect(b.save(makeState())).rejects.toMatchObject({ name: 'StorageConflictError' })
  expect(await storage.getItem(KEY)).toEqual(latest)
  expect(await storage.getItem(PROTECTED)).toEqual(latest)
})

it('keeps the latest successful save in a separate protected snapshot', async () => {
  const session = await open()
  const latest = makeState({ customQuotes: ['New saved history'] })
  await session.save(latest)
  expect(await storage.getItem(PROTECTED)).toEqual(latest)
  await session.release()
})

it('detects an older app writing only the primary record and retains both versions', async () => {
  const session = await open()
  const latest = makeState({ customQuotes: ['Saved by new app'] })
  await session.save(latest)
  const older = makeState({ customQuotes: ['Saved by old app'] })
  await storage.setItem(KEY, older)
  await expect(session.save(latest)).rejects.toMatchObject({ name: 'StorageConflictError' })
  expect(await storage.getItem(KEY)).toEqual(older)
  expect(await storage.getItem(PROTECTED)).toEqual(latest)
  await session.release()
})
