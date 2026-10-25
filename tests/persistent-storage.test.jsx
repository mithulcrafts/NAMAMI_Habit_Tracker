import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import localforage from 'localforage'
import { AppProvider, useApp } from '../src/context/AppContext'
import { ensurePersistentStorage } from '../src/utils/stateStorage'
import { memoryStorage } from './fixtures'

vi.mock('../src/utils/editingSession', () => ({
  openEditingSession: async storage => ({
    save: state => storage.setItem('namami-state-v1', state),
    renew: async () => {},
    release: async () => {},
  }),
}))

const storage = memoryStorage()
vi.mock('localforage', () => ({ default: { config: vi.fn(), getItem: vi.fn(), setItem: vi.fn() } }))

describe('Persistent Storage API', () => {
  const originalStorage = navigator.storage

  afterEach(() => {
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: originalStorage,
    })
  })

  it('returns supported=false when navigator.storage.persist is unavailable', async () => {
    await expect(ensurePersistentStorage(undefined)).resolves.toEqual({ supported: false, persisted: false })
    await expect(ensurePersistentStorage({})).resolves.toEqual({ supported: false, persisted: false })
  })

  it('skips persist() when storage is already persisted', async () => {
    const persisted = vi.fn().mockResolvedValue(true)
    const persist = vi.fn().mockResolvedValue(true)
    await expect(ensurePersistentStorage({ persisted, persist })).resolves.toEqual({ supported: true, persisted: true })
    expect(persisted).toHaveBeenCalledTimes(1)
    expect(persist).not.toHaveBeenCalled()
  })

  it('requests persist() when not yet persisted and handles denial or rejection safely', async () => {
    const persisted = vi.fn().mockResolvedValue(false)
    const persist = vi.fn().mockResolvedValue(true)
    await expect(ensurePersistentStorage({ persisted, persist })).resolves.toEqual({ supported: true, persisted: true })
    expect(persist).toHaveBeenCalledTimes(1)

    await expect(ensurePersistentStorage({
      persisted: vi.fn().mockResolvedValue(false),
      persist: vi.fn().mockResolvedValue(false),
    })).resolves.toEqual({ supported: true, persisted: false })

    await expect(ensurePersistentStorage({
      persisted: vi.fn().mockRejectedValue(new Error('blocked')),
      persist: vi.fn(),
    })).resolves.toEqual({ supported: true, persisted: false })
  })

  it('requests persistent storage during AppProvider startup and exposes status', async () => {
    storage.records.clear()
    localforage.getItem.mockImplementation(storage.getItem)
    localforage.setItem.mockImplementation(storage.setItem)
    const persisted = vi.fn().mockResolvedValue(false)
    const persist = vi.fn().mockResolvedValue(true)
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: { persisted, persist },
    })

    const { result } = renderHook(() => useApp(), {
      wrapper: ({ children }) => <AppProvider>{children}</AppProvider>,
    })

    await waitFor(() => expect(result.current.loading).toBe(false))
    await waitFor(() => expect(result.current.storagePersistence).toEqual({ supported: true, persisted: true }))
    expect(persisted).toHaveBeenCalledTimes(1)
    expect(persist).toHaveBeenCalledTimes(1)
  })
})
