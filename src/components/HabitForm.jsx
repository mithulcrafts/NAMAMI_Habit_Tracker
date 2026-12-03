import { useEffect, useState } from 'react'
import { todayKey } from '../utils/date'
import { pickHabitConfiguration } from '../utils/habitConfiguration'
import { isValidScoringPatch } from '../utils/scoringValidation'
import { AUTO_RULE_TYPES } from '../utils/autoVerification'
import { namamiBridge } from '../utils/nativeBridge'

const defaultData = {
  name: '',
  description: '',
  category: 'General',
  frequency: 'daily',
  customDays: [],
  isDailyHabit: true,
  targetDays: null,
  goalType: 'binary',
  goalTarget: null,
  habitColor: '#F26652',
  customPoints: 10,
  customStreakBonuses: { 3: 2, 7: 5, 30: 10 },
}

const CATEGORIES = [
  'General',
  'Health & Fitness',
  'Learning',
  'Mindfulness',
  'Productivity',
  'Finance',
  'Personal',
]

const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const colorOptions = [
  '#F26652', // Vermilion
  '#EF442F', // Bright Vermilion
  '#F4F0E8', // Warm Ivory
  '#B7B1A8', // Warm Stone
  '#D97706', // Ochre
  '#059669', // Sage
  '#2563EB', // Cobalt
  '#7C3AED', // Plum
]

const getInitialFormData = (initial) => {
  if (!initial) {
    return {
      ...defaultData,
      startDate: todayKey(),
      customDays: [...defaultData.customDays],
      customStreakBonuses: { ...defaultData.customStreakBonuses },
    }
  }

  return {
    ...defaultData,
    ...pickHabitConfiguration(initial),
    startDate: initial.startDate || initial.createdAt || todayKey(),
    customDays: [...(initial.customDays ?? defaultData.customDays)],
    customStreakBonuses: {
      ...defaultData.customStreakBonuses,
      ...(initial.customStreakBonuses ?? {}),
    },
  }
}

