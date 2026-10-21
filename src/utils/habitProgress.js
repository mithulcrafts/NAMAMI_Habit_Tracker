// The saved boolean records the outcome under the goal used for that log.
// Editing a habit's current goal must not reinterpret earlier completed days.
export const isHabitCompletedOnDate = (habit, dateKey) => {
  const recorded = habit.history?.[dateKey]
  if (typeof recorded === 'boolean') return recorded
  const goal = goalOnDate(habit, dateKey)
  if (goal.goalType === 'binary') return false
  // Compatibility for numeric records that predate an accompanying boolean.
  const value = habit.dailyValueHistory?.[dateKey]
  return Number.isFinite(value) && value >= (goal.goalTarget || 1)
}

export const getRecordedDates = habit => [...new Set([
  ...Object.keys(habit.history || {}), ...Object.keys(habit.dailyValueHistory || {}),
])]

export const currentGoal = habit => ({ goalType: habit.goalType || 'binary', goalTarget: habit.goalTarget ?? null })

// Recorded logs keep their original goal. The dated configuration also covers
// previously unlogged dates when a user later backfills their history.
export const goalOnDate = (habit, dateKey) => {
  if (habit.goalHistory?.[dateKey]) return habit.goalHistory[dateKey]
  const effectiveDate = Object.keys(habit.goalChanges || {}).filter(key => key <= dateKey).sort().at(-1)
  return effectiveDate ? habit.goalChanges[effectiveDate] : currentGoal(habit)
}

export const preserveGoalChange = (habit, configuration, dateKey) => {
  const updated = { ...habit, ...configuration }
  if (updated.goalType === habit.goalType && updated.goalTarget === habit.goalTarget) return updated
  const goalHistory = { ...habit.goalHistory }
  for (const date of getRecordedDates(habit)) goalHistory[date] ??= goalOnDate(habit, date)
  return { ...updated, goalHistory, goalChanges: {
    '0000-01-01': currentGoal(habit), ...habit.goalChanges, [dateKey]: currentGoal(updated),
  } }
}
