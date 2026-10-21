import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import localforage from 'localforage'
import App from '../src/App'
import { AppProvider, useApp } from '../src/context/AppContext'
import { makeHabit, makeState, memoryStorage } from './fixtures'

vi.mock('../src/utils/editingSession', () => ({ openEditingSession: async storage => ({
  save: state => storage.setItem('namami-state-v1', state), release: async () => {},
}) }))
vi.mock('localforage', () => ({ default: { config: vi.fn(), getItem: vi.fn(), setItem: vi.fn() } }))
const KEY = 'namami-state-v1'
let storage
const habit = partial => makeHabit({ createdAt: '2026-11-01', history: {}, freezeDates: {}, ...partial })
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 6, 12))
  storage = memoryStorage({ [KEY]: makeState({ habits: [habit()], claimedRewards: [], earnedBadges: [], manualAdjustment: 0 }) })
  Object.assign(localforage, storage)
})
afterEach(async () => { await act(async () => {}); vi.useRealTimers() })
const mount = async () => {
  const app = renderHook(useApp, { wrapper: ({ children }) => <AppProvider>{children}</AppProvider> })
  await waitFor(() => expect(app.result.current.loading).toBe(false))
  return app
}
const log = (app, date, id = 'real-habit') => act(() => app.result.current.toggleCompletion(id, date, true))
const historyTotal = app => app.result.current.mithuraHistory.reduce((sum, entry) => sum + entry.amount, 0)

it('deleting the last habit removes its points and all active badges, retains recovery records, and survives reload', async () => {
  const app = await mount()
  for (const day of [3, 4, 5, 6]) log(app, '2026-11-0' + day)
  expect(app.result.current.lifetimePoints).toBe(127)
  expect(app.result.current.earnedBadges.some(b => b.badgeId === 'points-100')).toBe(true)
  act(() => app.result.current.deleteHabit('real-habit'))
  expect(app.result.current.habits).toEqual([])
  expect(app.result.current.points).toBe(0)
  expect(app.result.current.lifetimePoints).toBe(0)
  expect(app.result.current.bonusDays).toEqual([])
  expect(app.result.current.earnedBadges).toEqual([])
  expect(historyTotal(app)).toBe(0)
  await act(async () => {})
  const saved = structuredClone(storage.records.get(KEY))
  expect(saved.streakEarnings.awards).toHaveLength(2)
  expect(saved.streakEarnings.awards.every(award => award.revoked && award.removedWithHabit)).toBe(true)
  expect(saved.earnedBadges.length).toBeGreaterThan(0)
  app.unmount()
  const reopened = await mount()
  expect(reopened.result.current.points).toBe(0)
  expect(reopened.result.current.earnedBadges).toEqual([])
  expect(storage.records.get(KEY)).toEqual(saved)
})

it.each(['opening', 'awards'])('repairs an already-empty account with 18 orphaned MITHURA from %s', async source => {
  const original = makeState({ habits: [], claimedRewards: [], manualAdjustment: 0,
    earnedBadges: [{ id: 'old-streak', habitId: 'deleted', badgeId: 'streak-3' },
      { id: 'global-points-100', habitId: null, badgeId: 'points-100' }],
    streakEarnings: { version: 1, opening: source === 'opening' ? 18 : 0, seen: [], covered: [], lastDay: '2026-11-06',
      awards: source === 'awards' ? [{ id: 'old-award', scope: 'deleted', amount: 18, date: '2026-11-01', periods: ['2026-11-01'], threshold: 3 }] : [] } })
  storage.records.set(KEY, original)
  const app = await mount()
  expect(app.result.current.points).toBe(0)
  expect(app.result.current.earnedBadges).toEqual([])
  expect(historyTotal(app)).toBe(0)
  await act(async () => {})
  expect([...storage.records.entries()].some(([key, value]) => key.startsWith('namami-recovery:') && JSON.stringify(value) === JSON.stringify(original))).toBe(true)
  expect(storage.records.get(KEY).earnedBadges).toEqual(original.earnedBadges)
  if (source === 'opening') expect(storage.records.get(KEY).streakEarnings.opening).toBe(18)
  act(() => app.result.current.addHabit({ name: 'Fresh habit', frequency: 'daily', isDailyHabit: true, goalType: 'binary' }))
  expect(app.result.current.points).toBe(0)
  expect(app.result.current.earnedBadges).toEqual([])
  log(app, '2026-11-06', app.result.current.habits[0].id)
  expect(app.result.current.points).toBe(30)
  expect(historyTotal(app)).toBe(30)
})

