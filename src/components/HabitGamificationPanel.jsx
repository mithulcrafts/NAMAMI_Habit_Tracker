import { isValidScoringPatch } from '../utils/scoringValidation'

export const HabitGamificationPanel = ({ habit, onUpdate }) => {
  const customPoints = habit.customPoints ?? 10
  const customBonuses = habit.customStreakBonuses ?? { 3: 2, 7: 5, 30: 10 }

  const update = (id, useGlobal, points, bonuses) => {
    if (isValidScoringPatch({ customPoints: points, customStreakBonuses: bonuses })) {
      onUpdate(id, useGlobal, points, bonuses)
    }
  }

  return (
    <div className="divide-y divide-[var(--border-color)] border-t border-b border-[var(--border-color)]">
      <div className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div>
          <label htmlFor="habit-panel-custom-points" className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            MITHURA per completion
          </label>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Points earned for each completion</p>
        </div>
        <input
          id="habit-panel-custom-points"
          type="number"
          min="0"
          value={customPoints}
          onChange={(e) => update(habit.id, false, Number(e.target.value), customBonuses)}
          className="w-20 px-2.5 py-1 text-right font-meta text-sm"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div>
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>Streak bonuses</p>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>3 / 7 / 30 milestone payouts</p>
        </div>
        <div className="flex items-center gap-2">
          {[3, 7, 30].map((days) => (
            <div key={days} className="flex items-center gap-1">
              <label htmlFor={`habit-panel-streak-${days}`} className="font-meta text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                {days}d
              </label>
              <input
                id={`habit-panel-streak-${days}`}
                type="number"
                min="0"
                value={customBonuses?.[days] ?? 0}
                onChange={(e) =>
                  update(
                    habit.id,
                    false,
                    customPoints,
                    { ...customBonuses, [days]: Number(e.target.value) },
                  )
                }
                className="w-14 px-2 py-1 text-center font-meta text-xs"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
