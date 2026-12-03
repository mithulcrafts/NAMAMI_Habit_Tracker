import { todayKey } from '../utils/date'
import { isHabitCompletedOnDate } from '../utils/habitProgress'

export const DashboardStats = ({
  habits,
  points,
  lifetimePoints,
  pointsSpent,
  bonusDays,
  globalStreak,
  selectedDateKey,
  onOpenHistory,
}) => {
  const dateKey = selectedDateKey || todayKey()
  const completedCount = habits.filter((h) => isHabitCompletedOnDate(h, dateKey)).length
  const totalCount = habits.length
  const pct = totalCount > 0 ? Math.min(100, Math.round((completedCount / totalCount) * 100)) : 0
  const totalEarned = lifetimePoints ?? points
  const totalSpent = pointsSpent ?? 0

  return (
    <section aria-label="Daily progress and MITHURA summary" className="space-y-2">
      {/* Slender horizontal progress bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-[2px]" style={{ backgroundColor: 'var(--border-color)' }}>
        <div
          className="h-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
        />
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2 font-meta text-[11px] uppercase tracking-[0.12em]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1" style={{ color: 'var(--text-secondary)' }}>
          <span style={{ color: 'var(--text-primary)' }}>
            {completedCount} OF {totalCount} COMPLETE
          </span>
          {globalStreak > 0 && <span>· {globalStreak}D ALL-TASKS STREAK</span>}
          {bonusDays.length > 0 && <span>· {bonusDays.length} BONUS DAYS</span>}
        </div>

        {onOpenHistory ? (
          <button
            type="button"
            onClick={onOpenHistory}
            aria-label="View MITHURA history"
            className="text-right transition-colors hover:opacity-80"
          >
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{points} MITHURA</span>
            <span className="ml-2 text-[10px]" style={{ color: 'var(--text-secondary)' }}>
              (Earned {totalEarned} · Spent {totalSpent})
            </span>
          </button>
        ) : (
          <span style={{ color: 'var(--text-primary)' }}>{points} MITHURA</span>
        )}
      </div>
    </section>
  )
}