it('deleting one habit keeps the other habit earnings and badge, but removes dependent global streak credit', async () => {
  storage.records.get(KEY).habits.push(habit({ id: 'other', name: 'Other habit' }))
  const app = await mount()
  for (const day of [4, 5, 6]) {
    log(app, '2026-11-0' + day)
    log(app, '2026-11-0' + day, 'other')
  }
  expect(app.result.current.lifetimePoints).toBe(129)
  act(() => app.result.current.deleteHabit('real-habit'))
  expect(app.result.current.lifetimePoints).toBe(92)
  expect(app.result.current.habits[0].mithuraEarned).toBe(32)
  expect(app.result.current.earnedBadges.filter(b => b.badgeId === 'streak-3')).toHaveLength(1)
  expect(app.result.current.earnedBadges.some(b => b.habitId === 'real-habit' || b.badgeId === 'points-100')).toBe(false)
  expect(historyTotal(app)).toBe(92)
  log(app, '2026-11-03', 'other')
  await act(async () => {})
  expect(storage.records.get(KEY).streakEarnings.awards.find(a => a.scope === 'global').revoked).toBe(true)
})

it('deleting unfinished tasks cannot manufacture daily bonuses; new dates and a fresh set of habits still work', async () => {
  storage.records.get(KEY).habits.push(habit({ id: 'unfinished', name: 'Unfinished task' }))
  const app = await mount()
  for (const day of [4, 5, 6]) log(app, '2026-11-0' + day)
  expect(app.result.current.points).toBe(32)
  act(() => app.result.current.deleteHabit('unfinished'))
  expect(app.result.current.points).toBe(32)
  expect(app.result.current.bonusDays).toEqual([])
  expect(historyTotal(app)).toBe(32)
  vi.setSystemTime(new Date(2026, 10, 7, 12))
  act(() => window.dispatchEvent(new Event('focus')))
  log(app, '2026-11-07')
  expect(app.result.current.points).toBe(62)
  act(() => app.result.current.deleteHabit('real-habit'))
  expect(app.result.current.points).toBe(0)
  act(() => app.result.current.addHabit({ name: 'Fresh', frequency: 'daily', isDailyHabit: true, goalType: 'binary' }))
  log(app, '2026-11-07', app.result.current.habits[0].id)
  expect(app.result.current.points).toBe(30)
})

it('retains reward purchases and manual credits rather than treating habit deletion as a whole-account reset', async () => {
  const app = await mount()
  for (const day of [3, 4, 5, 6]) log(app, '2026-11-0' + day)
  act(() => app.result.current.addReward({ name: 'Tea', requiredPoints: 10 }))
  act(() => app.result.current.claimReward(app.result.current.rewards[0].id))
  act(() => app.result.current.adjustMithura(-5))
  const claims = structuredClone(app.result.current.claimedRewards)
  act(() => app.result.current.deleteHabit('real-habit'))
  expect(app.result.current.claimedRewards).toEqual(claims)
  expect(app.result.current.points).toBe(0)
  expect(app.result.current.lifetimePoints).toBe(0)
  expect(historyTotal(app)).toBe(-5)
  await act(async () => {})
  expect(storage.records.get(KEY).manualAdjustment).toBe(-5)
  expect(storage.records.get(KEY).customQuotes).toEqual(['My own quote'])
})

it('the actual Delete button clears active rewards and the Rewards page shows no earned badges', async () => {
  storage.records.get(KEY).habits[0].history = { '2026-11-04': true, '2026-11-05': true, '2026-11-06': true }
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /^delete$/i }))
  await screen.findByText('No habits yet. Add your first one to begin earning MITHURA.')
  expect(screen.getByRole('button', { name: 'View MITHURA history' }).textContent).toContain('Earned 0')
  fireEvent.click(screen.getByRole('button', { name: 'Rewards' }))
  expect(screen.getByText('No badges earned yet. Start building habits to earn badges!')).toBeTruthy()
})

it('removes a legacy global bonus without stored qualifying evidence when one of its habits is deleted', async () => {
  const history = { '2026-11-04': true, '2026-11-05': true, '2026-11-06': true }
  storage.records.set(KEY, makeState({ habits: [habit({ history }), habit({ id: 'other', history })],
    claimedRewards: [], earnedBadges: [], manualAdjustment: 0,
    streakEarnings: { version: 1, opening: 0, seen: [], covered: [], lastDay: '2026-11-06', awards: [
      { id: 'legacy-global', scope: 'global', periods: Object.keys(history), date: '2026-11-06', threshold: 3, amount: 5 },
    ] } }))
  const app = await mount()
  act(() => app.result.current.deleteHabit('real-habit'))
  expect(app.result.current.lifetimePoints).toBe(90)
  await act(async () => {})
  expect(storage.records.get(KEY).streakEarnings.awards[0]).toMatchObject({ revoked: true, removedWithHabit: true })
})
