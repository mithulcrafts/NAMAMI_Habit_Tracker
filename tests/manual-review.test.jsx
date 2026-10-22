import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import localforage from 'localforage'
import App from '../src/App'
import { AppProvider, useApp } from '../src/context/AppContext'
import { Badges } from '../src/components/Badges'
import { BadgeNotifications } from '../src/components/BadgeNotifications'
import { makeHabit, makeState, memoryStorage } from './fixtures'

vi.mock('../src/utils/editingSession', () => ({ openEditingSession: async storage => ({
  save: state => storage.setItem('namami-state-v1', state), release: async () => {},
}) }))
vi.mock('localforage', () => ({ default: { config: vi.fn(), getItem: vi.fn(), setItem: vi.fn() } }))
const KEY = 'namami-state-v1'
let storage
const habit = partial => makeHabit({ createdAt: '2026-10-01', history: {}, freezeDates: {}, ...partial })
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 9, 23, 12))
  storage = memoryStorage({ [KEY]: makeState({ habits: [habit()], claimedRewards: [], earnedBadges: [], manualAdjustment: 0 }) })
  Object.assign(localforage, storage)
})
afterEach(async () => { await act(async () => {}); vi.useRealTimers() })
const mount = async () => {
  const app = renderHook(useApp, { wrapper: ({ children }) => <AppProvider>{children}</AppProvider> })
  await waitFor(() => expect(app.result.current.loading).toBe(false))
  return app
}
const log = (app, date, done = true, id = 'real-habit') => act(() => app.result.current.toggleCompletion(id, date, done))
const totalHistory = app => app.result.current.mithuraHistory.reduce((sum, entry) => sum + entry.amount, 0)

it('pays only 10 when another due habit is incomplete; adds the 20 bonus only after all due tasks finish', async () => {
  storage.records.get(KEY).habits.push(habit({ id: 'other', name: 'Other due task' }))
  const app = await mount()
  for (const day of [21, 22, 23]) log(app, '2026-10-' + day)
  expect(app.result.current.lifetimePoints).toBe(32)
  expect(app.result.current.bonusDays).toEqual([])
  expect(app.result.current.habits[0].mithuraEarned).toBe(32)
  log(app, '2026-10-23', true, 'other')
  expect(app.result.current.lifetimePoints).toBe(62)
  expect(app.result.current.bonusDays).toEqual(['2026-10-23'])
  log(app, '2026-10-23', false, 'other')
  expect(app.result.current.lifetimePoints).toBe(32)
  expect(app.result.current.bonusDays).toEqual([])
  expect(totalHistory(app)).toBe(32)
})

it('explains the 10 completion plus 20 all-due-tasks bonus when other habits are not due', async () => {
  storage.records.get(KEY).habits.push(habit({ id: 'other', frequency: 'custom', customDays: [1] }))
  const app = await mount()
  log(app, '2026-10-23')
  expect(app.result.current.lifetimePoints).toBe(30)
  expect(app.result.current.mithuraHistory.map(entry => entry.amount)).toEqual([10, 20])
  expect(app.result.current.mithuraHistory.find(entry => entry.type === 'daily').label).toContain('All tasks due completed: My existing habit')
})

it('repairs a missing historical badge, attributes the preserved 7 bonus, and reverses both after unchecking', async () => {
  storage.records.get(KEY).habits[0].history = { '2026-10-21': true, '2026-10-22': true, '2026-10-23': true }
  const app = await mount()
  expect(app.result.current.earnedBadges.filter(b => b.badgeId === 'streak-3')).toHaveLength(1)
  expect(app.result.current.lifetimePoints).toBe(97)
  log(app, '2026-10-23', false)
  expect(app.result.current.lifetimePoints).toBe(60)
  expect(app.result.current.earnedBadges.filter(b => b.badgeId === 'streak-3')).toHaveLength(0)
  expect(totalHistory(app)).toBe(60)
  log(app, '2026-10-23')
  expect(app.result.current.lifetimePoints).toBe(97)
  expect(app.result.current.earnedBadges.filter(b => b.badgeId === 'streak-3')).toHaveLength(1)
  expect(totalHistory(app)).toBe(97)
  await act(async () => {})
  const saved = structuredClone(storage.records.get(KEY))
  app.unmount()
  const reopened = await mount()
  expect(totalHistory(reopened)).toBe(97)
  expect(storage.records.get(KEY)).toEqual(saved)
})

it('keeps ordinary broken-streak awards, but removes the dependent 3-day award when an old log is corrected', async () => {
  const app = await mount()
  for (const day of [15, 16, 17]) log(app, '2026-10-' + day)
  expect(app.result.current.habits[0].streak).toBe(0)
  expect(app.result.current.lifetimePoints).toBe(97)
  expect(app.result.current.earnedBadges.filter(b => b.badgeId === 'streak-3')).toHaveLength(1)
  log(app, '2026-10-16', false)
  expect(app.result.current.lifetimePoints).toBe(60)
  expect(app.result.current.earnedBadges.filter(b => b.badgeId === 'streak-3')).toHaveLength(0)
})

it('keeps weekly awards while another completion still satisfies the same week', async () => {
  storage.records.get(KEY).habits[0].frequency = 'weekly'
  const app = await mount()
  for (const day of [6, 12, 13, 23]) log(app, '2026-10-' + String(day).padStart(2, '0'))
  expect(app.result.current.earnedBadges.filter(b => b.badgeId === 'streak-3')).toHaveLength(1)
  log(app, '2026-10-12', false)
  expect(app.result.current.earnedBadges.filter(b => b.badgeId === 'streak-3')).toHaveLength(1)
  log(app, '2026-10-13', false)
  expect(app.result.current.earnedBadges.filter(b => b.badgeId === 'streak-3')).toHaveLength(0)
})

