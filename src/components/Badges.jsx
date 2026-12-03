const badgeList = [
  { id: 'streak-3', label: '3-day Streak', requirement: 3 },
  { id: 'streak-7', label: '7-day Streak', requirement: 7 },
  { id: 'streak-30', label: '30-day Streak', requirement: 30 },
]

const EMPTY_BADGES = []

const StampIcon = ({ requirement, unlocked }) => {
  const stroke = unlocked ? 'var(--accent)' : 'var(--text-tertiary)'
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none" aria-hidden="true" className="shrink-0">
      {requirement === 3 && (
        <>
          <circle cx="21" cy="21" r="18" stroke={stroke} strokeWidth="2" />
          <circle cx="21" cy="21" r="13" stroke={stroke} strokeWidth="1" />
        </>
      )}
      {requirement === 7 && (
        <>
          <polygon
            points="21,2 25,7 31,5 33,11 39,13 37,19 40,24 35,28 36,34 30,35 27,40 21,38 15,40 12,35 6,34 7,28 2,24 5,19 3,13 9,11 11,5 17,7"
            stroke={stroke}
            strokeWidth="1.6"
            fill="none"
          />
          <circle cx="21" cy="21" r="12" stroke={stroke} strokeWidth="1" />
        </>
      )}
      {requirement === 30 && (
        <>
          <polygon points="21,3 39,21 21,39 3,21" stroke={stroke} strokeWidth="1.8" />
          <polygon points="21,8 34,21 21,34 8,21" stroke={stroke} strokeWidth="1" />
        </>
      )}
      <text
        x="21"
        y="25"
        textAnchor="middle"
        fill={unlocked ? 'var(--text-primary)' : 'var(--text-tertiary)'}
        fontSize="12"
        fontWeight="700"
        fontFamily="Barlow Condensed, sans-serif"
      >
        {requirement}
      </text>
    </svg>
  )
}

export const Badges = ({ maxStreak, earnedBadges = EMPTY_BADGES, habitId = null, frequency = 'daily' }) => {
  const hasEarnedBadge = (badgeId) =>
    earnedBadges.some((badge) => badge.badgeId === badgeId && badge.habitId === habitId)

  return (
    <div className="space-y-3 border-t border-[var(--border-color)] pt-4">
      <h3 className="font-editorial text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
        Badges Earned
      </h3>
      <div className="grid gap-3 sm:grid-cols-3">
        {badgeList.map((badge) => {
          const unlockedByProgress = maxStreak >= badge.requirement
          const unlocked = unlockedByProgress || hasEarnedBadge(badge.id)
          return (
            <div
              key={badge.id}
              className={`glass p-3.5 transition ${unlocked ? '' : 'opacity-60'}`}
              style={{ borderColor: unlocked ? 'var(--accent)' : 'var(--border-color)' }}
            >
              <div className="flex items-center gap-3">
                <StampIcon requirement={badge.requirement} unlocked={unlocked} />
                <div className="min-w-0 flex-1">
                  <div
                    className="inline-block font-meta text-[10px] font-bold uppercase tracking-[0.12em]"
                    style={{ color: unlocked ? 'var(--accent)' : 'var(--text-secondary)' }}
                  >
                    {unlocked ? 'UNLOCKED' : 'LOCKED'}
                  </div>
                  <h4 className="mt-0.5 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {frequency === 'weekly' ? badge.label.replace('day', 'week') : badge.label}
                  </h4>
                  <p className="font-meta text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    {unlocked
                      ? 'Earned'
                      : `${Math.max(0, badge.requirement - (maxStreak || 0))} ${frequency === 'weekly' ? 'weeks' : 'days'} to go`}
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
