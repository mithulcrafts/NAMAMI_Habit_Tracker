import { Rewards } from '../components/Rewards'
import { EarnedBadges } from '../components/EarnedBadges'

export const RewardsPage = ({
  rewards,
  claimedRewards,
  points,
  lifetimePoints,
  pointsSpent,
  earnedBadges,
  badgeDefinitions,
  habits,
  streakFreezes,
  streakFreezeCost,
  onBuyStreakFreeze,
  onAddReward,
  onClaimReward,
  onUpdateReward,
  onDeleteReward,
}) => {
  const totalEarned = lifetimePoints ?? points
  const totalSpent = pointsSpent ?? 0

  const milestonesSection = (
    <section className="space-y-3">
      <h3 className="font-editorial text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
        Milestones
      </h3>
      <EarnedBadges earnedBadges={earnedBadges} badgeDefinitions={badgeDefinitions} habits={habits} />
    </section>
  )

  return (
    <div className="space-y-6">
      {/* Editorial Title + Accent Rule */}
      <div>
        <h2 className="font-editorial text-5xl font-extrabold leading-[0.88] tracking-tight sm:text-6xl" style={{ color: 'var(--text-primary)' }}>
          Your
          <span className="block">rewards.</span>
        </h2>
        <div className="mt-3 h-1 w-12" style={{ backgroundColor: 'var(--accent)' }} />
      </div>

      {/* Pure Typographic Wallet Block (No Card) */}
      <section aria-label="Available MITHURA">
        <p className="font-meta text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-secondary)' }}>
          AVAILABLE MITHURA
        </p>
        <p className="font-editorial mt-1 text-7xl font-extrabold leading-[0.85] tracking-tight sm:text-8xl" style={{ color: 'var(--text-primary)' }}>
          {points}
        </p>
        <div className="mt-3 flex items-center gap-6">
          <div>
            <p className="font-editorial text-2xl font-bold leading-none" style={{ color: 'var(--text-primary)' }}>
              {totalEarned}
            </p>
            <p className="mt-1 font-meta text-[10px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
              EARNED
            </p>
          </div>
          <div className="h-7 w-px" style={{ backgroundColor: 'var(--border-color)' }} />
          <div>
            <p className="font-editorial text-2xl font-bold leading-none" style={{ color: 'var(--text-primary)' }}>
              {totalSpent}
            </p>
            <p className="mt-1 font-meta text-[10px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
              SPENT
            </p>
          </div>
        </div>
      </section>

      <Rewards
        rewards={rewards}
        claimedRewards={claimedRewards}
        points={points}
        streakFreezes={streakFreezes}
        streakFreezeCost={streakFreezeCost}
        onBuyStreakFreeze={onBuyStreakFreeze}
        onAdd={onAddReward}
        onClaim={onClaimReward}
        onUpdate={onUpdateReward}
        onDelete={onDeleteReward}
        renderMilestones={milestonesSection}
      />
    </div>
  )
}
