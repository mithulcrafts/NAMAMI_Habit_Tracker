import { todayKey } from './date'
import { getRecordedDates, isHabitCompletedOnDate } from './habitProgress'
import { getCompletedGlobalPeriods } from './schedule'

// This is the same accounting basis used by the balance. Existing logs can
// reconstruct contributions, but cannot reveal old settings or edit timestamps.
export const mithuraContributions = (state, today = todayKey()) => {
  const entries = []
  if (state.settings.gamificationEnabled) {
    for (const habit of state.habits) {
      for (const date of getRecordedDates(habit).filter(key => isHabitCompletedOnDate(habit, key))) {
        entries.push({ id: JSON.stringify(['completion', habit.id, date]), type: 'completion', date,
          habitId: habit.id, label: habit.name + ' — completion', amount: habit.customPoints ?? 10 })
      }
    }
    for (const period of getCompletedGlobalPeriods(state.habits, today, state.suppressedDailyBonuses)) {
      const names = period.habitIds.map(id => state.habits.find(h => h.id === id)?.name).filter(Boolean)
      entries.push({ id: 'daily:' + period.key, type: 'daily', date: period.key,
        label: 'All tasks due completed: ' + names.join(', '), amount: state.settings.dailyBonus })
    }
  }
  const journal = state.streakEarnings
  if (journal?.opening && !journal.openingRevoked) entries.push({ id: 'opening', type: 'opening', date: null,
    label: 'Preserved earlier balance (individual awards unavailable)', amount: journal.opening })
  for (const award of journal?.awards || []) {
    if (award.revoked) continue
    const habit = state.habits.find(h => h.id === award.scope)
    entries.push({ id: 'streak:' + award.id, type: 'streak', date: award.date,
      habitId: award.scope === 'global' ? null : award.scope,
      label: `${habit?.name || (award.scope === 'global' ? 'All tasks due' : 'Deleted habit')} — ${award.threshold}-period streak bonus`,
      amount: award.amount })
  }
  for (const [index, claim] of (state.claimedRewards || []).entries()) {
    const reward = state.rewards.find(r => r.id === claim.rewardId)
    entries.push({ id: 'claim:' + index, type: 'spending', date: claim.claimedAt,
      label: claim.name || reward?.name || 'Reward', amount: -Math.max(0, claim.cost ?? reward?.requiredPoints ?? 0) })
  }
  if (state.manualAdjustment) entries.push({ id: 'manual-adjustment', type: 'adjustment', date: null,
    label: 'Manual MITHURA adjustment', amount: -state.manualAdjustment })
  return entries
}

export const initializeMithuraHistory = state => state.mithuraHistory ? state : ({
  ...state, mithuraHistory: { version: 1, asOf: todayKey(), entries: mithuraContributions(state)
    .filter(entry => entry.amount !== 0).map(entry => ({ ...entry, reconstructed: true })) },
})

export const recordMithuraChanges = (previous, next, today = todayKey()) => {
  if (!previous.mithuraHistory || previous === next) return next
  const before = new Map(mithuraContributions(previous, previous.mithuraHistory.asOf || today).map(entry => [entry.id, entry]))
  const after = new Map(mithuraContributions(next, today).map(entry => [entry.id, entry]))
  const changes = []
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(id), current = after.get(id)
    const amount = (current?.amount || 0) - (old?.amount || 0)
    if (!amount) continue
    const entry = current || old
    changes.push({ ...entry, id: crypto.randomUUID(), contributionId: id, sourceDate: entry.date,
      date: today, recordedAt: new Date().toISOString(), amount,
      label: `${amount < 0 && entry.type !== 'spending' ? 'Reversal / correction: ' : ''}${entry.label}` })
  }
  if (!changes.length && previous.mithuraHistory.asOf === today) return next
  return { ...next, mithuraHistory: { ...previous.mithuraHistory, asOf: today,
    entries: [...previous.mithuraHistory.entries, ...changes] } }
}

export const habitMithura = (state, habitId) => {
  const habit = state.habits.find(h => h.id === habitId)
  if (!habit) return 0
  const base = state.settings.gamificationEnabled
    ? getRecordedDates(habit).filter(key => isHabitCompletedOnDate(habit, key)).length * (habit.customPoints ?? 10) : 0
  return base + (state.streakEarnings?.awards || [])
    .filter(award => award.scope === habitId && !award.revoked).reduce((sum, award) => sum + award.amount, 0)
}
