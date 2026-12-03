import { MithuraHistory } from '../components/MithuraHistory'
import { useCallback, useMemo, useState } from 'react'
import { HabitCard } from '../components/HabitCard'
import { HabitForm } from '../components/HabitForm'
import { DashboardStats } from '../components/DashboardStats'
import { QuoteCard } from '../components/QuoteCard'
import { GlobalHeatmap } from '../components/GlobalHeatmap'
import { DateNavigator } from '../components/DateNavigator'
import { HabitDetail } from './HabitDetail'
import { todayKey, formatDate } from '../utils/date'
import { useToday } from '../hooks/useToday'
import { isHabitCompletedOnDate } from '../utils/habitProgress'

export const Home = ({
  habits,
  points,
  lifetimePoints,
  pointsSpent,
  bonusDays,
  mithuraHistory = [],
  globalStreak,
  earnedBadges,
  quoteOfDay,
  category,
  onCategoryChange,
  onAddCustomQuote,
  onAddHabit,
  onToggle,
  onEditHabit,
  onDeleteHabit,
  onUpdateHabitGamification,
  streakFreezes,
  onUseStreakFreeze,
  onRemoveStreakFreeze,
  onVerifyHabit,
  onScheduleReminder,
}) => {
  const [showHistory, setShowHistory] = useState(false)
  const [editing, setEditing] = useState(null)
  const [openDetailHabitId, setOpenDetailHabitId] = useState(null)
  const [categoryFilter, setCategoryFilter] = useState('All')
  // null follows Today across midnight; explicit historical selections stay put.
  const [chosenDate, setSelectedDate] = useState(null)
  const today = useToday()
  const selectedDate = chosenDate ?? new Date(`${today}T00:00:00`)
  const selectedDateKey = formatDate(selectedDate)
  const isToday = selectedDateKey === today
  const selectedDateDisplay = selectedDate.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  const relativeLabel = (() => {
    const todayDate = new Date()
    todayDate.setHours(0, 0, 0, 0)
    const selectedDay = new Date(selectedDate)
    selectedDay.setHours(0, 0, 0, 0)
    const diffDays = Math.round((todayDate - selectedDay) / 86400000)
    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return 'Yesterday'
    if (diffDays > 1) return `${diffDays} days ago`
    return 'Upcoming'
  })()

  const openDetailHabit = openDetailHabitId ? habits.find((h) => h.id === openDetailHabitId) : null
  const openDetailIndex = openDetailHabit ? habits.findIndex((h) => h.id === openDetailHabit.id) : 0

  const handlePreviousDay = useCallback(() => {
    setSelectedDate(prev => {
      const newDate = prev ? new Date(prev) : new Date()
      newDate.setDate(newDate.getDate() - 1)
      return newDate
    })
  }, [])

  const handleNextDay = useCallback(() => {
    setSelectedDate(prev => {
      const newDate = prev ? new Date(prev) : new Date()
      newDate.setDate(newDate.getDate() + 1)
      return formatDate(newDate) === todayKey() ? null : newDate
    })
  }, [])

  const handleDateChange = useCallback((value) => {
    if (!value) return
    const [year, month, day] = value.split('-').map(Number)
    const parsed = new Date(year, month - 1, day)
    if (Number.isNaN(parsed.getTime())) return
    setSelectedDate(value === todayKey() ? null : parsed)
  }, [])

  const availableCategories = useMemo(() => {
    const cats = new Set(habits.map((h) => h.category || 'General'))
    return ['All', ...cats]
  }, [habits])

  const activeCategoryFilter = availableCategories.includes(categoryFilter) ? categoryFilter : 'All'

  const sortedHabits = useMemo(
    () =>
      [...habits]
        .filter((h) => activeCategoryFilter === 'All' || (h.category || 'General') === activeCategoryFilter)
        .sort((a, b) => {
          const doneA = isHabitCompletedOnDate(a, selectedDateKey) ? 1 : 0
          const doneB = isHabitCompletedOnDate(b, selectedDateKey) ? 1 : 0
          return doneA === doneB ? b.streak - a.streak : doneA - doneB
        }),
    [habits, selectedDateKey, activeCategoryFilter],
  )

  return (
    <div className="space-y-6">
      {/* Editorial Date Hero + Slender Progress Bar */}
      <div className="space-y-4">
        <DateNavigator
          selectedDateDisplay={selectedDateDisplay}
          selectedDateKey={selectedDateKey}
          relativeLabel={relativeLabel}
          today={today}
          isToday={isToday}
          onPreviousDay={handlePreviousDay}
          onNextDay={handleNextDay}
          onDateChange={handleDateChange}
        />

        <DashboardStats
          habits={habits}
          points={points}
          lifetimePoints={lifetimePoints}
          pointsSpent={pointsSpent}
          bonusDays={bonusDays}
          globalStreak={globalStreak}
          selectedDateKey={selectedDateKey}
          onOpenHistory={() => setShowHistory(value => !value)}
        />
      </div>

      {showHistory && <MithuraHistory entries={mithuraHistory} onClose={() => setShowHistory(false)} />}

      {/* Focused Habit Detail View (replaces/expands inline when selected) */}
      {openDetailHabit && (
        <HabitDetail
          habit={openDetailHabit}
          habitIndex={openDetailIndex}
          points={lifetimePoints}
          earnedBadges={earnedBadges}
          mithuraHistory={mithuraHistory.filter(entry => entry.habitId === openDetailHabit.id)}
          streakFreezes={streakFreezes}
          onUseStreakFreeze={onUseStreakFreeze}
          onUpdateHabitGamification={onUpdateHabitGamification}
          onToggleCompletion={onToggle}
          onVerifyHabit={onVerifyHabit}
          onScheduleReminder={onScheduleReminder}
          onClose={() => setOpenDetailHabitId(null)}
        />
      )}

      {/* Main Numbered Habit List */}
      <section id="checkins" className="space-y-2">
        <div className="flex items-baseline justify-between border-b border-[var(--border-color)] pb-2">
          <h2 className="font-editorial text-4xl font-extrabold leading-none tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Your habits.
          </h2>
          {habits.length > 0 && (
            <span className="font-meta text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
              {habits.length} ACTIVE
            </span>
          )}
        </div>

        {availableCategories.length > 2 && (
          <div className="flex flex-wrap gap-1.5 pt-1" role="group" aria-label="Filter habits by category">
            {availableCategories.map((cat) => {
              const active = activeCategoryFilter === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className="rounded-[4px] border px-2.5 py-1 font-meta text-[11px] uppercase tracking-wider transition-colors"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--accent-ink)' : 'var(--text-secondary)',
                  }}
                >
                  {cat}
                </button>
              )
            })}
          </div>
        )}

        <div>
          {sortedHabits.map((habit, idx) => (
            <HabitCard
              key={habit.id}
              habit={habit}
              index={idx}
              selectedDateKey={selectedDateKey}
              isToday={isToday}
              onToggle={onToggle}
              onOpen={(id) => setOpenDetailHabitId(prev => (prev === id ? null : id))}
              onEdit={(h) => setEditing(h)}
              onDelete={onDeleteHabit}
              streakFreezes={streakFreezes}
              onUseStreakFreeze={onUseStreakFreeze}
              onRemoveStreakFreeze={onRemoveStreakFreeze}
            />
          ))}

          {!sortedHabits.length && (
            <div className="border-b border-[var(--border-color)] py-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
              No habits yet. Add your first one to begin earning MITHURA.
            </div>
          )}
        </div>
      </section>

      {/* Quote Bar */}
      <QuoteCard
        quote={quoteOfDay}
        category={category}
        onCategoryChange={onCategoryChange}
        onAddCustom={onAddCustomQuote}
      />

      {/* Add / Edit Habit Panel + Overall Consistency */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass p-5">
          <h3 className="font-editorial text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            {editing ? `Edit: ${editing.name}` : 'Add habit'}
          </h3>
          <div className="mt-4">
            <HabitForm
              key={editing?.id ?? 'new-habit-form'}
              initial={editing}
              existingCategories={availableCategories.filter((c) => c !== 'All')}
              onSave={(data) => {
                if (editing) {
                  onEditHabit(editing.id, data)
                } else {
                  onAddHabit(data)
                }
                setEditing(null)
              }}
              onCancel={editing ? () => setEditing(null) : undefined}
            />
          </div>
        </section>

        {habits.length > 0 && <GlobalHeatmap habits={habits} />}
      </div>
    </div>
  )
}
