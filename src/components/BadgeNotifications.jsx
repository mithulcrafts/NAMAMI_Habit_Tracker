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
  return <div role="status" aria-live="polite" className="glass fixed bottom-4 right-4 z-50 max-h-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl p-4 shadow-lg sm:max-w-sm">
    {notifications.map(badge => {
      const definition = definitions.find(item => item.id === badge.badgeId)
      const label = badge.frequency === 'weekly' ? definition?.label.replace('day', 'week') : definition?.label
      return <p key={badge.id} className="text-sm text-brand-100">
        {definition?.icon} New badge: {label || badge.badgeId}{badge.habitName ? ` — ${badge.habitName}` : ''}
      </p>
    })}
    <button className="mt-2 rounded-md border px-3 py-1 text-sm" onClick={() => setNotifications([])}>Dismiss badges</button>
  </div>
}
