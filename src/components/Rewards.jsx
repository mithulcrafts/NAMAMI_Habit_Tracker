import { useRef, useState } from 'react'
import { isValidRewardCost } from '../utils/scoringValidation'

const RewardGlyph = ({ index }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="shrink-0" style={{ color: 'var(--text-secondary)' }}>
    {index % 2 === 0 ? (
      <>
        <path d="M5 8h11v6a5 5 0 0 1-11 0V8z" />
        <path d="M16 9h2.5a2 2 0 0 1 0 4H16" />
        <line x1="4" y1="20" x2="17" y2="20" />
      </>
    ) : (
      <>
        <path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V9z" />
        <line x1="9" y1="7" x2="9" y2="17" strokeDasharray="2 2" />
      </>
    )}
  </svg>
)

const SnowflakeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="shrink-0">
    <line x1="12" y1="2" x2="12" y2="22" />
    <line x1="3.3" y1="7" x2="20.7" y2="17" />
    <line x1="20.7" y1="7" x2="3.3" y2="17" />
    <polyline points="9,4 12,7 15,4" />
    <polyline points="9,20 12,17 15,20" />
  </svg>
)

export const Rewards = ({
  rewards,
  claimedRewards,
  points,
  onAdd,
  onClaim,
  onUpdate,
  onDelete,
  streakFreezes = 0,
  streakFreezeCost = 60,
  onBuyStreakFreeze,
  renderMilestones,
}) => {
  const [form, setForm] = useState({ name: '', requiredPoints: 50 })
  const [editing, setEditing] = useState(null)
  const [confirmingId, setConfirmingId] = useState(null)
  const nameInputRef = useRef(null)

  const claimCounts = {}
  ;(claimedRewards || []).forEach((entry) => {
    claimCounts[entry.rewardId] = (claimCounts[entry.rewardId] || 0) + 1
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.name.trim()) return
    if (!isValidRewardCost(Number(form.requiredPoints))) {
      alert('Please enter a reward cost of at least 1 MITHURA.')
      return
    }
    onAdd({ ...form, requiredPoints: Number(form.requiredPoints) })
    setForm({ name: '', requiredPoints: 50 })
  }

  const handleEdit = (reward) => {
    setEditing(reward)
    setForm({ name: reward.name, requiredPoints: reward.requiredPoints })
  }

  const handleSaveEdit = () => {
    if (!form.name.trim()) return
    if (!isValidRewardCost(Number(form.requiredPoints))) {
      alert('Please enter a reward cost of at least 1 MITHURA.')
      return
    }
    onUpdate(editing.id, { name: form.name, requiredPoints: Number(form.requiredPoints) })
    setEditing(null)
    setForm({ name: '', requiredPoints: 50 })
  }

  return (
    <div className="space-y-6">
      {/* Your rewards list */}
      <section className="space-y-2">
        <div className="flex items-baseline justify-between border-b border-[var(--border-color)] pb-2">
          <h3 className="font-editorial text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Your rewards
          </h3>
          <button
            type="button"
            onClick={() => nameInputRef.current?.focus()}
            className="font-meta text-xs uppercase tracking-wider hover:underline"
            style={{ color: 'var(--text-secondary)' }}
          >
            + Add
          </button>
        </div>

        <div className="divide-y divide-[var(--border-color)] border-b border-[var(--border-color)]">
          {rewards.map((reward, idx) => {
            const available = points >= reward.requiredPoints
            const claimCount = claimCounts[reward.id] || 0
            return (
              <div key={reward.id} className="py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <RewardGlyph index={idx} />
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {reward.name}
                      </p>
                      <p className="font-meta text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {reward.requiredPoints} MITHURA{claimCount > 0 ? ` · CLAIMED ${claimCount}X` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleEdit(reward)}
                      className="font-meta text-[11px] uppercase tracking-wider hover:underline"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(reward.id)}
                      className="font-meta text-[11px] uppercase tracking-wider hover:underline"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Remove
                    </button>

                    {confirmingId !== reward.id && (
                      <button
                        type="button"
                        disabled={!available}
                        onClick={() => setConfirmingId(reward.id)}
                        className="btn-accent px-3.5 py-1.5 font-meta text-xs uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {available ? 'Redeem' : `Need ${Math.max(reward.requiredPoints - points, 0)}`}
                      </button>
                    )}
                  </div>
                </div>

                {confirmingId === reward.id && (
                  <div className="surface-raised mt-3 flex flex-wrap items-center justify-between gap-2 p-3">
                    <p className="font-meta text-xs" style={{ color: 'var(--text-primary)' }}>
                      Confirm spend {reward.requiredPoints} MITHURA for &ldquo;{reward.name}&rdquo;?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClaim(reward.id)
                          setConfirmingId(null)
                        }}
                        className="btn-accent px-3 py-1 font-meta text-xs uppercase tracking-wider"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingId(null)}
                        className="btn-outline px-3 py-1 font-meta text-xs uppercase tracking-wider"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}

          {!rewards.length && (
            <p className="py-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
              No rewards added yet.
            </p>
          )}
        </div>
      </section>

      {/* Milestones slot (placed here to match Fieldnotes order) */}
      {renderMilestones}

      {/* Neutral Raised Streak Freeze Strip */}
      <section className="surface-raised flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex items-center gap-3">
          <SnowflakeIcon />
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>STREAK FREEZE</p>
            <p className="font-meta text-xs" style={{ color: 'var(--text-secondary)' }}>
              {streakFreezes} available · {streakFreezeCost} MITHURA
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={!onBuyStreakFreeze || points < streakFreezeCost}
          onClick={() => onBuyStreakFreeze?.()}
          className="font-meta text-xs font-semibold uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-40"
          style={{ color: 'var(--text-primary)' }}
        >
          {points >= streakFreezeCost ? 'BUY →' : `NEED ${Math.max(streakFreezeCost - points, 0)} MORE`}
        </button>
      </section>

      {/* Add / Edit Reward Form */}
      {editing ? (
        <div className="glass space-y-3 p-4">
          <p className="font-meta text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
            EDIT REWARD
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              className="px-3 py-2 text-sm"
              placeholder="Reward name"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
            <input
              type="number"
              min="1"
              className="px-3 py-2 text-sm"
              value={form.requiredPoints}
              onChange={(e) => setForm((p) => ({ ...p, requiredPoints: e.target.value }))}
            />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setEditing(null)
                setForm({ name: '', requiredPoints: 50 })
              }}
              className="btn-outline px-4 py-2 font-meta text-xs uppercase tracking-wider"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveEdit}
              className="btn-accent px-4 py-2 font-meta text-xs uppercase tracking-wider"
            >
              Save edit
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="glass space-y-3 p-4">
          <p className="font-meta text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
            ADD NEW REWARD
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              ref={nameInputRef}
              type="text"
              className="px-3 py-2 text-sm"
              placeholder="Reward name"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <input
              type="number"
              min="1"
              className="px-3 py-2 text-sm"
              value={form.requiredPoints}
              onChange={(e) => setForm((p) => ({ ...p, requiredPoints: e.target.value }))}
            />
          </div>
          <button type="submit" className="btn-accent px-4 py-2 font-meta text-xs uppercase tracking-wider">
            Add reward
          </button>
        </form>
      )}
    </div>
  )
}
