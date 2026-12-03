import { useState } from 'react'
import { MithuraHistory } from '../components/MithuraHistory'
import { Heatmap } from '../components/Heatmap'
import { ProgressCharts } from '../components/ProgressCharts'
import { Badges } from '../components/Badges'
import { HabitGamificationPanel } from '../components/HabitGamificationPanel'
import { formatDate, todayKey } from '../utils/date'
import { getRecordedDates, isHabitCompletedOnDate } from '../utils/habitProgress'

const SnowflakeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="shrink-0">
    <line x1="12" y1="2" x2="12" y2="22" />
    <line x1="3.3" y1="7" x2="20.7" y2="17" />
    <line x1="20.7" y1="7" x2="3.3" y2="17" />
    <polyline points="9,4 12,7 15,4" />
    <polyline points="9,20 12,17 15,20" />
  </svg>
)

export const HabitDetail = ({
  habit,
  habitIndex = 0,
  points,
  earnedBadges,
  mithuraHistory = [],
  streakFreezes = 0,
  onUseStreakFreeze,
  onToggleCompletion,
  onVerifyHabit,
  onScheduleReminder,
  onClose,
  onUpdateHabitGamification,
}) => {
  const [selectedVerifyDate, setSelectedVerifyDate] = useState(() => todayKey())
  const [verifyFeedback, setVerifyFeedback] = useState(null)
  const [reminderTime, setReminderTime] = useState(
    () => `${String(habit?.reminder?.hour ?? 20).padStart(2, '0')}:${String(habit?.reminder?.minute ?? 0).padStart(2, '0')}`,
  )
  const [reminderEnabled, setReminderEnabled] = useState(() => Boolean(habit?.reminder?.enabled))
  const [reminderStatus, setReminderStatus] = useState(null)

  if (!habit) return null

  const completionRate = habit.completionRate ?? 0
  const lastCheck = getRecordedDates(habit)
    .filter(d => isHabitCompletedOnDate(habit, d))
    .sort()
    .pop()

  const ordinal = String(habitIndex + 1).padStart(2, '0')
  const today = todayKey()
  const isCompletedToday = isHabitCompletedOnDate(habit, today)
  const isFrozenToday = habit.freezeDates?.[today] === true
  const canFreezeToday = Boolean(onUseStreakFreeze) && !isCompletedToday && !isFrozenToday && streakFreezes > 0

  const subtitleParts = [habit.name]
  if (habit.category) subtitleParts.push(habit.category)
  if (habit.goalType === 'count') subtitleParts.push(`${habit.goalTarget} items`)
  else if (habit.goalType === 'duration') subtitleParts.push(`${habit.goalTarget} min`)
  else subtitleParts.push(habit.frequency)
  if (habit.startDate) subtitleParts.push(`since ${habit.startDate}`)

  return (
    <section aria-label="Habit detail" className="glass space-y-5 p-5 fade-in">
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
        <button
          type="button"
          onClick={onClose}
          className="font-meta text-xs uppercase tracking-wider hover:underline"
          style={{ color: 'var(--text-primary)' }}
        >
          ← Back
        </button>
        <span className="font-meta text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-secondary)' }}>
          HABIT / {ordinal}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="font-meta text-xs uppercase tracking-wider hover:underline"
          style={{ color: 'var(--text-secondary)' }}
        >
          Close
        </button>
      </div>

      {/* Editorial Heading */}
      <div>
        <h2 className="font-editorial text-5xl font-extrabold leading-[0.88] tracking-tight sm:text-6xl" style={{ color: 'var(--text-primary)' }}>
          Habit
          <span className="block">{habit.name}</span>
        </h2>
        <p className="mt-2 font-meta text-xs" style={{ color: 'var(--text-secondary)' }}>
          {subtitleParts.join(' · ')}
          {habit.description ? ` — ${habit.description}` : ''}
        </p>
      </div>

      {/* Asymmetric Metric Block + Progress Bar */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-end gap-3">
            <span className="font-editorial text-6xl font-extrabold leading-[0.85]" style={{ color: 'var(--text-primary)' }}>
              {String(habit.streak).padStart(2, '0')}
            </span>
            <span className="font-meta pb-1 text-xs font-semibold uppercase leading-tight tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              {habit.frequency === 'weekly' ? 'WEEK' : 'DAY'}
              <br />
              STREAK
            </span>
          </div>

          <div className="flex items-end gap-6">
            <div>
              <p className="font-editorial text-3xl font-bold leading-none" style={{ color: 'var(--text-primary)' }}>
                {habit.isDailyHabit ? habit.totalCompleted : `${habit.totalCompleted} / ${habit.targetDays}`}
              </p>
              <p className="mt-1 font-meta text-[10px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
                {habit.isDailyHabit ? 'TOTAL COMPLETED' : 'CHALLENGE DAYS'}
              </p>
            </div>
            <span className="font-meta text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {completionRate}%
            </span>
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-[2px]" style={{ backgroundColor: 'var(--border-color)' }}>
          <div
            className="h-full transition-all duration-300"
            title={habit.isDailyHabit ? 'Completion across the last 30 scheduled periods; unfinished current periods are excluded.' : 'Completion toward your target.'}
            style={{ width: `${completionRate}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 font-meta text-[11px]" style={{ color: 'var(--text-secondary)' }}>
          <span>LAST DONE: {lastCheck ? formatDate(lastCheck) : '—'}</span>
          <span>MITHURA EARNED: {habit.mithuraEarned ?? 0}</span>
        </div>
      </div>

      {/* Consistency Heatmap */}
      <Heatmap
        history={habit.history}
        habitColor={habit.habitColor}
        habitName={habit.name}
        goalType={habit.goalType}
        goalTarget={habit.goalTarget}
        goalHistory={habit.goalHistory}
        goalChanges={habit.goalChanges}
        dailyValueHistory={habit.dailyValueHistory}
        freezeDates={habit.freezeDates}
      />

      {/* Weekly & Monthly Charts */}
      <ProgressCharts history={habit.history} />

      {/* Habit Gamification Settings Rows */}
      <HabitGamificationPanel habit={habit} onUpdate={onUpdateHabitGamification} />

      {/* Automatic Verification & Native Reminder */}
      {habit.autoVerification?.enabled && (
        <div className="surface-raised space-y-2.5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-meta text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
                AUTOMATIC VERIFICATION
              </p>
              <p className="mt-0.5 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                {habit.autoVerification.type.replaceAll('_', ' ')} ({habit.autoVerification.operator.replaceAll('_', ' ')} {habit.autoVerification.target} {habit.autoVerification.unit}
                {habit.autoVerification.type === 'avoid_app_after' ? ` · after ${habit.autoVerification.cutoffTime || '22:00'}` : ''}
                {habit.autoVerification.packageName ? ` · app: ${habit.autoVerification.packageName}` : ''})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="Verification date"
                max={today}
                value={selectedVerifyDate}
                onChange={(e) => {
                  setSelectedVerifyDate(e.target.value || today)
                  setVerifyFeedback(null)
                }}
                className="px-2 py-1 font-meta text-xs"
              />
              {onVerifyHabit && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onVerifyHabit(habit.id, selectedVerifyDate)
                    if (res?.ok) {
                      setVerifyFeedback(
                        res.status === 'pending_end_of_day'
                          ? `Current (${selectedVerifyDate}): ${res.observedValue} ${res.unit} (verifies at day end)`
                          : `Verified (${selectedVerifyDate}): ${res.observedValue} ${res.unit} (${res.passed ? 'Passed' : 'Not met'})`,
                      )
                    } else {
                      setVerifyFeedback(`Verification unavailable (${res?.status || 'error'})`)
                    }
                  }}
                  className="btn-outline px-3 py-1.5 font-meta text-xs uppercase tracking-wider"
                >
                  Verify now
                </button>
              )}
              {onToggleCompletion && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const val = habit.goalType === 'binary' ? null : (habit.goalTarget || 1)
                      onToggleCompletion(habit.id, selectedVerifyDate, true, val)
                      setVerifyFeedback(`Manually marked Done for ${selectedVerifyDate}`)
                    }}
                    className="btn-outline px-2.5 py-1.5 font-meta text-xs uppercase tracking-wider"
                  >
                    Mark Done
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const val = habit.goalType === 'binary' ? null : 0
                      onToggleCompletion(habit.id, selectedVerifyDate, false, val)
                      setVerifyFeedback(`Manually marked Not Done for ${selectedVerifyDate}`)
                    }}
                    className="btn-outline px-2.5 py-1.5 font-meta text-xs uppercase tracking-wider"
                  >
                    Mark Not Done
                  </button>
                </>
              )}
            </div>
          </div>
          {habit.verificationEvidence?.[selectedVerifyDate] && (
            <p className="font-meta text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Evidence ({selectedVerifyDate}): {habit.verificationEvidence[selectedVerifyDate].observedValue ?? '—'} ·{' '}
              {habit.verificationEvidence[selectedVerifyDate].manualOverride
                ? `Manually overridden (${isHabitCompletedOnDate(habit, selectedVerifyDate) ? 'Done' : 'Not done'})`
                : habit.verificationEvidence[selectedVerifyDate].status}
            </p>
          )}
          {verifyFeedback && (
            <p className="font-meta text-[11px]" style={{ color: 'var(--accent)' }}>
              {verifyFeedback}
            </p>
          )}
        </div>
      )}

      {onScheduleReminder && (
        <div className="surface-raised flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="font-meta text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
              DAILY REMINDER (ANDROID)
            </p>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Schedule a native daily check-in notification
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="time"
              aria-label="Reminder time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="px-2 py-1 font-meta text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                const [h, m] = reminderTime.split(':').map(Number)
                const nextEnabled = !reminderEnabled
                const res = await onScheduleReminder(habit.id, { enabled: nextEnabled, hour: h || 20, minute: m || 0 })
                setReminderEnabled(nextEnabled)
                setReminderStatus(res?.ok ? (nextEnabled ? `Scheduled for ${reminderTime}` : 'Reminder disabled') : 'Saved locally (Android app required for native alarm)')
              }}
              className="btn-outline px-3 py-1.5 font-meta text-xs uppercase tracking-wider"
            >
              {reminderEnabled ? 'Disable reminder' : 'Enable reminder'}
            </button>
          </div>
          {reminderStatus && (
            <p className="w-full font-meta text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {reminderStatus}
            </p>
          )}
        </div>
      )}

      {/* Habit MITHURA Breakdown */}
      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <p className="font-meta text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
            MITHURA earned from this habit
          </p>
          <span className="font-editorial text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {habit.mithuraEarned ?? 0}
          </span>
        </div>
        <MithuraHistory entries={mithuraHistory} />
      </div>

      {/* Streak Badges */}
      <Badges frequency={habit.frequency} maxStreak={habit.streak} points={points} earnedBadges={earnedBadges} habitId={habit.id} />

      {/* Neutral Raised Streak Freeze Strip */}
      <div className="surface-raised flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <SnowflakeIcon />
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Use streak freeze</p>
            <p className="font-meta text-xs" style={{ color: 'var(--text-secondary)' }}>
              {isFrozenToday ? 'Freeze active for today' : `${streakFreezes} available`}
            </p>
          </div>
        </div>
        {onUseStreakFreeze && (
          <button
            type="button"
            disabled={!canFreezeToday}
            onClick={() => onUseStreakFreeze(habit.id, today)}
            className="font-meta text-xs font-semibold uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-40"
            style={{ color: 'var(--text-primary)' }}
          >
            {isFrozenToday ? 'ACTIVE' : 'USE →'}
          </button>
        )}
      </div>
    </section>
  )
}
