import { useEffect, useRef, useState } from 'react'

export const BadgeNotifications = ({ badges, definitions }) => {
  const seen = useRef(null)
  const [notifications, setNotifications] = useState([])
  useEffect(() => {
    const current = new Set(badges.map(badge => badge.id))
    const fresh = seen.current ? badges.filter(badge => !seen.current.has(badge.id)) : []
    seen.current = current
    // Loading old badges is silent. Only a newly earned badge creates a notice.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNotifications(previous => {
      const retained = previous.filter(badge => current.has(badge.id))
      return fresh.length || retained.length !== previous.length ? [...retained, ...fresh] : previous
    })
  }, [badges])
  if (!notifications.length) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className="surface-raised fixed bottom-16 right-4 z-50 max-h-64 max-w-[calc(100vw-2rem)] overflow-y-auto p-4 sm:bottom-6 sm:max-w-sm"
      style={{ borderColor: 'var(--accent)' }}
    >
      <p className="font-meta text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
        Milestone unlocked
      </p>
      <div className="mt-1.5 space-y-1">
        {notifications.map(badge => {
          const definition = definitions.find(item => item.id === badge.badgeId)
          const label = badge.frequency === 'weekly' ? definition?.label.replace('day', 'week') : definition?.label
          return (
            <p key={badge.id} className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              New badge: {label || badge.badgeId}{badge.habitName ? ` — ${badge.habitName}` : ''}
            </p>
          )
        })}
      </div>
      <button
        type="button"
        className="btn-outline mt-3 px-3 py-1 font-meta text-[11px] uppercase tracking-wider"
        onClick={() => setNotifications([])}
      >
        Dismiss badges
      </button>
    </div>
  )
}
