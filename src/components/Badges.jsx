const badgeList = [
  { id: 'streak-3', label: '3-day Streak', requirement: 3, color: 'from-emerald-400 to-emerald-600', icon: '🔥' },
  { id: 'streak-7', label: '7-day Streak', requirement: 7, color: 'from-cyan-400 to-cyan-600', icon: '🌟' },
  { id: 'streak-30', label: '30-day Streak', requirement: 30, color: 'from-purple-400 to-purple-700', icon: '👑' },
]

const EMPTY_BADGES = []

export const Badges = ({ maxStreak, earnedBadges = EMPTY_BADGES, habitId = null, frequency = 'daily' }) => {
  const hasEarnedBadge = (badgeId) =>
    earnedBadges.some((badge) => badge.badgeId === badgeId && badge.habitId === habitId)

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-brand-100">Badges Earned</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {badgeList.map((badge) => {
          const unlockedByProgress = maxStreak >= badge.requirement
          const unlocked = unlockedByProgress || hasEarnedBadge(badge.id)
          return (
            <div
              key={badge.id}
              className={`glass rounded-xl p-4 transition ${unlocked ? 'badge-glow' : 'opacity-50'}`}
            >
              <div className="flex items-start gap-3">
                <div className="text-3xl">{badge.icon}</div>
                <div className="flex-1">
                  <div
                    className={`inline-flex rounded-full bg-gradient-to-r ${badge.color} px-2 py-0.5 text-xs font-bold text-slate-900 uppercase tracking-wide`}
                  >
                    {unlocked ? 'UNLOCKED' : 'LOCKED'}
                  </div>
                  <h4 className="mt-1 text-sm font-bold uppercase tracking-wide text-white">{frequency === 'weekly' ? badge.label.replace('day', 'week') : badge.label}</h4>
                  <p className="text-xs text-slate-400 font-medium">
                    {unlocked ? 'Earned' : `${Math.max(0, badge.requirement - (maxStreak || 0))} ${frequency === 'weekly' ? 'weeks' : 'days'} to go`}
                  </p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

