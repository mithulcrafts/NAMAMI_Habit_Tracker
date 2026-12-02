import { todayKey } from '../utils/date'
import { isHabitCompletedOnDate } from '../utils/habitProgress'

const Stat = ({ label, value, hint, onClick }) => {
  const Container = onClick ? 'button' : 'div'
  return (
    <Container className="glass rounded-xl p-4 text-left" onClick={onClick}
      {...(onClick ? { type: 'button', 'aria-label': 'View MITHURA history' } : {})}>
      <p className="text-xs uppercase tracking-widest text-brand-100">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-white">{value}</p>
      {hint && <p className="text-sm text-slate-300">{hint}</p>}
      {onClick && <p className="mt-1 text-xs text-brand-100">View history</p>}
    </Container>
  )
}

export const DashboardStats = ({ habits, points, lifetimePoints, pointsSpent, bonusDays, globalStreak, onOpenHistory }) => {
  const today = todayKey()
  const completedToday = habits.filter((h) => isHabitCompletedOnDate(h, today))
  const bestStreak = Math.max(0, ...habits.map((h) => h.streak || 0))

  const totalEarned = lifetimePoints ?? points
  const totalSpent = pointsSpent ?? 0

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Stat label="Habits today" value={`${completedToday.length}/${habits.length}`} hint="Completed / total" />
      <Stat 
        label="Streaks" 
        value={`${globalStreak || 0} days`} 
        hint={`All habits · Best single: ${bestStreak} days`} 
      />
      <Stat
        label="MITHURA balance"
        value={points}
        onClick={onOpenHistory}
        hint={bonusDays.length
          ? `Earned ${totalEarned} · Spent ${totalSpent} · All-tasks bonuses: ${bonusDays.length} days`
          : `Earned ${totalEarned} · Spent ${totalSpent}`}
      />
    </div>
  )
}
