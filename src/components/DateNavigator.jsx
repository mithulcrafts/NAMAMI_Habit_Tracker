import { memo, useRef } from 'react'

export const DateNavigator = memo(function DateNavigator({
  selectedDateDisplay,
  selectedDateKey,
  relativeLabel = 'Today',
  today,
  isToday,
  onPreviousDay,
  onNextDay,
  onDateChange,
}) {
  const dateInputRef = useRef(null)
  const [year, month, day] = (selectedDateKey || today || '').split('-').map(Number)
  const dateObj = year && month && day ? new Date(year, month - 1, day) : new Date()
  const dayNumber = String(dateObj.getDate()).padStart(2, '0')
  const weekday = dateObj.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase()
  const monthYear = dateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase()

  const openDatePicker = () => {
    const input = dateInputRef.current
    if (!input) return
    if (typeof input.showPicker === 'function') {
      input.showPicker()
      return
    }
    input.click()
  }

  return (
    <section aria-label="Date navigation" className="pb-2">
      <p className="font-meta text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
        {relativeLabel}
      </p>

      <div className="mt-1 flex items-center gap-5 sm:gap-7">
        <span
          className="font-editorial text-[4.5rem] font-extrabold leading-[0.86] tracking-tight sm:text-[5.5rem]"
          style={{ color: 'var(--text-primary)' }}
        >
          {dayNumber}
        </span>

        <div className="flex min-w-0 flex-col justify-between gap-2.5">
          <div>
            <p className="font-editorial text-xl font-bold leading-tight tracking-wide sm:text-2xl" style={{ color: 'var(--text-primary)' }}>
              {weekday}
            </p>
            <p className="font-editorial text-xl font-bold leading-tight tracking-wide sm:text-2xl" style={{ color: 'var(--text-secondary)' }}>
              {monthYear}
            </p>
            <span className="sr-only date-display-safe">{selectedDateDisplay}</span>
          </div>

          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={onPreviousDay}
              aria-label="Previous day"
              className="date-nav-btn flex h-8 w-8 items-center justify-center font-meta text-base leading-none"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={openDatePicker}
              className="date-nav-btn flex h-8 w-8 items-center justify-center"
              aria-label="Select date"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4 pointer-events-none">
                <rect x="3" y="5" width="18" height="16" rx="2" ry="2" />
                <line x1="16" y1="3" x2="16" y2="7" />
                <line x1="8" y1="3" x2="8" y2="7" />
                <line x1="3" y1="11" x2="21" y2="11" />
              </svg>
            </button>
            <input
              ref={dateInputRef}
              aria-label="Select date"
              type="date"
              max={today}
              value={selectedDateKey}
              onChange={(e) => onDateChange(e.target.value)}
              className="pointer-events-none absolute h-px w-px opacity-0"
              tabIndex={-1}
            />
            <button
              type="button"
              onClick={onNextDay}
              disabled={isToday}
              aria-label="Next day"
              className="date-nav-btn flex h-8 w-8 items-center justify-center font-meta text-base leading-none disabled:cursor-not-allowed disabled:opacity-40"
            >
              ›
            </button>
          </div>
        </div>
      </div>
    </section>
  )
})
