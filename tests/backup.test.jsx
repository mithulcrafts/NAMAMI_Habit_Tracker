import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import localforage from 'localforage'
import App from '../src/App'
import { createBackupPayload, exportBackupFile, parseBackupText } from '../src/utils/backup'
import { makeHabit, makeState, memoryStorage } from './fixtures'

vi.mock('../src/utils/editingSession', () => ({
  openEditingSession: async storage => ({
    save: state => storage.setItem('namami-state-v1', state),
    renew: async () => {},
    release: async () => {},
  }),
}))

const storage = memoryStorage()
vi.mock('localforage', () => ({ default: { config: vi.fn(), getItem: vi.fn(), setItem: vi.fn() } }))

describe('Data Backup & Restore', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('parses wrapped and raw backup payloads and rejects invalid files', () => {
    const raw = makeState({ habits: [makeHabit({ id: 'h1', name: 'Meditation', history: { '2026-10-20': true } })] })
    const wrapped = JSON.stringify(createBackupPayload(raw))
    expect(parseBackupText(wrapped).habits[0].name).toBe('Meditation')
    expect(parseBackupText(JSON.stringify(raw)).habits[0].name).toBe('Meditation')

    expect(() => parseBackupText('not json')).toThrow(/not valid JSON/i)
    expect(() => parseBackupText(JSON.stringify({ hello: 'world' }))).toThrow()
  })

  it('uses Web Share when available and falls back to download', async () => {
    const state = makeState()
    const share = vi.fn().mockResolvedValue(undefined)
    const canShare = vi.fn().mockReturnValue(true)
    const shared = await exportBackupFile(state, { navigator: { share, canShare } })
    expect(shared.status).toBe('shared')
    expect(share).toHaveBeenCalledTimes(1)

    const abortError = Object.assign(new Error('cancelled'), { name: 'AbortError' })
    const cancelled = await exportBackupFile(state, {
      navigator: { share: vi.fn().mockRejectedValue(abortError), canShare },
    })
    expect(cancelled.status).toBe('cancelled')

    const click = vi.fn()
    const createObjectURL = vi.fn().mockReturnValue('blob:test')
    const revokeObjectURL = vi.fn()
    const downloaded = await exportBackupFile(state, {
      navigator: {},
      document: { createElement: () => ({ click }) },
      URL: { createObjectURL, revokeObjectURL },
    })
    expect(downloaded.status).toBe('downloaded')
    expect(click).toHaveBeenCalledTimes(1)
  })

  it('exports and imports backups from Settings without losing existing data on invalid files', async () => {
    storage.records.clear()
    storage.records.set('namami-state-v1', makeState({
      habits: [makeHabit({ id: 'h1', name: 'Current Habit', history: { '2026-10-20': true } })],
    }))
    localforage.getItem.mockImplementation(storage.getItem)
    localforage.setItem.mockImplementation(storage.setItem)

    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    render(<App />)
    await waitFor(() => expect(screen.getByRole('button', { name: /settings/i })).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: /settings/i }))
    expect(screen.getByText(/DATA BACKUP & STORAGE/i)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /export backup/i }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Backup downloaded/i))
    expect(clickSpy).toHaveBeenCalledTimes(1)

    const input = screen.getByLabelText(/import backup file/i)
    const badFile = new File(['{bad'], 'bad.json', { type: 'application/json' })
    badFile.text = async () => '{bad'
    fireEvent.change(input, { target: { files: [badFile] } })
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/not valid JSON/i))

    const backupState = makeState({
      habits: [makeHabit({ id: 'h2', name: 'Restored Habit', history: { '2026-10-21': true } })],
    })
    const goodText = JSON.stringify(createBackupPayload(backupState))
    const goodFile = new File([goodText], 'namami-backup.json', { type: 'application/json' })
    goodFile.text = async () => goodText
    fireEvent.change(input, { target: { files: [goodFile] } })

    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Restored 1 habit from backup/i))
    await waitFor(() => expect(storage.records.get('namami-state-v1').habits[0].name).toBe('Restored Habit'))
  })
})
