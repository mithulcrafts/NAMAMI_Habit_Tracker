import { useRef, useState } from 'react'
import { isValidScoringPatch } from '../utils/scoringValidation'

export const Settings = ({
  settings,
  onUpdate,
  onAdjustMithura,
  storagePersistence,
  nativeCapabilities,
  onRequestNativePermission,
  onExportBackup,
  onImportBackup,
}) => {
  const [draft, setDraft] = useState(null)
  const local = draft ?? settings
  const updateLocal = (updater) => setDraft((prev) => updater(prev ?? settings))

  const handleSave = () => {
    if (!isValidScoringPatch(local)) {
      alert('Please enter bonus amounts of 0 or more.')
      return
    }
    onUpdate(local)
    setDraft(null)
  }

  const handleImport = (text) => {
    const result = onImportBackup(text)
    setDraft(null)
    return result
  }

  const labelClass = 'block font-meta text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]'

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-editorial text-5xl font-extrabold leading-[0.88] tracking-tight sm:text-6xl" style={{ color: 'var(--text-primary)' }}>
          Settings.
        </h2>
        <div className="mt-3 h-1 w-12" style={{ backgroundColor: 'var(--accent)' }} />
        <p className="mt-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Configure global gamification defaults. Per-habit overrides are set on individual habit detail pages.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass space-y-3 p-4">
          <p className={labelClass}>GLOBAL BONUSES</p>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Awarded when all due habits are completed
          </p>

          <div>
            <label htmlFor="daily-bonus" className="block text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              DAILY BONUS (ALL HABITS DONE)
            </label>
            <input
              id="daily-bonus"
              type="number"
              min="0"
              value={local.dailyBonus}
              onChange={(e) => updateLocal((p) => ({ ...p, dailyBonus: Number(e.target.value) }))}
              className="mt-1.5 w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="pt-1">
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>GLOBAL STREAK BONUSES</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[3, 7, 30].map((days) => (
                <div key={days}>
                  <label htmlFor={`global-streak-${days}`} className="font-meta text-[10px] uppercase" style={{ color: 'var(--text-secondary)' }}>
                    {days}-day
                  </label>
                  <input
                    id={`global-streak-${days}`}
                    type="number"
                    min="0"
                    value={local.globalStreakBonuses?.[days] ?? 0}
                    onChange={(e) =>
                      updateLocal((p) => ({
                        ...p,
                        globalStreakBonuses: { ...p.globalStreakBonuses, [days]: Number(e.target.value) },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="glass space-y-2 p-4">
            <p className={labelClass}>APPEARANCE</p>
            <label htmlFor="theme-select" className="block text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              THEME
            </label>
            <select
              id="theme-select"
              value={local.theme ?? 'dark'}
              onChange={(e) => updateLocal((p) => ({ ...p, theme: e.target.value }))}
              className="w-full px-3 py-2 text-sm"
            >
              <option value="dark">Dark (Fieldnotes)</option>
              <option value="light">Light (Fieldnotes)</option>
              <option value="cyber-dark">Cyberpunk Dark (Classic)</option>
              <option value="cyber-light">Cyberpunk Light (Classic)</option>
            </select>
          </div>

          <div className="glass space-y-2 p-4">
            <p className={labelClass}>FEATURES</p>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="enable-gamification" className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                ENABLE GAMIFICATION
              </label>
              <input
                id="enable-gamification"
                type="checkbox"
                checked={local.gamificationEnabled}
                onChange={(e) => updateLocal((p) => ({ ...p, gamificationEnabled: e.target.checked }))}
              />
            </div>
          </div>

          <div className="glass space-y-2 p-4">
            <p className={labelClass}>QUOTE SETTINGS</p>
            <label htmlFor="quote-category" className="block text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              PREFERRED QUOTE CATEGORY
            </label>
            <select
              id="quote-category"
              value={local.quoteCategory ?? 'general'}
              onChange={(e) => updateLocal((p) => ({ ...p, quoteCategory: e.target.value }))}
              className="w-full px-3 py-2 text-sm"
            >
              <option value="general">General inspirational</option>
              <option value="gita">Bhagavad Gita wisdom</option>
            </select>
          </div>
        </div>
      </div>

      <div>
        <button
          type="button"
          onClick={handleSave}
          className="btn-accent px-5 py-2.5 font-meta text-xs uppercase tracking-wider"
        >
          Save settings
        </button>
      </div>

      <MithuraAdjustment onAdjust={onAdjustMithura} />

      <DataBackupSection
        storagePersistence={storagePersistence}
        onExportBackup={onExportBackup}
        onImportBackup={onImportBackup ? handleImport : undefined}
      />

      <NativeAndroidSection
        capabilities={nativeCapabilities}
        onRequestPermission={onRequestNativePermission}
      />
    </div>
  )
}

const MithuraAdjustment = ({ onAdjust }) => {
  const [amount, setAmount] = useState('')

  const handleAdjust = () => {
    const value = parseInt(amount, 10)
    if (isNaN(value) || value === 0) {
      alert('Please enter a valid non-zero number')
      return
    }
    onAdjust(value)
    setAmount('')
  }

  return (
    <div className="glass space-y-2 p-4">
      <p className="font-meta text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
        MANUAL MITHURA ADJUSTMENT
      </p>
      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
        Positive (e.g., 10) spends MITHURA; negative (e.g., -5) refunds MITHURA.
      </p>

      <div className="flex flex-col gap-2 pt-1 sm:flex-row">
        <label htmlFor="mithura-adjustment" className="sr-only">Manual Mithura adjustment amount</label>
        <input
          id="mithura-adjustment"
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Enter amount (e.g., 10 or -5)"
          className="flex-1 px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={handleAdjust}
          className="btn-outline px-4 py-2 font-meta text-xs uppercase tracking-wider whitespace-nowrap"
        >
          Adjust
        </button>
      </div>
    </div>
  )
}

const persistenceSummary = (storagePersistence) => {
  if (storagePersistence?.persisted) {
    return 'Storage protection: Active (persistent storage granted by browser).'
  }
  if (storagePersistence?.supported === false) {
    return 'Storage protection: Unavailable in this browser — export a backup regularly.'
  }
  return 'Storage protection: Not guaranteed by browser — export a backup regularly.'
}

const DataBackupSection = ({ storagePersistence, onExportBackup, onImportBackup }) => {
  const fileInputRef = useRef(null)
  const [feedback, setFeedback] = useState(null)

  const handleExport = async () => {
    if (!onExportBackup) return
    try {
      const result = await onExportBackup()
      if (result?.status === 'cancelled') {
        setFeedback({ kind: 'info', text: 'Backup export cancelled.' })
      } else if (result?.status === 'shared') {
        setFeedback({ kind: 'info', text: 'Backup shared.' })
      } else {
        setFeedback({ kind: 'info', text: 'Backup downloaded.' })
      }
    } catch (error) {
      setFeedback({ kind: 'error', text: error?.message || 'Could not export backup.' })
    }
  }

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !onImportBackup) return
    try {
      const text = await file.text()
      const confirmed = typeof window === 'undefined' || typeof window.confirm !== 'function' ||
        window.confirm('Restore data from this backup? This will replace your current local data.')
      if (!confirmed) {
        setFeedback({ kind: 'info', text: 'Backup restore cancelled.' })
        return
      }
      const { habitsCount } = onImportBackup(text)
      setFeedback({ kind: 'info', text: `Restored ${habitsCount} habit${habitsCount === 1 ? '' : 's'} from backup.` })
    } catch (error) {
      setFeedback({ kind: 'error', text: error?.message || 'Could not restore backup.' })
    }
  }

  return (
    <div className="glass space-y-2.5 p-4">
      <p className="font-meta text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
        DATA BACKUP & STORAGE
      </p>
      <p className="text-xs" style={{ color: 'var(--text-primary)' }}>{persistenceSummary(storagePersistence)}</p>
      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
        Export saves a .json backup (via Share to Drive/Files on mobile or download). Import restores from a saved .json backup.
      </p>

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={handleExport}
          className="btn-accent px-4 py-2 font-meta text-xs uppercase tracking-wider"
        >
          Export Backup
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="btn-outline px-4 py-2 font-meta text-xs uppercase tracking-wider"
        >
          Import Backup
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          aria-label="Import backup file"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {feedback && (
        <p
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className="font-meta text-xs"
          style={{ color: feedback.kind === 'error' ? 'var(--accent)' : 'var(--text-primary)' }}
        >
          {feedback.text}
        </p>
      )}
    </div>
  )
}

const NativeAndroidSection = ({ capabilities, onRequestPermission }) => {
  const isNative = Boolean(capabilities?.native)

  return (
    <div className="glass space-y-2.5 p-4">
      <p className="font-meta text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
        NATIVE ANDROID & PERMISSIONS
      </p>
      {!isNative ? (
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Running in browser PWA mode. Screen-time tracking, Health Connect (steps &amp; sleep), native reminders, and home screen widgets activate automatically in the NAMAMI Android app.
        </p>
      ) : (
        <div className="space-y-2">
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Device data is processed locally on-device and never sent to external servers.
          </p>
          {[
            {
              key: 'usage_stats',
              label: 'Usage Access (Screen Time)',
              granted: Boolean(capabilities.usagePermissionGranted),
              available: true,
            },
            {
              key: 'health_connect',
              label: 'Health Connect (Steps & Sleep)',
              granted: Boolean(capabilities.healthPermissionGranted),
              available: Boolean(capabilities.healthConnectAvailable),
            },
            {
              key: 'notifications',
              label: 'Notifications (Daily Reminders)',
              granted: Boolean(capabilities.notificationPermissionGranted),
              available: true,
            },
          ].map((item) => (
            <div key={item.key} className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
              <div>
                <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{item.label}</p>
                <p className="font-meta text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                  {!item.available ? 'Unavailable on this device' : item.granted ? 'Granted' : 'Not granted'}
                </p>
              </div>
              {item.available && !item.granted && onRequestPermission && (
                <button
                  type="button"
                  onClick={() => onRequestPermission(item.key)}
                  className="btn-outline px-3 py-1 font-meta text-[11px] uppercase tracking-wider"
                >
                  Grant access
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
