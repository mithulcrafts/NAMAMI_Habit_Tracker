import { requirementsFor, requirementsMet, progressChanged } from './awardEvidence'
import { todayKey } from './date'
import { getHabitPeriods, getGlobalPeriods } from './schedule'

// Stable IDs use the qualifying period, so toggling a check-in or reloading
// cannot pay the same milestone twice. A later run has different periods.
export const milestoneEvents = (periods, scope, bonuses, repeat = false) => {
  const events = []
  let streak = 0
  let run = []
  for (const period of periods) {
    streak = period.success ? streak + 1 : 0
    run = period.success ? [...run.slice(-29), period.key] : []
    for (const threshold of [3, 7, 30]) {
      if (streak && (repeat ? streak % threshold === 0 : streak === threshold)) {
        events.push({ id: JSON.stringify([scope, threshold, period.key]),
          scope, periods: run.slice(-threshold), threshold, date: period.key, amount: bonuses[threshold] ?? 0,
          milestone: Math.floor(streak / threshold) })
      }
    }
  }
  return events
}

export const coverageFor = event => event.periods.map(period => JSON.stringify([event.scope, event.threshold, period]))
export const freshMilestones = (events, seenIds, coveredPeriods) => {
  const seen = new Set(seenIds)
  const covered = new Set(coveredPeriods)
  const fresh = []
  for (const event of events) {
    if (seen.has(event.id) || coverageFor(event).some(key => covered.has(key))) continue
    fresh.push(event)
    coverageFor(event).forEach(key => covered.add(key))
  }
  return { fresh, covered: [...covered] }
}

export const getStreakEvents = (state, today = todayKey()) => [
  ...state.habits.flatMap(h => milestoneEvents(getHabitPeriods(h, today), h.id,
    h.customStreakBonuses ?? { 3: 2, 7: 5, 30: 10 })),
  ...milestoneEvents(getGlobalPeriods(state.habits, today, state.suppressedDailyBonuses), 'global',
    state.settings.globalStreakBonuses ?? { 3: 5, 7: 10, 30: 20 }),
]

export const initializeStreakEarnings = (state, opening, today = todayKey()) => {
  if (state.streakEarnings) return state
  if (!Number.isFinite(opening) || opening < 0) throw new Error('Saved scoring settings cannot be read safely. Your original data has been kept.')
  return { ...state, streakEarnings: { version: 1, opening, awards: [],
    seen: getStreakEvents(state, today).map(event => event.id),
    covered: getStreakEvents(state, today).flatMap(coverageFor), lastDay: today } }
}

export const reconcileStreakEarnings = (previous, next, today = todayKey()) => {
  next = removeOrphanedEarnings(next, previous)
  const journal = next.streakEarnings
  if (!journal) return next
  const deletedHabit = previous.habits.some(habit => !next.habits.some(h => h.id === habit.id))
  const seen = new Set(journal.seen)
  const newEvents = getStreakEvents(next, today).filter(event => !seen.has(event.id))
  const activityChanged = progressChanged(previous, next)
  const awards = journal.awards.map(award => {
    if (!activityChanged || award.removedWithHabit) return award
    const requirements = award.requirements || requirementsFor(award, previous)
    const revoked = !requirementsMet(requirements, next)
    return revoked === Boolean(award.revoked) && award.requirements ? award
      : { ...award, requirements, revoked }
  })
  const awardsChanged = awards.some((award, index) => award !== journal.awards[index])
  if (!newEvents.length && journal.lastDay === today && !awardsChanged) return next
  // Configuration edits must not pay for old milestones again. Actual logging,
  // freezes, and the passing of a weekly deadline can earn new milestones.
  const priorCoverage = journal.covered ?? getStreakEvents(previous, today).filter(event => seen.has(event.id)).flatMap(coverageFor)
  const { fresh, covered } = freshMilestones(newEvents, journal.seen, priorCoverage)
  const canEarn = next.settings.gamificationEnabled && !deletedHabit && (activityChanged || journal.lastDay !== today)
  return { ...next, streakEarnings: { ...journal, lastDay: today, covered,
    seen: [...journal.seen, ...newEvents.map(event => event.id)],
    awards: [...awards, ...fresh.filter(event => canEarn && Number.isFinite(event.amount) && event.amount >= 0)
      .map(event => ({ ...event, earnedAt: today, requirements: requirementsFor(event, next) }))],
  } }
}

export const earnedStreakPoints = journal => (journal.openingRevoked ? 0 : journal.opening) + journal.awards.reduce((sum, award) => sum + (award.revoked ? 0 : award.amount), 0)

// Earlier builds kept an undivided opening bonus. Attribute it only when the
// historical milestones exactly explain that amount; never invent a balance.
export const repairOpeningEarnings = state => {
  const journal = state.streakEarnings
  if (!journal || journal.openingReconciled) return state
  const latest = new Map()
  for (const event of getStreakEvents(state)) {
    if (journal.seen.includes(event.id) && !journal.awards.some(award => award.id === event.id)) latest.set(event.scope, event)
  }
  const candidates = [...latest.values()]
  const explained = candidates.reduce((sum, event) => sum + event.amount, 0)
  const matched = journal.opening > 0 && explained === journal.opening
  return { ...state, streakEarnings: { ...journal, openingReconciled: true,
    opening: matched ? 0 : journal.opening,
    ...(matched ? { originalOpening: journal.opening } : {}),
    awards: matched ? [...journal.awards, ...candidates.map(event => ({ ...event,
      earnedAt: event.date, recoveredOpening: true, requirements: requirementsFor(event, state) }))] : journal.awards,
  } }
}

// Retain the original journal for recovery while excluding awards whose source
// habits were deleted. This also repairs already-empty installations on load.
export const removeOrphanedEarnings = (state, previous = state) => {
  const journal = state.streakEarnings
  if (!journal) return state
  const ids = new Set(state.habits.map(habit => habit.id))
  const awards = journal.awards.map(award => {
    const requirements = award.requirements || requirementsFor(award, previous)
    const orphan = !ids.size || (typeof award.scope === 'string' && award.scope !== 'global' && !ids.has(award.scope)) ||
      requirements.some(requirement => !ids.has(requirement.habitId))
    return orphan && (!award.revoked || !award.removedWithHabit)
      ? { ...award, requirements, revoked: true, removedWithHabit: true }
      : !award.requirements && requirements.length ? { ...award, requirements } : award
  })
  const openingRevoked = journal.openingRevoked || (!ids.size && journal.opening > 0)
  if (awards.every((award, index) => award === journal.awards[index]) &&
      Boolean(openingRevoked) === Boolean(journal.openingRevoked)) return state
  return { ...state, streakEarnings: { ...journal, awards, openingRevoked: Boolean(openingRevoked) } }
}
