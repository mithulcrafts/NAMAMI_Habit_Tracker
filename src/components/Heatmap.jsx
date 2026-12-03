import { useId } from 'react'
import CalendarHeatmap from 'react-calendar-heatmap'
import { isHabitCompletedOnDate, goalOnDate } from '../utils/habitProgress'
import 'react-calendar-heatmap/dist/styles.css'

export const Heatmap = ({
  history,
  habitColor,
  habitName,
  goalType,
  goalTarget,
  dailyValueHistory,
  freezeDates,
  goalHistory,
  goalChanges,
}) => {
  const uid = useId().replace(/:/g, '')
  const patternId = `freeze-${uid}`
  const containerId = `heatmap-${uid}`

  const endDate = new Date()
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - 120)

  const formatDateString = (d) => {
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  const endDateStr = formatDateString(endDate)
  const startDateStr = formatDateString(startDate)

  const values = (() => {
    const vals = []
    const cursor = new Date(startDate)
    const end = new Date(endDate)
    while (cursor <= end) {
      const key = formatDateString(cursor)
      const frozen = (freezeDates || {})[key] === true
      const habit = { history, goalType, goalTarget, dailyValueHistory, goalHistory, goalChanges }
      const goal = goalOnDate(habit, key)
      const done = isHabitCompletedOnDate(habit, key)
      const count = goal.goalType === 'binary' ? (done ? 1 : 0) : (dailyValueHistory?.[key] ?? 0)
      vals.push({ date: key, count, done, frozen, ...goal })
      cursor.setDate(cursor.getDate() + 1)
    }
    return vals
  })()

  return (
    <div className="space-y-2.5 border-t border-[var(--border-color)] pt-4">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h4 className="font-editorial text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Consistency
          </h4>
          {habitName && <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{habitName}</p>}
        </div>
        <span className="font-meta text-[10px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
          LAST 4 MONTHS
        </span>
      </div>

      <div className="overflow-x-auto">
        <style>{`
          #${containerId} .color-freeze { fill: url(#${patternId}) !important; opacity: 1 !important; }
        `}</style>
        <div id={containerId}>
          <svg width="0" height="0" aria-hidden="true" focusable="false">
            <defs>
              <pattern id={patternId} patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
                <rect width="6" height="6" fill={habitColor || 'var(--text-secondary)'} opacity="0.45" />
                <rect width="2" height="6" fill="var(--text-primary)" opacity="0.4" />
              </pattern>
            </defs>
          </svg>
          <CalendarHeatmap
            startDate={startDateStr}
            endDate={endDateStr}
            values={values}
            classForValue={(val) => {
              if (!val) return 'color-empty'
              if (val.frozen) return 'color-freeze'
              if (val.done) return 'color-github-4'
              if (!val.count) return 'color-empty'
              if (val.goalType === 'binary') return 'color-github-4'

              const target = val.goalTarget || 1
              const ratio = val.count / target
              if (ratio >= 0.75) return 'color-github-3'
              if (ratio >= 0.5) return 'color-github-2'
              if (ratio > 0) return 'color-github-1'
              return 'color-empty'
            }}
            titleForValue={val => val ? `${val.date}: ${val.goalType === 'binary' ? (val.done ? 'Completed' : 'Incomplete') : `${val.count}/${val.goalTarget} ${val.goalType === 'duration' ? 'minutes' : 'completed'}`}` : ''}
            gutterSize={2}
            showWeekdayLabels
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 font-meta text-[10px]" style={{ color: 'var(--text-secondary)' }}>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-[1px]" style={{ backgroundColor: 'var(--accent)' }} />
            Completed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-[1px]" style={{ backgroundColor: 'var(--cell-empty)' }} />
            Missed
          </span>
        </div>
        <div className="flex items-center gap-1">
          <span>Less</span>
          <span className="inline-block h-2.5 w-2.5 rounded-[1px]" style={{ backgroundColor: 'var(--cell-empty)' }} />
          <span className="inline-block h-2.5 w-2.5 rounded-[1px]" style={{ backgroundColor: 'var(--accent)', opacity: 0.45 }} />
          <span className="inline-block h-2.5 w-2.5 rounded-[1px]" style={{ backgroundColor: 'var(--accent)', opacity: 0.75 }} />
          <span className="inline-block h-2.5 w-2.5 rounded-[1px]" style={{ backgroundColor: 'var(--accent)' }} />
          <span>More</span>
        </div>
      </div>
    </div>
  )
}
