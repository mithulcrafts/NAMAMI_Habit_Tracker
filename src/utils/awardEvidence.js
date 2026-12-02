import { getGlobalPeriods, habitPeriod, shiftDate } from './schedule'
import { isHabitCompletedOnDate } from './habitProgress'

// Store the qualifying dates when an award is earned. Later schedule edits or
// newly added habits must not rewrite the requirements of an existing award.
export const requirementsFor = (event, state) => {
  const global = event.scope === 'global'
    ? new Map(getGlobalPeriods(state.habits, event.date).map(period => [period.key, period.habitIds])) : null
  return (event.periods || []).flatMap(key => {
    const ids = global ? global.get(key) || [] : [event.scope]
    return ids.flatMap(habitId => {
      const habit = state.habits.find(h => h.id === habitId)
      if (!habit) return []
      const period = habitPeriod(habit, key)
      return [{ habitId, start: period.key, end: period.end }]
    })
  })
}

export const requirementsMet = (requirements, state) => !requirements?.length || requirements.every(requirement => {
  const habit = state.habits.find(h => h.id === requirement.habitId)
  // A deleted qualifying habit can no longer support an active award.
  if (!habit) return false
  for (let day = requirement.start; day <= requirement.end; day = shiftDate(day, 1)) {
    if (isHabitCompletedOnDate(habit, day) || habit.freezeDates?.[day] === true) return true
  }
  return false
})

export const progressChanged = (previous, next) => next.habits.some(habit => {
  const old = previous.habits.find(h => h.id === habit.id)
  return old && (old.history !== habit.history || old.dailyValueHistory !== habit.dailyValueHistory || old.freezeDates !== habit.freezeDates)
})