export const HabitForm = ({ onSave, onCancel, initial, existingCategories = [] }) => {
  const categoryOptions = Array.from(new Set([...CATEGORIES, ...existingCategories.filter(Boolean)]))
  const [form, setForm] = useState(() => getInitialFormData(initial))
  const [detectedApps, setDetectedApps] = useState([])

  useEffect(() => {
    let active = true
    if (!namamiBridge.isNative()) return undefined
    namamiBridge.getScreenTime(todayKey()).then((res) => {
      if (active && res?.ok && Array.isArray(res.data?.apps)) {
        setDetectedApps(res.data.apps)
      }
    }).catch(() => {})
    return () => {
      active = false
    }
  }, [])
  const [customMode, setCustomMode] = useState(() =>
    Boolean(initial?.category && !categoryOptions.includes(initial.category)),
  )

  const toggleDay = (index) => {
    setForm((prev) => {
      const exists = prev.customDays?.includes(index)
      const nextDays = exists
        ? prev.customDays.filter((d) => d !== index)
        : [...(prev.customDays || []), index]
      return { ...prev, customDays: nextDays }
    })
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!isValidScoringPatch(form)) {
      alert('Please enter valid points and bonus amounts of 0 or more.')
      return
    }

    if (form.goalType !== 'binary' && (!form.goalTarget || form.goalTarget <= 0)) {
      alert('Please enter a valid target value (must be greater than 0)')
      return
    }

    if (!form.isDailyHabit && (!form.targetDays || form.targetDays <= 0)) {
      alert('Please enter valid target days (must be greater than 0)')
      return
    }

    const dataToSave = {
      ...form,
      category: (form.category || '').trim() || 'General',
      startDate: form.startDate || todayKey(),
    }
    if (dataToSave.isDailyHabit) {
      delete dataToSave.targetDays
    }
    onSave(dataToSave)
    if (!initial) {
      setForm(getInitialFormData())
      setCustomMode(false)
    }
  }

  const isFormValid = () => {
    if (!form.name.trim() || !form.startDate || !isValidScoringPatch(form)) return false
    if (form.goalType !== 'binary' && (!form.goalTarget || form.goalTarget <= 0)) return false
    if (!form.isDailyHabit && (!form.targetDays || form.targetDays <= 0)) return false
    return true
  }

  const labelClass = 'block font-meta text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="habit-name" className={labelClass}>HABIT NAME</label>
        <input
          id="habit-name"
          type="text"
          className="mt-1.5 w-full px-3 py-2 text-sm"
          value={form.name}
          onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
          placeholder="e.g. Reading"
          required
        />
      </div>

      <div>
        <label htmlFor="habit-description" className={labelClass}>DESCRIPTION</label>
        <textarea
          id="habit-description"
          className="mt-1.5 w-full px-3 py-2 text-sm"
          value={form.description}
          onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
          placeholder="Optional note or target summary"
          rows={2}
        />
      </div>

      <div>
        <label htmlFor="habit-category" className={labelClass}>CATEGORY</label>
        <select
          id="habit-category"
          className="mt-1.5 w-full px-3 py-2 text-sm"
          value={customMode ? '__custom__' : (form.category || 'General')}
          onChange={(e) => {
            const value = e.target.value
            if (value === '__custom__') {
              setCustomMode(true)
              setForm((p) => ({ ...p, category: categoryOptions.includes(p.category) ? '' : p.category }))
            } else {
              setCustomMode(false)
              setForm((p) => ({ ...p, category: value }))
            }
          }}
        >
          {categoryOptions.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
          <option value="__custom__">+ Custom category...</option>
        </select>
        {customMode && (
          <input
            id="habit-custom-category"
            type="text"
            aria-label="Custom category"
            className="mt-2 w-full px-3 py-2 text-sm"
            placeholder="Enter custom category (e.g. Reading)"
            value={form.category ?? ''}
            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            required
          />
        )}
      </div>

      <div>
        <label htmlFor="habit-start-date" className={labelClass}>START DATE</label>
        <input
          id="habit-start-date"
          type="date"
          className="mt-1.5 w-full px-3 py-2 text-sm"
          value={form.startDate}
          onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
          required
        />
      </div>

      <div>
        <p className={labelClass}>HABIT TYPE</p>
        <div className="mt-2 flex flex-wrap gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm" style={{ color: 'var(--text-primary)' }}>
            <input
              type="radio"
              name="habitType"
              value="daily"
              checked={form.isDailyHabit}
              onChange={() => setForm((p) => ({ ...p, isDailyHabit: true }))}
            />
            <span>Daily habit (no target)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm" style={{ color: 'var(--text-primary)' }}>
            <input
              type="radio"
              name="habitType"
              value="target"
              checked={!form.isDailyHabit}
              onChange={() => setForm((p) => ({ ...p, isDailyHabit: false }))}
            />
            <span>Target-based challenge</span>
          </label>
        </div>
      </div>

      <div>
        <p className={labelClass}>GOAL TYPE</p>
        <div className="mt-2 flex flex-col gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm" style={{ color: 'var(--text-primary)' }}>
            <input
              type="radio"
              name="goalType"
              value="binary"
              checked={form.goalType === 'binary'}
              onChange={() => setForm((p) => ({ ...p, goalType: 'binary', goalTarget: null }))}
            />
            <span>Binary (done / not done)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm" style={{ color: 'var(--text-primary)' }}>
            <input
              type="radio"
              name="goalType"
              value="count"
              checked={form.goalType === 'count'}
              onChange={() => setForm((p) => ({ ...p, goalType: 'count', goalTarget: null }))}
            />
            <span>Count-based (e.g., read 10 pages)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm" style={{ color: 'var(--text-primary)' }}>
            <input
              type="radio"
              name="goalType"
              value="duration"
              checked={form.goalType === 'duration'}
              onChange={() => setForm((p) => ({ ...p, goalType: 'duration', goalTarget: null }))}
            />
            <span>Duration-based (e.g., meditate 20 min)</span>
          </label>
        </div>
      </div>

      {form.goalType !== 'binary' && (
        <div>
          <label htmlFor="goal-target" className={labelClass}>
            {form.goalType === 'count' ? 'TARGET COUNT' : 'TARGET MINUTES'}
          </label>
          <input
            id="goal-target"
            type="text"
            inputMode="numeric"
            className="mt-1.5 w-full px-3 py-2 text-sm"
            placeholder="Enter target value"
            value={form.goalTarget ?? ''}
            onChange={(e) => {
              const val = e.target.value.replace(/[^0-9]/g, '')
              setForm((p) => ({ ...p, goalTarget: val ? Number(val) : null }))
            }}
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="habit-frequency" className={labelClass}>FREQUENCY</label>
          <select
            id="habit-frequency"
            className="mt-1.5 w-full px-3 py-2 text-sm"
            value={form.frequency}
            onChange={(e) => setForm((p) => ({ ...p, frequency: e.target.value }))}
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="custom">Custom days</option>
          </select>
        </div>

        {!form.isDailyHabit && (
          <div>
            <label htmlFor="target-days" className={labelClass}>TARGET DAYS</label>
            <input
              id="target-days"
              type="text"
              inputMode="numeric"
              className="mt-1.5 w-full px-3 py-2 text-sm"
              placeholder="Enter target days"
              value={form.targetDays ?? ''}
              onChange={(e) => {
                const val = e.target.value.replace(/[^0-9]/g, '')
                setForm((p) => ({ ...p, targetDays: val ? Number(val) : null }))
              }}
            />
          </div>
        )}
      </div>

      {form.frequency === 'custom' && (
        <div>
          <p className={labelClass}>SELECT DAYS</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {days.map((label, idx) => {
              const active = form.customDays?.includes(idx)
              return (
                <button
                  type="button"
                  key={label + idx}
                  onClick={() => toggleDay(idx)}
                  className="h-8 w-8 rounded-[4px] border font-meta text-xs font-bold uppercase"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--accent-ink)' : 'var(--text-secondary)',
                  }}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div>
        <p className={labelClass}>ACCENT SWATCH</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {colorOptions.map((color) => {
            const active = form.habitColor === color
            return (
              <button
                key={color}
                type="button"
                onClick={() => setForm((p) => ({ ...p, habitColor: color }))}
                className="h-7 w-7 rounded-[4px] border"
                style={{
                  backgroundColor: color,
                  borderColor: active ? 'var(--text-primary)' : 'var(--border-color)',
                  outline: active ? '2px solid var(--accent)' : 'none',
                  outlineOffset: '2px',
                }}
                title={color}
                aria-label={`Color ${color}`}
              />
            )
          })}
        </div>
      </div>

      <div>
        <label htmlFor="habit-custom-points" className={labelClass}>MITHURA PER COMPLETION</label>
        <input
          id="habit-custom-points"
          type="text"
          inputMode="numeric"
          className="mt-1.5 w-full px-3 py-2 text-sm"
          value={form.customPoints ?? ''}
          onChange={(e) => {
            const val = e.target.value.replace(/[^0-9]/g, '')
            setForm((p) => ({ ...p, customPoints: val ? Number(val) : null }))
          }}
          placeholder="Enter points"
        />
      </div>

      <div>
        <p className={labelClass}>STREAK BONUSES (FOR THIS HABIT)</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {[3, 7, 30].map((daysCount) => (
            <div key={daysCount}>
              <label htmlFor={`habit-streak-bonus-${daysCount}`} className="font-meta text-[10px] uppercase" style={{ color: 'var(--text-secondary)' }}>
                {daysCount}-day
              </label>
              <input
                id={`habit-streak-bonus-${daysCount}`}
                type="number"
                min="0"
                value={form.customStreakBonuses?.[daysCount] ?? 0}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    customStreakBonuses: { ...p.customStreakBonuses, [daysCount]: Number(e.target.value) },
                  }))
                }
                className="mt-1 w-full px-2 py-1.5 text-sm"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2.5">
        <label htmlFor="habit-auto-type" className={labelClass}>AUTOMATIC VERIFICATION (ANDROID)</label>
        <select
          id="habit-auto-type"
          className="w-full px-3 py-2 text-sm"
          value={form.autoVerification?.enabled ? form.autoVerification.type : 'manual'}
          onChange={(e) => {
            const type = e.target.value
            if (type === 'manual') {
              setForm((p) => ({ ...p, autoVerification: { enabled: false } }))
            } else {
              const meta = AUTO_RULE_TYPES[type]
              setForm((p) => ({
                ...p,
                autoVerification: {
                  enabled: true,
                  type,
                  operator: meta.defaultOperator,
                  target: type === 'steps' ? 8000 : type === 'sleep' ? 420 : type === 'screen_time' ? 240 : 0,
                  unit: meta.unit,
                  ...(type === 'avoid_app_after' ? { cutoffTime: p.autoVerification?.cutoffTime || '22:00' } : {}),
                  ...(p.autoVerification?.packageName ? { packageName: p.autoVerification.packageName } : {}),
                },
              }))
            }
          }}
        >
          <option value="manual">Manual check-in (default)</option>
          <option value="screen_time">Screen time (minutes)</option>
          <option value="app_limit">Limit / stop specific app usage (minutes)</option>
          <option value="steps">Daily steps</option>
          <option value="sleep">Sleep duration (minutes)</option>
          <option value="avoid_app_after">Avoid usage after custom time (minutes)</option>
        </select>

        {form.autoVerification?.enabled && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="habit-auto-operator" className="font-meta text-[10px] uppercase" style={{ color: 'var(--text-secondary)' }}>
                  RULE
                </label>
                <select
                  id="habit-auto-operator"
                  className="mt-1 w-full px-2.5 py-1.5 text-xs"
                  value={form.autoVerification.operator}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      autoVerification: { ...p.autoVerification, operator: e.target.value },
                    }))
                  }
                >
                  <option value="less_than">Less than (&lt;)</option>
                  <option value="less_than_or_equal">At most (&le;)</option>
                  <option value="greater_than_or_equal">At least (&ge;)</option>
                  <option value="greater_than">More than (&gt;)</option>
                </select>
              </div>
              <div>
                <label htmlFor="habit-auto-target" className="font-meta text-[10px] uppercase" style={{ color: 'var(--text-secondary)' }}>
                  TARGET ({form.autoVerification.unit}){form.autoVerification.type === 'app_limit' ? ' · 0 = STOP' : ''}
                </label>
                <input
                  id="habit-auto-target"
                  type="number"
                  min="0"
                  className="mt-1 w-full px-2.5 py-1.5 text-xs"
                  value={form.autoVerification.target ?? 0}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      autoVerification: { ...p.autoVerification, target: Number(e.target.value) },
                    }))
                  }
                />
              </div>
            </div>

            {(form.autoVerification.type === 'avoid_app_after' ||
              form.autoVerification.type === 'app_limit' ||
              form.autoVerification.type === 'screen_time') && (
              <div className={form.autoVerification.type === 'avoid_app_after' ? 'grid grid-cols-2 gap-2' : ''}>
                {form.autoVerification.type === 'avoid_app_after' && (
                  <div>
                    <label htmlFor="habit-auto-cutoff" className="font-meta text-[10px] uppercase" style={{ color: 'var(--text-secondary)' }}>
                      CUTOFF TIME
                    </label>
                    <input
                      id="habit-auto-cutoff"
                      type="time"
                      className="mt-1 w-full px-2.5 py-1.5 text-xs"
                      value={form.autoVerification.cutoffTime || '22:00'}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          autoVerification: { ...p.autoVerification, cutoffTime: e.target.value || '22:00' },
                        }))
                      }
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="habit-auto-app" className="font-meta text-[10px] uppercase" style={{ color: 'var(--text-secondary)' }}>
                    {form.autoVerification.type === 'app_limit' ? 'APP NAME OR PACKAGE' : 'APP FILTER (OPTIONAL)'}
                  </label>
                  <input
                    id="habit-auto-app"
                    type="text"
                    list="namami-detected-apps"
                    placeholder="e.g. Instagram or com.instagram.android"
                    className="mt-1 w-full px-2.5 py-1.5 text-xs"
                    value={form.autoVerification.packageName || ''}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        autoVerification: { ...p.autoVerification, packageName: e.target.value },
                      }))
                    }
                  />
                  {detectedApps.length > 0 && (
                    <datalist id="namami-detected-apps">
                      {detectedApps.map((app) => (
                        <option key={app.packageName} value={app.packageName}>
                          {app.appName}
                        </option>
                      ))}
                    </datalist>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="btn-outline px-4 py-2 font-meta text-xs uppercase tracking-wider"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={!isFormValid()}
          className="btn-accent px-4 py-2 font-meta text-xs uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-40"
        >
          {initial ? 'Save changes' : 'Add habit'}
        </button>
      </div>
    </form>
  )
}
