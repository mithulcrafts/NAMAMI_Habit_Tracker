import { StrictMode } from 'react'
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import localforage from 'localforage'
import { AppProvider, useApp } from '../src/context/AppContext'
import App from '../src/App'
import { makeState, memoryStorage } from './fixtures'

vi.mock('localforage', () => ({ default: { config: vi.fn(), getItem: vi.fn(), setItem: vi.fn() } }))
const KEY = 'namami-state-v1'
let storage, requestLock
const wrapper = ({ children }) => <StrictMode><AppProvider>{children}</AppProvider></StrictMode>
beforeEach(() => {
  storage = memoryStorage({ [KEY]: makeState() })
  Object.assign(localforage, storage)
  requestLock = vi.fn(() => { throw new Error('Do not acquire an editing lock') })
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: requestLock } })
})
afterEach(() => { delete navigator.locks })

it('allows a second provider to load while the first remains open', async () => {
  const a = renderHook(() => useApp(), { wrapper })
  await waitFor(() => expect(a.result.current.loading).toBe(false))
  await act(async () => {})
  const b = renderHook(() => useApp(), { wrapper })
  await waitFor(() => expect(b.result.current.loading).toBe(false))
  await act(async () => {})
  expect(b.result.current.storageError).toBeNull()
  expect(requestLock).not.toHaveBeenCalled()
  act(() => a.result.current.toggleCompletion('real-habit', '2020-01-04', true))
  await waitFor(() => expect(storage.records.get(KEY).habits[0].history['2020-01-04']).toBe(true))
  const saved = structuredClone(storage.records.get(KEY))
  act(() => b.result.current.updateSettings({ theme: 'dark' }))
  await waitFor(() => expect(b.result.current.storageError?.kind).toBe('conflict'))
  expect(b.result.current.loading).toBe(false)
  expect(b.result.current.settings.theme).toBe('dark')
  expect(storage.records.get(KEY)).toEqual(saved)
})

it('keeps app controls visible when an actual save conflict needs recovery', async () => {
  const owner = renderHook(() => useApp(), { wrapper })
  await waitFor(() => expect(owner.result.current.loading).toBe(false))
  await act(async () => {})
  render(<StrictMode><App /></StrictMode>)
  await screen.findByRole('button', { name: 'Home' })
  await act(async () => {})
  expect(screen.queryByText('This copy is not editable')).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
  act(() => owner.result.current.addCustomQuote('Saved by first copy'))
  await waitFor(() => expect(storage.records.get(KEY).customQuotes).toContain('Saved by first copy'))
  fireEvent.click(screen.getByRole('button', { name: /mark done today/i }))
  await screen.findByRole('alert')
  expect(screen.getByRole('button', { name: 'Home' })).toBeTruthy()
  expect(screen.getByRole('button', { name: "Download this tab's changes" })).toBeTruthy()
  expect(screen.queryByText('This copy is not editable')).toBeNull()
  expect(storage.records.get(KEY).customQuotes).toContain('Saved by first copy')
})

it('retains records across repeated unmount/reopen without a waiting period', async () => {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const app = renderHook(() => useApp(), { wrapper })
    await waitFor(() => expect(app.result.current.loading).toBe(false))
    act(() => app.result.current.updateHabit('real-habit', { name: `Saved ${attempt}` }))
    await waitFor(() => expect(storage.records.get(KEY).habits[0].name).toBe(`Saved ${attempt}`))
    expect(app.result.current.storageError).toBeNull()
    app.unmount()
    await act(async () => {})
  }
  expect(storage.records.get(KEY).habits[0].history).toEqual(makeState().habits[0].history)
  expect(requestLock).not.toHaveBeenCalled()
})

it('keeps saving after pagehide/pageshow without releasing an editing lease', async () => {
  const app = renderHook(() => useApp(), { wrapper })
  await waitFor(() => expect(app.result.current.loading).toBe(false))
  await act(async () => {})
  act(() => {
    window.dispatchEvent(new Event('pagehide'))
    window.dispatchEvent(new Event('pageshow'))
    window.dispatchEvent(new Event('focus'))
    app.result.current.updateHabit('real-habit', { name: 'After resume' })
  })
  await waitFor(() => expect(storage.records.get(KEY).habits[0].name).toBe('After resume'))
  expect(app.result.current.storageError).toBeNull()
})

it('does not prevent another copy loading when the first copy has a read error', async () => {
  const read = storage.getItem.getMockImplementation()
  storage.getItem.mockRejectedValue(new Error('Unavailable'))
  const a = renderHook(() => useApp(), { wrapper })
  await waitFor(() => expect(a.result.current.storageError?.kind).toBe('load'))
  storage.getItem.mockImplementation(read)
  const b = renderHook(() => useApp(), { wrapper })
  await waitFor(() => expect(b.result.current.loading).toBe(false))
  expect(b.result.current.habits[0].name).toBe('My existing habit')
})
