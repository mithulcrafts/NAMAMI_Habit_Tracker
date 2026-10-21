import { requirementsFor, requirementsMet, progressChanged } from './awardEvidence'
import { todayKey } from './date'
import { getHabitPeriods } from './schedule'
import { milestoneEvents, coverageFor, freshMilestones } from './streakEarnings'

export const getBadgeEvents = (habit, today = todayKey()) =>
  milestoneEvents(getHabitPeriods(habit, today), habit.id, {}, true)

export const getFreshBadgeEvents = (habit, today = todayKey()) => {
  const events = getBadgeEvents(habit, today)
  const seen = habit.streakMilestones?.badgePeriods || []
  const covered = habit.streakMilestones?.badgeCoverage ?? events.filter(event => seen.includes(event.id)).flatMap(coverageFor)
  return freshMilestones(events, seen, covered)
}

export const initializeBadgeTracking = (state, today = todayKey()) => {
  let changed = false
  const habits = state.habits.map(habit => {
    if (Array.isArray(habit.streakMilestones?.badgePeriods) && Array.isArray(habit.streakMilestones?.badgeCoverage)) return habit
    changed = true
    // Existing badge records stay intact; historical milestones are not
    // replayed as newly earned rewards during an upgrade.
    return { ...habit, streakMilestones: { ...habit.streakMilestones,
      badgePeriods: getBadgeEvents(habit, today).map(event => event.id),
      badgeCoverage: getBadgeEvents(habit, today).flatMap(coverageFor) } }
  })
  return changed ? { ...state, habits } : state
}

export const repairHistoricalBadges = (state, today = todayKey()) => {
  if (state.badgeHistoryRepaired) return state
  const badges = [...(state.earnedBadges || [])]
  const evidence = { ...state.badgeEvidence }
  for (const habit of state.habits) {
    const matched = new Set()
    for (const event of getBadgeEvents(habit, today)) {
      const existing = badges.find(b => b.habitId === habit.id && b.badgeId === 'streak-' + event.threshold &&
        !matched.has(b.id) && (b.earnedAt === event.date || !evidence[b.id]))
      const badge = existing || { id: 'streak-badge:' + event.id, badgeId: 'streak-' + event.threshold,
        habitId: habit.id, habitName: habit.name, earnedAt: event.date,
        milestone: event.milestone, frequency: habit.frequency }
      if (!existing) badges.push(badge)
      matched.add(badge.id)
      evidence[badge.id] ??= requirementsFor(event, state)
    }
  }
  return { ...state, earnedBadges: badges, badgeEvidence: evidence, badgeHistoryRepaired: true }
}

export const reconcileBadgeCorrections = (previous, next) => {
  if (!progressChanged(previous, next)) return next
  const revoked = { ...next.revokedBadgeIds }
  for (const badge of next.earnedBadges || []) {
    if (!badge.badgeId?.startsWith('streak-')) continue
    const evidence = next.badgeEvidence?.[badge.id]
    if (evidence?.length) revoked[badge.id] = !requirementsMet(evidence, next)
  }
  return { ...next, revokedBadgeIds: revoked }
}

// Spending does not revoke points badges: eligibility uses earned points.
// Deleted habits and reversed earnings must not leave active orphaned badges.
export const activeEarnedBadges = (state, earnedPoints) => {
  const habitIds = new Set(state.habits.map(habit => habit.id))
  if (!habitIds.size) return []
  return (state.earnedBadges || []).filter(badge => {
    if (state.revokedBadgeIds?.[badge.id]) return false
    if (badge.habitId && !habitIds.has(badge.habitId)) return false
    const pointsThreshold = /^points-(\d+)$/.exec(badge.badgeId || '')
    return !pointsThreshold || earnedPoints >= Number(pointsThreshold[1])
  })
}