it('retains exact transaction history through spending, adjustments, scoring edits, corrections, and reload', async () => {
  const app = await mount()
  for (const day of [21, 22, 23]) log(app, '2026-10-' + day)
  act(() => app.result.current.addReward({ name: 'Tea', requiredPoints: 12 }))
  act(() => app.result.current.claimReward(app.result.current.rewards.find(r => r.name === 'Tea').id))
  act(() => app.result.current.adjustMithura(-5))
  act(() => app.result.current.updateHabit('real-habit', { customPoints: 15 }))
  log(app, '2026-10-23', false)
  expect(totalHistory(app)).toBe(app.result.current.lifetimePoints - app.result.current.pointsSpent)
  expect(app.result.current.mithuraHistory.some(entry => entry.amount === -12 && entry.label === 'Tea')).toBe(true)
  expect(app.result.current.mithuraHistory.some(entry => entry.label.startsWith('Reversal'))).toBe(true)
  await act(async () => {})
  const entries = structuredClone(app.result.current.mithuraHistory)
  app.unmount()
  const reopened = await mount()
  expect(reopened.result.current.mithuraHistory).toEqual(entries)
})

it('never shows days-to-go on an unlocked historical badge', () => {
  render(<Badges maxStreak={0} points={0} habitId="h" earnedBadges={[{ id: 'badge', habitId: 'h', badgeId: 'streak-3' }]} />)
  const card = screen.getByText('3-day Streak').closest('.glass')
  expect(within(card).getByText('UNLOCKED')).toBeTruthy()
  expect(within(card).getByText('Earned')).toBeTruthy()
  expect(within(card).queryByText(/days to go/)).toBeNull()
  expect(screen.queryByText(/100\+ MITHURA/i)).toBeNull()
})

it('announces new badges, supports dismissal, and does not replay notices on reload', () => {
  const badge = { id: 'new', badgeId: 'streak-3', habitId: 'h', habitName: 'Walk' }
  const definitions = [{ id: 'streak-3', label: '3-day Streak' }]
  const view = render(<BadgeNotifications badges={[]} definitions={definitions} />)
  view.rerender(<BadgeNotifications badges={[badge]} definitions={definitions} />)
  expect(screen.getByRole('status').textContent).toContain('New badge: 3-day Streak')
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss badges' }))
  expect(screen.queryByRole('status')).toBeNull()
  view.rerender(<BadgeNotifications badges={[{ ...badge }]} definitions={definitions} />)
  expect(screen.queryByRole('status')).toBeNull()
  view.unmount()
  render(<BadgeNotifications badges={[badge]} definitions={definitions} />)
  expect(screen.queryByRole('status')).toBeNull()
})

it('opens MITHURA history from the balance and shows habit-specific earnings', async () => {
  storage.records.get(KEY).habits[0].history = { '2026-10-23': true }
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'View MITHURA history' }))
  const history = screen.getByRole('region', { name: 'MITHURA history' })
  expect(within(history).getByText('+10 MITHURA')).toBeTruthy()
  expect(within(history).getByText('+20 MITHURA')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Close history' }))
  fireEvent.click(screen.getByRole('button', { name: /view detail/i }))
  expect(screen.getByText('MITHURA earned from this habit')).toBeTruthy()
  const habitHistory = screen.getByRole('region', { name: 'MITHURA history' })
  expect(within(habitHistory).getByText('+10 MITHURA')).toBeTruthy()
  expect(within(habitHistory).queryByText('+20 MITHURA')).toBeNull()
})

it('records a weekly deadline bonus once when the date advances, including after reload', async () => {
  storage.records.get(KEY).habits[0].frequency = 'weekly'
  const app = await mount()
  log(app, '2026-10-23')
  expect(totalHistory(app)).toBe(10)
  vi.setSystemTime(new Date(2026, 9, 24, 12))
  act(() => window.dispatchEvent(new Event('focus')))
  expect(app.result.current.lifetimePoints).toBe(30)
  expect(totalHistory(app)).toBe(30)
  await act(async () => {})
  app.unmount()
  const reopened = await mount()
  expect(totalHistory(reopened)).toBe(30)
})

it('starts fresh with no habits, no history, and zero MITHURA balance', async () => {
  storage.records.clear()
  const app = await mount()
  expect(app.result.current.habits).toEqual([])
  expect(app.result.current.points).toBe(0)
  expect(app.result.current.lifetimePoints).toBe(0)
  expect(app.result.current.earnedBadges).toEqual([])
  expect(app.result.current.mithuraHistory).toEqual([])
})

it('recovers an existing prechecked three-day habit badge without changing its logs', async () => {
  storage.records.set('namami-state-v1', makeState({
    habits: [habit({
      id: 'habit-1',
      name: 'Morning Walk',
      history: { '2026-10-21': true, '2026-10-22': true, '2026-10-23': true },
      createdAt: '2026-10-21',
    })],
  }))
  const app = await mount()
  expect(app.result.current.habits.find(h => h.id === 'habit-1').totalCompleted).toBe(3)
  expect(app.result.current.earnedBadges.some(b => b.habitId === 'habit-1' && b.badgeId === 'streak-3')).toBe(true)
})
