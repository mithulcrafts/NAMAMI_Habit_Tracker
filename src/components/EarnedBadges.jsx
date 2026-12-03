const MilestoneStamp = ({ badge }) => {
  const isPoints = badge.type === 'points'
  const text = isPoints ? String(badge.requirement) : String(badge.requirement)

  return (
    <svg width="46" height="46" viewBox="0 0 46 46" fill="none" aria-hidden="true" className="shrink-0">
      {badge.id === 'streak-3' && (
        <>
          <circle cx="23" cy="23" r="19" stroke="var(--accent)" strokeWidth="2" />
          <circle cx="23" cy="23" r="14" stroke="var(--accent)" strokeWidth="1" />
        </>
      )}
      {badge.id === 'streak-7' && (
        <>
          <polygon
            points="23,2 27,8 34,6 36,12 42,14 40,21 44,26 39,31 40,37 33,38 30,44 23,41 16,44 13,38 6,37 7,31 2,26 6,21 4,14 10,12 12,6 19,8"
            stroke="var(--accent)"
            strokeWidth="1.6"
            fill="none"
          />
          <circle cx="23" cy="23" r="13" stroke="var(--accent)" strokeWidth="1" />
        </>
      )}
      {(badge.id === 'streak-30' || isPoints) && (
        <>
          <polygon points="23,3 43,23 23,43 3,23" stroke="var(--text-primary)" strokeWidth="1.8" />
          <polygon points="23,8 38,23 23,38 8,23" stroke="var(--text-secondary)" strokeWidth="1" />
        </>
      )}
      <text
        x="23"
        y="27"
        textAnchor="middle"
        fill="var(--text-primary)"
        fontSize={text.length >= 3 ? '11' : '14'}
        fontWeight="700"
        fontFamily="Barlow Condensed, sans-serif"
      >
        {text}
      </text>
    </svg>
  )
}

export const EarnedBadges = ({ earnedBadges, badgeDefinitions, habits }) => {
  const badgeCounts = {}
  const badgesByHabit = {}

  earnedBadges?.forEach((badge) => {
    const badgeId = badge.badgeId
    badgeCounts[badgeId] = (badgeCounts[badgeId] || 0) + 1

    if (badge.habitId) {
      if (!badgesByHabit[badgeId]) {
        badgesByHabit[badgeId] = {}
      }
      badgesByHabit[badgeId][badge.habitId] = (badgesByHabit[badgeId][badge.habitId] || 0) + 1
    }
  })

  if (!earnedBadges || earnedBadges.length === 0) {
    return (
      <div className="border-t border-b border-[var(--border-color)] py-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
        No badges earned yet. Start building habits to earn badges!
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {badgeDefinitions
        .filter((badge) => badgeCounts[badge.id])
        .map((badge) => {
          const count = badgeCounts[badge.id] || 0
          const habitsForBadge = badgesByHabit[badge.id] || {}

          return (
            <div key={badge.id} className="flex flex-col items-center border border-[var(--border-color)] p-4 text-center rounded-[4px]">
              <MilestoneStamp badge={badge} />
              <p className="mt-2.5 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                {badge.label}
              </p>
              <p className="mt-0.5 font-meta text-[10px] uppercase tracking-[0.12em]" style={{ color: 'var(--accent)' }}>
                EARNED {count}x
              </p>

              {badge.habitSpecific && Object.keys(habitsForBadge).length > 0 && (
                <div className="mt-2 w-full space-y-1 border-t border-[var(--border-subtle)] pt-2 text-left">
                  {Object.entries(habitsForBadge).map(([habitId, habitCount]) => {
                    const habit = habits?.find((h) => h.id === habitId)
                    const name = habit?.name || earnedBadges.find(entry => entry.habitId === habitId && entry.habitName)?.habitName || 'Unknown habit'
                    return (
                      <div key={habitId} className="flex items-center justify-between font-meta text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                        <span className="truncate">{name}</span>
                        <span className="ml-2 shrink-0">{habitCount}x</span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
    </div>
  )
}
