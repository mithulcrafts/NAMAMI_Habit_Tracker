import { useState } from 'react'
import { todayKey } from '../utils/date'
import { shiftDate } from '../utils/schedule'
import { isHabitCompletedOnDate, currentGoal, goalOnDate } from '../utils/habitProgress'

export const HabitCard = ({
  habit,
  index = 0,
  selectedDateKey,
  isToday,
  onToggle,
  onOpen,
  onEdit,
  onDelete,
  streakFreezes = 0,
  onUseStreakFreeze,
  onRemoveStreakFreeze,
}) => {
  const today = todayKey()
  const [valueInput, setValueInput] = useState('')

  const dateKey = selectedDateKey || today
  const recordedGoal = goalOnDate(habit, dateKey)
  const loggingGoal = dateKey === today ? currentGoal(habit) : recordedGoal
  const doneToday = habit.history?.[dateKey]
  const todayValue = habit.dailyValueHistory?.[dateKey] ?? null
  const goalMet = isHabitCompletedOnDate(habit, dateKey)
  const isFrozen = habit.freezeDates?.[dateKey] === true
  const isFuture = dateKey > today
  const canUseFreeze = Boolean(onUseStreakFreeze) && !isFuture && !goalMet && !isFrozen && streakFreezes > 0

  const ordinal = String(index + 1).padStart(2, '0')
  const unitLabel = loggingGoal.goalType === 'duration' ? 'minutes' : 'pages'

  // Build 7-cell mini square strip ending at dateKey
  const recentSevenDays = Array.from({ length: 7 }, (_, i) => {
    const key = shiftDate(dateKey, i - 6)
    return {
      key,
      done: isHabitCompletedOnDate(habit, key),
      frozen: habit.freezeDates?.[key] === true,
    }
  })

  const metaParts = []
  if (habit.category && habit.category !== 'General') metaParts.push(habit.category)
  if (recordedGoal.goalType === 'count') metaParts.push(`${recordedGoal.goalTarget} items`)
  else if (recordedGoal.goalType === 'duration') metaParts.push(`${recordedGoal.goalTarget} min`)
  else metaParts.push(habit.frequency === 'weekly' ? 'Weekly' : habit.frequency === 'custom' ? 'Custom' : 'Daily')

  metaParts.push(`${habit.streak}${habit.frequency === 'weekly' ? 'w' : 'd'} streak`)
  if (!habit.isDailyHabit && habit.targetDays) metaParts.push(`${habit.totalCompleted}/${habit.targetDays} days`)

  const handleSubmitValue = () => {
    if (valueInput === '' || isNaN(valueInput)) return
    const value = Number(valueInput)
    if (!Number.isFinite(value) || value < 0) {
      alert('Please enter a number of 0 or more.')
      return
    }
    onToggle(habit.id, dateKey, value >= (loggingGoal.goalTarget || 1), value)
    setValueInput('')
  }

  return (
    <article className="fade-in border-b border-[var(--border-color)] py-4 first:pt-2">
      <div className="flex items-start justify-between gap-3">
        {/* Left: Ordinal + Title + Meta + 7-cell square strip */}
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span
            className="font-meta pt-0.5 text-sm font-bold leading-none"
            style={{ color: goalMet ? 'var(--accent)' : 'var(--text-secondary)' }}
          >
            {ordinal}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <button
                type="button"
                onClick={() => onOpen(habit.id)}
                className="break-words text-left text-lg font-semibold leading-snug hover:underline"
                style={{ color: 'var(--text-primary)' }}
              >
                {habit.name}
              </button>
              {!isToday && (
                <span className="font-meta text-[10px] uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                  Editing past day
                </span>
              )}
            </div>

            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {metaParts.join(' · ')}
            </p>
            {habit.description && (
              <p className="mt-0.5 truncate text-xs" style={{ color: 'var(--text-tertiary)' }}>
                {habit.description}
              </p>
            )}

            {/* 7-cell mini streak square strip */}
            <div className="mt-2.5 flex items-center gap-1" aria-label="Last 7 days">
              {recentSevenDays.map((cell) => (
                <span
                  key={cell.key}
                  title={cell.key}
                  className="inline-block h-3 w-3 rounded-[2px]"
                  style={{
                    backgroundColor: cell.done
                      ? 'var(--accent)'
                      : cell.frozen
                        ? 'var(--text-secondary)'
                        : 'var(--cell-empty)',
                    opacity: cell.frozen ? 0.55 : 1,
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Right: Actions + Functional logging control */}
        <div className="flex shrink-0 flex-col items-end gap-2.5">
          <div className="flex items-center gap-2.5 font-meta text-[11px] uppercase tracking-wider">
            <button
              type="button"
              onClick={() => onOpen(habit.id)}
              className="transition-colors hover:underline"
              style={{ color: 'var(--text-secondary)' }}
            >
              View detail
            </button>
            <button
              type="button"
              onClick={() => onEdit(habit)}
              className="transition-colors hover:underline"
              style={{ color: 'var(--text-secondary)' }}
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(habit.id)}
              className="transition-colors hover:underline"
              style={{ color: 'var(--text-secondary)' }}
            >
              Delete
            </button>
          </div>

          {loggingGoal.goalType === 'binary' ? (
            <button
              type="button"
              onClick={() => onToggle(habit.id, dateKey, !doneToday)}
              aria-label={doneToday ? (isToday ? 'Completed today' : 'Completed') : (isToday ? 'Mark done today' : 'Mark done')}
              className="flex items-center gap-2 rounded-[4px] border px-2.5 py-1.5 font-meta text-xs font-medium transition-colors"
              style={{
                borderColor: doneToday ? 'var(--accent)' : 'var(--border-color)',
                backgroundColor: doneToday ? 'var(--bg-raised)' : 'transparent',
                color: 'var(--text-primary)',
              }}
            >
              <span
                aria-hidden="true"
                className="flex h-4 w-4 items-center justify-center rounded-[2px] border text-[11px] font-bold"
                style={{
                  borderColor: doneToday ? 'var(--accent)' : 'var(--border-color)',
                  color: 'var(--accent)',
                }}
              >
                {doneToday ? '✓' : ''}
              </span>
              <span>{doneToday ? 'Done' : (isToday ? 'Mark done' : 'Mark')}</span>
            </button>
          ) : (
            <div className="flex flex-col items-end gap-1">
              <span className="font-meta text-[11px]" style={{ color: goalMet ? 'var(--accent)' : 'var(--text-secondary)' }}>
                {todayValue ?? 0} / {recordedGoal.goalTarget} {loggingGoal.goalType === 'duration' ? 'minutes' : 'completed'}
                {goalMet && ' ✓'}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0"
                  aria-label={`Enter ${unitLabel}`}
                  placeholder={loggingGoal.goalType === 'count' ? '0' : '0'}
                  value={valueInput}
                  onChange={(e) => setValueInput(e.target.value)}
                  className="w-16 px-2 py-1 text-center font-meta text-xs"
                />
                <button
                  type="button"
                  onClick={handleSubmitValue}
                  disabled={valueInput === ''}
                  className="btn-accent px-3 py-1.5 font-meta text-xs uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-40"
                >
                  LOG
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Freeze status / action row only when frozen or freezes available for incomplete day */}
      {(isFrozen || canUseFreeze) && (
        <div className="mt-2.5 flex flex-wrap items-center justify-end gap-3 pl-7 font-meta text-[11px]">
          {isFrozen ? (
            <>
              <span style={{ color: 'var(--text-secondary)' }}>Streak freeze used for this day</span>
              <button
                type="button"
                onClick={() => onRemoveStreakFreeze?.(habit.id, dateKey)}
                className="btn-outline px-2.5 py-1 uppercase tracking-wider"
              >
                Remove streak freeze
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onUseStreakFreeze?.(habit.id, dateKey)}
              className="btn-outline px-2.5 py-1 uppercase tracking-wider"
            >
              Use streak freeze
            </button>
          )}
        </div>
      )}
    </article>
  )
}
