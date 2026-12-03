import CalendarHeatmap from 'react-calendar-heatmap'
import { getRecordedDates, isHabitCompletedOnDate } from '../utils/habitProgress'
import 'react-calendar-heatmap/dist/styles.css'

export const GlobalHeatmap = ({ habits }) => {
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

  const aggregated = {}
  habits.forEach((habit) => {
    getRecordedDates(habit).forEach(date => {
      if (isHabitCompletedOnDate(habit, date)) aggregated[date] = (aggregated[date] || 0) + 1
    })
  })

  const values = Object.entries(aggregated).map(([date, count]) => ({
    date,
    count: Math.min(count, habits.length),
  }))

  return (
    <section className="glass p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-editorial text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Overall consistency
        </h3>
        <span className="font-meta text-[10px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
          LAST 4 MONTHS · ALL HABITS
        </span>
      </div>
      <div className="mt-3 overflow-x-auto">
        <CalendarHeatmap
          startDate={startDateStr}
          endDate={endDateStr}
          values={values}
          classForValue={(val) => {
            if (!val || !val.count) return 'color-empty'
            const totalHabits = habits.length || 1
            const ratio = val.count / totalHabits
            if (ratio >= 0.75) return 'color-github-4'
            if (ratio >= 0.5) return 'color-github-3'
            if (ratio >= 0.25) return 'color-github-2'
            if (ratio > 0) return 'color-github-1'
            return 'color-empty'
          }}
          gutterSize={2}
          showWeekdayLabels
        />
      </div>
    </section>
  )
}
