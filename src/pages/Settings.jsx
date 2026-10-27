import { useRef, useState } from 'react'
import { isValidScoringPatch } from '../utils/scoringValidation'

export const Settings = ({
  settings,
  onUpdate,
  onAdjustMithura,
  storagePersistence,
  onExportBackup,
  onImportBackup,
}) => {
  const [local, setLocal] = useState(() => ({ ...settings }))

  const handleSave = () => {
    if (!isValidScoringPatch(local)) {
      alert('Please enter bonus amounts of 0 or more.')
      return
    }
    onUpdate(local)
  }

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-bold uppercase tracking-wider text-white">⚙️ SETTINGS</h3>
      <p className="text-xs text-slate-400">Configure global gamification defaults. Per-habit overrides are set on individual habit detail pages.</p>
      
      <div className="grid gap-3 md:grid-cols-2">
        <div className="glass rounded-xl p-4">
          <p className="text-sm font-bold uppercase tracking-wide text-white">GLOBAL BONUSES</p>
          <p className="mt-1 text-xs text-slate-400">These bonuses apply when ALL habits are completed</p>
          
          <label htmlFor="daily-bonus" className="mt-3 block text-sm text-slate-300">DAILY BONUS (ALL HABITS DONE)</label>
          <input
            id="daily-bonus"
            type="number"
            min="0"
            value={local.dailyBonus}
            onChange={(e) => setLocal((p) => ({ ...p, dailyBonus: Number(e.target.value) }))}
            className="mt-1 w-full rounded-md border border-cyan-400/20 bg-slate-900/40 backdrop-blur px-3 py-2 text-sm"
          />
          <p className="mt-1 text-xs text-slate-400">Awarded when you complete all habits in a day</p>

          <div className="mt-4">
            <p className="block text-sm text-slate-300">GLOBAL STREAK BONUSES</p>
            <p className="mt-1 text-xs text-slate-400">Awarded for consecutive days of completing ALL habits</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[3, 7, 30].map((days) => (
                <div key={days}>
                  <label htmlFor={`global-streak-${days}`} className="text-xs text-slate-400">{days}-day</label>
                  <input
                    id={`global-streak-${days}`}
                    type="number"
                    min="0"
                    value={local.globalStreakBonuses?.[days] ?? 0}
                    onChange={(e) =>
                      setLocal((p) => ({
                        ...p,
                        globalStreakBonuses: { ...p.globalStreakBonuses, [days]: Number(e.target.value) },
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-cyan-400/20 bg-slate-900/40 backdrop-blur px-3 py-2 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="glass rounded-xl p-4">
          <p className="text-sm font-bold uppercase tracking-wide text-white">APPEARANCE</p>
          <label htmlFor="theme-select" className="mt-3 block text-sm text-slate-300">THEME</label>
          <select
            id="theme-select"
            value={local.theme ?? 'dark'}
            onChange={(e) => setLocal((p) => ({ ...p, theme: e.target.value }))}
            className="mt-1 w-full rounded-md border border-cyan-400/20 bg-slate-900/40 backdrop-blur px-3 py-2 text-sm"
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </div>

        <div className="glass rounded-xl p-4">
          <p className="text-sm font-bold uppercase tracking-wide text-white">FEATURES</p>
          <div className="mt-3 flex items-center justify-between gap-3">
            <label htmlFor="enable-gamification" className="text-sm text-slate-300">ENABLE GAMIFICATION</label>
            <input
              id="enable-gamification"
              type="checkbox"
              checked={local.gamificationEnabled}
              onChange={(e) => setLocal((p) => ({ ...p, gamificationEnabled: e.target.checked }))}
            />
          </div>
        </div>

        <div className="glass rounded-xl p-4">
          <p className="text-sm font-bold uppercase tracking-wide text-white">QUOTE SETTINGS</p>
          <label htmlFor="quote-category" className="mt-3 block text-sm text-slate-300">PREFERRED QUOTE CATEGORY</label>
          <select
            id="quote-category"
            value={local.quoteCategory ?? 'general'}
            onChange={(e) => setLocal((p) => ({ ...p, quoteCategory: e.target.value }))}
            className="mt-1 w-full rounded-md border border-cyan-400/20 bg-slate-900/40 backdrop-blur px-3 py-2 text-sm"
          >
            <option value="general">General inspirational</option>
            <option value="gita">Bhagavad Gita wisdom</option>
          </select>
        </div>
      </div>

      <MithuraAdjustment onAdjust={onAdjustMithura} />

      <DataBackupSection
        storagePersistence={storagePersistence}
        onExportBackup={onExportBackup}
        onImportBackup={onImportBackup}
      />

      <button
        onClick={handleSave}
        className="rounded-md bg-brand-500 px-4 py-2 text-sm font-bold uppercase tracking-wider text-white hover:bg-brand-400"
      >
        Save settings
      </button>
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
    <div className="mt-4 glass rounded-xl p-4">
      <p className="text-sm font-bold uppercase tracking-wider text-white\">⚖️ MANUAL MITHURA ADJUSTMENT</p>
      <p className="mt-1 text-xs text-slate-400\">
        Adjust MITHURA for external rewards or corrections
      </p>
      <p className="mt-2 text-xs text-slate-400\">
        • Positive number (e.g., 10): Spend MITHURA (adds to used, reduces available)
      </p>
      <p className="text-xs text-slate-400\">
        • Negative number (e.g., -5): Refund MITHURA (removes from used, increases available)
      </p>
      
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="mithura-adjustment" className="sr-only">Manual Mithura adjustment amount</label>
        <input
          id="mithura-adjustment"
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Enter amount (e.g., 10 or -5)"
          className="flex-1 rounded-md border border-cyan-400/20 bg-slate-900/40 backdrop-blur px-3 py-2 text-sm"
        />
        <button
          onClick={handleAdjust}
          className="rounded-md bg-brand-500 px-4 py-2 text-sm font-bold uppercase tracking-wider text-white hover:bg-brand-400 whitespace-nowrap"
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
    <div className="mt-4 glass rounded-xl p-4">
      <p className="text-sm font-bold uppercase tracking-wider text-white">💾 DATA BACKUP & STORAGE</p>
      <p className="mt-1 text-xs text-slate-400">{persistenceSummary(storagePersistence)}</p>
      <p className="mt-1 text-xs text-slate-400">
        Export saves a .json backup (via Share to Drive/Files on mobile or download). Import restores from a saved .json backup.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleExport}
          className="rounded-md bg-brand-500 px-4 py-2 text-sm font-bold uppercase tracking-wider text-white hover:bg-brand-400"
        >
          Export Backup
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="rounded-md border border-cyan-400/30 bg-slate-900/40 px-4 py-2 text-sm font-bold uppercase tracking-wider text-white hover:border-cyan-400/60"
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
          className={`mt-2 text-xs ${feedback.kind === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  )
}
