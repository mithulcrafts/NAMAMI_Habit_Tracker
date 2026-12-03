import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import localforage from 'localforage'
import { generalQuotes, gitaQuotes } from '../data/quotes'
import {
  todayKey,
} from '../utils/date'

import { ensurePersistentStorage, loadStoredState, STORAGE_KEY } from '../utils/stateStorage'
import { exportBackupFile, parseBackupText } from '../utils/backup'
import { namamiBridge } from '../utils/nativeBridge'
import { verifyHabitForDate } from '../utils/autoVerification'
import { pickHabitConfiguration } from '../utils/habitConfiguration'
import { openEditingSession } from '../utils/editingSession'
import { isValidRewardCost, isValidScoringPatch } from '../utils/scoringValidation'
import { isHabitCompletedOnDate, currentGoal, goalOnDate, preserveGoalChange } from '../utils/habitProgress'
import { useToday } from '../hooks/useToday'
import { currentStreak, getHabitPeriods, getGlobalPeriods, getCompletedGlobalPeriods } from '../utils/schedule'
import { initializeStreakEarnings, reconcileStreakEarnings, earnedStreakPoints, repairOpeningEarnings, removeOrphanedEarnings } from '../utils/streakEarnings'
import { requirementsFor } from '../utils/awardEvidence'
import { initializeMithuraHistory, recordMithuraChanges, habitMithura } from '../utils/mithuraHistory'
import { legacyStats } from '../utils/legacyScoring'
import { getBadgeEvents, getFreshBadgeEvents, initializeBadgeTracking, repairHistoricalBadges, reconcileBadgeCorrections, activeEarnedBadges } from '../utils/streakBadges'
const SCHEMA_VERSION = 6
const STREAK_FREEZE_COST = 60

// Helper to generate deterministic color from habit ID
const getHabitColor = (id) => {
  const colors = ['#38bdf8', '#c084fc', '#34d399', '#fbbf24', '#f87171', '#818cf8', '#ec4899', '#14b8a6']
  const hash = id.charCodeAt(0) + id.charCodeAt(id.length - 1)
  return colors[hash % colors.length]
}

const defaultRewards = [
  { id: 'reward-1', name: 'Coffee treat', requiredPoints: 50, deleted: false },
  { id: 'reward-2', name: 'Movie night', requiredPoints: 120, deleted: false },
]

const calculatePointsSpent = (claimedRewards, rewards) =>
  (claimedRewards || []).reduce((sum, entry) => {
    const reward = (rewards || []).find((r) => r.id === entry.rewardId)
    const cost = entry.cost ?? reward?.requiredPoints ?? 0
    return sum + Math.max(0, cost)
  }, 0)

const defaultSettings = {
  dailyBonus: 20,
  gamificationEnabled: true,
  quoteCategory: 'general',
  theme: 'dark',
  globalStreakBonuses: {
    3: 5,
    7: 10,
    30: 20,
  },
}

// Badge definitions
const BADGE_DEFINITIONS = [
  { id: 'streak-3', label: '3-day Streak', habitSpecific: true, requirement: 3, type: 'streak', icon: '🔥' },
  { id: 'streak-7', label: '7-day Streak', habitSpecific: true, requirement: 7, type: 'streak', icon: '🌟' },
  { id: 'streak-30', label: '30-day Streak', habitSpecific: true, requirement: 30, type: 'streak', icon: '👑' },
  { id: 'points-100', label: '100+ MITHURA', habitSpecific: false, requirement: 100, type: 'points', icon: '💎' },
  { id: 'points-500', label: '500+ MITHURA', habitSpecific: false, requirement: 500, type: 'points', icon: '✨' },
]

const AppContext = createContext()

const deriveStats = (habits, settings, today = todayKey(), journal, suppressedDailyBonuses) => {
  const enriched = habits.map((habit) => {
    const periods = getHabitPeriods(habit, today)
    const streak = currentStreak(periods, today)

    // Count total completions (days where target was met)
    const uniqueDateKeys = new Set([
      ...Object.keys(habit.history || {}),
      ...Object.keys(habit.dailyValueHistory || {}),
    ])
    const totalCompleted = Array.from(uniqueDateKeys).filter((dateKey) => isHabitCompletedOnDate(habit, dateKey)).length

    const recentPeriods = periods.filter(period => period.end < today || period.completed).slice(-30)
    const consistency = recentPeriods.length ? Math.round(100 * recentPeriods.filter(period => period.completed).length / recentPeriods.length) : 0
    const completionRate =
      habit.isDailyHabit ? consistency : Math.min(100, Math.round((totalCompleted / (habit.targetDays || 1)) * 100))

    return { ...habit, streak, totalCompleted, completionRate }
  })

  const globalPeriods = getGlobalPeriods(enriched, today, suppressedDailyBonuses)
  const bonusDays = globalPeriods.filter(period => period.completed).map(period => period.key)

  const basePoints = settings.gamificationEnabled
    ? enriched.reduce((sum, habit) => {
        const pointsPerCompletion = habit.customPoints ?? 10
        return sum + habit.totalCompleted * pointsPerCompletion
      }, 0)
    : 0

  const dailyBonusPoints = settings.gamificationEnabled ? bonusDays.length * settings.dailyBonus : 0

  const perHabitStreakBonus = settings.gamificationEnabled
    ? enriched.reduce((sum, habit) => {
        const bonuses = habit.customStreakBonuses ?? { 3: 2, 7: 5, 30: 10 }
        if (habit.streak >= 30) return sum + (bonuses[30] || 0)
        if (habit.streak >= 7) return sum + (bonuses[7] || 0)
        if (habit.streak >= 3) return sum + (bonuses[3] || 0)
        return sum
      }, 0)
    : 0

  const globalStreak = settings.gamificationEnabled ? currentStreak(globalPeriods, today) : 0

  const globalStreakBonus = settings.gamificationEnabled
    ? (() => {
        const bonuses = settings.globalStreakBonuses ?? { 3: 5, 7: 10, 30: 20 }
        if (globalStreak >= 30) return bonuses[30] || 0
        if (globalStreak >= 7) return bonuses[7] || 0
        if (globalStreak >= 3) return bonuses[3] || 0
        return 0
      })()
    : 0

  const currentBonus = perHabitStreakBonus + globalStreakBonus
  const nonStreakPoints = basePoints + dailyBonusPoints
  const totalPoints = nonStreakPoints + (journal ? earnedStreakPoints(journal) : currentBonus)

  return {
    habits: enriched,
    points: totalPoints,
    currentBonus,
    nonStreakPoints,
    bonusDays,
    globalStreak,
  }
}

// Check which badges should be earned based on current state
const checkBadgesEarned = (habits, points) => {
  const badges = []
  
  habits.forEach(habit => {
    for (const event of getFreshBadgeEvents(habit).fresh) {
      badges.push({ id: 'streak-badge:' + event.id, badgeId: 'streak-' + event.threshold,
        habitId: habit.id, habitName: habit.name, earnedAt: event.date,
        milestone: event.milestone, frequency: habit.frequency })
    }
  })

  // Points-based badges (global)
  BADGE_DEFINITIONS.filter(b => b.type === 'points').forEach((badge) => {
    if (points >= badge.requirement) {
      badges.push({
        id: `global-${badge.id}`,
        badgeId: badge.id,
        habitId: null,
        habitName: null,
        earnedAt: todayKey(),
      })
    }
  })

  return badges
}

const pickQuote = (category, customQuotes, daySeed) => {
  const source = category === 'gita' ? gitaQuotes : generalQuotes
  const combined = [...source, ...(customQuotes || [])]
  if (!combined.length) return 'Keep moving forward.'
  const idx = daySeed % combined.length
  return combined[idx]
}

const prepareEarnings = (saved) => {
  let prepared = saved
  if (!prepared.streakEarnings) {
    const current = deriveStats(saved.habits, saved.settings)
    const releasedPoints = legacyStats(saved.habits, saved.settings).points
    // Keep any balance that the released app would display. Historical award
    // amounts were not stored, so do not invent retroactive milestone payments.
    const opening = Math.max(current.currentBonus, releasedPoints - current.nonStreakPoints, 0)
    prepared = initializeStreakEarnings(saved, opening)
  }
  prepared = initializeMithuraHistory(repairOpeningEarnings(repairHistoricalBadges(initializeBadgeTracking(prepared))))
  return recordMithuraChanges(prepared, removeOrphanedEarnings(prepared))
}

const migrateData = (saved) => {
  if (!saved) return null
  const version = saved.schemaVersion || 1
  if (version < SCHEMA_VERSION) {
    const migrated = { ...saved, schemaVersion: SCHEMA_VERSION }
    if (version < 2) {
      migrated.habits = (migrated.habits || []).map((h) => ({
        ...h,
        isDailyHabit: h.targetDays ? false : true,
        habitColor: h.habitColor || getHabitColor(h.id),
        useGlobalGamification: true,
        customPoints: h.customPoints ?? 10,
        customStreakBonuses: h.customStreakBonuses ?? { 3: 2, 7: 5, 30: 10 },
      }))
      migrated.rewards = (migrated.rewards || []).map((r) => ({
        ...r,
        deleted: r.deleted ?? false,
      }))
    }
    if (version < 3) {
      migrated.habits = (migrated.habits || []).map((h) => ({
        ...h,
        goalType: h.goalType || 'binary',
        goalTarget: h.goalTarget || null,
        dailyValueHistory: h.dailyValueHistory || {},
      }))
    }
    if (version < 4) {
      migrated.rewards = (migrated.rewards || []).map((r) => ({
        ...r,
        claimed: false,
      }))
      migrated.claimedRewards = (migrated.claimedRewards || []).map((entry) => {
        const reward = (migrated.rewards || []).find((r) => r.id === entry.rewardId)
        return {
          ...entry,
          cost: entry.cost ?? reward?.requiredPoints ?? 0,
          name: entry.name ?? reward?.name ?? 'Reward',
        }
      })
    }
    if (version < 5) {
      migrated.earnedBadges = migrated.earnedBadges || []
      migrated.manualAdjustment = migrated.manualAdjustment || 0
      migrated.habits = (migrated.habits || []).map((h) => ({
        ...h,
        previousStreak: h.previousStreak ?? 0,
        streakMilestones: h.streakMilestones ?? {},
      }))
    }
    if (version < 6) {
      migrated.streakFreezes = migrated.streakFreezes ?? 0
      migrated.habits = (migrated.habits || []).map((h) => ({
        ...h,
        freezeDates: h.freezeDates ?? {},
      }))
    }
    return prepareEarnings(migrated)
  }
  return prepareEarnings(saved)
}

const availablePoints = state => Math.max(0,
  deriveStats(state.habits, state.settings, todayKey(), state.streakEarnings, state.suppressedDailyBonuses).points -
  calculatePointsSpent(state.claimedRewards, state.rewards) - (state.manualAdjustment || 0))

const createAppActions = ({ setState }) => {
  const addHabit = (data) => {
    if (!isValidScoringPatch(data)) return
    const newHabit = {
      id: crypto.randomUUID(),
      history: {},
      createdAt: todayKey(),
      startDate: data.startDate || todayKey(),
      category: data.category || 'General',
      isDailyHabit: data.isDailyHabit ?? true,
      targetDays: data.isDailyHabit ? null : data.targetDays,
      habitColor: getHabitColor(crypto.randomUUID()),
      customPoints: data.customPoints ?? 10,
      customStreakBonuses: data.customStreakBonuses ?? { 3: 2, 7: 5, 30: 10 },
      goalType: data.goalType || 'binary',
      goalTarget: data.goalTarget || null,
      dailyValueHistory: {},
      previousStreak: 0,
      streakMilestones: {},
      ...data,
    }
    setState((prev) => ({ ...prev, habits: [...prev.habits, newHabit] }))
  }

  const updateHabit = (id, data) => {
    const configuration = pickHabitConfiguration(data)
    if (!isValidScoringPatch(configuration)) return
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? preserveGoalChange(h, configuration, todayKey()) : h)),
    }))
  }

  const deleteHabit = (id) => {
    setState(prev => {
      if (!prev.habits.some(habit => habit.id === id)) return prev
      const habits = prev.habits.filter(habit => habit.id !== id)
      const today = todayKey()
      const before = new Set(getCompletedGlobalPeriods(prev.habits, today, prev.suppressedDailyBonuses).map(period => period.key))
      const after = getCompletedGlobalPeriods(habits, today, prev.suppressedDailyBonuses)
      const suppressedDailyBonuses = { ...prev.suppressedDailyBonuses }
      // Removing an unfinished task must not manufacture historical all-tasks
      // bonuses. Bind exclusions to the remaining habits, so a fresh set of
      // habits can still earn normally after the old set has been deleted.
      for (const period of after) {
        if (!before.has(period.key)) suppressedDailyBonuses[period.key] =
          [...new Set([...(suppressedDailyBonuses[period.key] || []), ...period.habitIds])]
      }
      return { ...prev, habits, suppressedDailyBonuses }
    })
  }

  const toggleCompletion = (id, dateKey = todayKey(), completed = true, value = null) => {
    setState((prev) => {
      let refund = 0
      const habits = prev.habits.map((habit) => {
        if (habit.id !== id) return habit
        const goal = dateKey === todayKey() ? currentGoal(habit) : goalOnDate(habit, dateKey)
        const goalHistory = { ...habit.goalHistory, [dateKey]: goal }
        // Validate before changing either progress or freeze inventory.
        if (goal.goalType !== 'binary' && (!Number.isFinite(value) || value < 0)) return habit

        const freezeDates = { ...(habit.freezeDates || {}) }
        const hadFreeze = freezeDates[dateKey] === true
        if (hadFreeze && completed === true) {
          delete freezeDates[dateKey]
          refund = 1
        }

        const verificationEvidence = habit.autoVerification?.enabled
          ? {
              ...(habit.verificationEvidence || {}),
              [dateKey]: {
                ...(habit.verificationEvidence?.[dateKey] || {}),
                manualOverride: true,
                overriddenAt: new Date().toISOString(),
              },
            }
          : habit.verificationEvidence

        if (goal.goalType === 'binary') {
          const history = { ...(habit.history || {}) }
          history[dateKey] = completed
          return {
            ...habit,
            history,
            freezeDates,
            goalHistory,
            ...(verificationEvidence ? { verificationEvidence } : {}),
          }
        }

        const dailyValueHistory = { ...(habit.dailyValueHistory || {}) }
        if (value !== null) {
          dailyValueHistory[dateKey] = value
          const history = { ...(habit.history || {}) }
          history[dateKey] = value >= (goal.goalTarget || 1)
          return {
            ...habit,
            dailyValueHistory,
            history,
            freezeDates,
            goalHistory,
            ...(verificationEvidence ? { verificationEvidence } : {}),
          }
        }

        return { ...habit, freezeDates }
      })

      if (!refund) {
        return { ...prev, habits }
      }

      return {
        ...prev,
        habits,
        streakFreezes: (prev.streakFreezes || 0) + refund,
      }
    })
  }

  const addReward = (reward) => {
    if (!isValidRewardCost(reward.requiredPoints)) return
    setState((prev) => ({
      ...prev,
      rewards: [...prev.rewards, { id: crypto.randomUUID(), ...reward }],
    }))
  }

  const claimReward = (rewardId) => {
    setState(prev => {
      const reward = prev.rewards.find(r => r.id === rewardId && !r.deleted)
      if (!reward || !isValidRewardCost(reward.requiredPoints) || availablePoints(prev) < reward.requiredPoints) return prev
      return { ...prev, claimedRewards: [...prev.claimedRewards,
        { rewardId, claimedAt: todayKey(), cost: reward.requiredPoints, name: reward.name }] }
    })
  }

  const buyStreakFreeze = () => {
    setState(prev => {
      if (availablePoints(prev) < STREAK_FREEZE_COST) return prev
      return { ...prev, streakFreezes: (prev.streakFreezes || 0) + 1,
        claimedRewards: [...prev.claimedRewards, { rewardId: 'streak-freeze',
          claimedAt: todayKey(), cost: STREAK_FREEZE_COST, name: 'Streak Freeze' }] }
    })
  }

  const useStreakFreeze = (habitId, dateKey = todayKey()) => {
    const today = todayKey()
    if (dateKey > today) return

    setState((prev) => {
      if ((prev.streakFreezes || 0) <= 0) return prev

      let used = false
      const habits = prev.habits.map((habit) => {
        if (habit.id !== habitId) return habit

        const freezeDates = { ...(habit.freezeDates || {}) }
        if (freezeDates[dateKey]) return habit

        const isCompleted = isHabitCompletedOnDate(habit, dateKey)

        if (isCompleted) return habit

        freezeDates[dateKey] = true
        used = true
        return { ...habit, freezeDates }
      })

      if (!used) return prev

      return {
        ...prev,
        habits,
        streakFreezes: (prev.streakFreezes || 0) - 1,
      }
    })
  }

  const removeStreakFreeze = (habitId, dateKey = todayKey()) => {
    setState((prev) => {
      let removed = false
      const habits = prev.habits.map((habit) => {
        if (habit.id !== habitId) return habit

        const freezeDates = { ...(habit.freezeDates || {}) }
        if (!freezeDates[dateKey]) return habit

        delete freezeDates[dateKey]
        removed = true
        return { ...habit, freezeDates }
      })

      if (!removed) return prev

      return {
        ...prev,
        habits,
        streakFreezes: (prev.streakFreezes || 0) + 1,
      }
    })
  }

  const updateReward = (rewardId, data) => {
    if (Object.hasOwn(data, 'requiredPoints') && !isValidRewardCost(data.requiredPoints)) return
    setState((prev) => ({
      ...prev,
      rewards: prev.rewards.map((r) => (r.id === rewardId ? { ...r, ...data } : r)),
    }))
  }

  const deleteReward = (rewardId) => {
    setState((prev) => ({
      ...prev,
      rewards: prev.rewards.map((r) => (r.id === rewardId ? { ...r, deleted: true } : r)),
    }))
  }

  const addCustomQuote = (quote) => {
    if (!quote?.trim()) return
    setState((prev) => ({ ...prev, customQuotes: [...prev.customQuotes, quote.trim()] }))
  }

  const adjustMithura = (amount) => {
    if (!Number.isFinite(amount)) return
    setState((prev) => ({
      ...prev,
      manualAdjustment: (prev.manualAdjustment || 0) + amount,
    }))
  }

  const updateSettings = (partial) => {
    if (!isValidScoringPatch(partial)) return
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...partial } }))
  }

  const updateHabitGamification = (habitId, useGlobal, customPoints, customStreakBonuses) => {
    if (!useGlobal && !isValidScoringPatch({ customPoints, customStreakBonuses })) return
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === habitId
          ? {
              ...h,
              useGlobalGamification: useGlobal,
              customPoints: useGlobal ? null : customPoints,
              customStreakBonuses: useGlobal ? null : customStreakBonuses,
            }
          : h,
      ),
    }))
  }

  return {
    addHabit,
    updateHabit,
    deleteHabit,
    toggleCompletion,
    addReward,
    claimReward,
    updateReward,
    deleteReward,
    buyStreakFreeze,
    useStreakFreeze,
    removeStreakFreeze,
    addCustomQuote,
    updateSettings,
    updateHabitGamification,
    adjustMithura,
  }
}

export const AppProvider = ({ children }) => {
  const today = useToday()
  localforage.config({ name: 'namami', storeName: 'state' }) // Keep storage location stable across releases

  const [state, setState] = useState(() => ({
    habits: [],
    rewards: defaultRewards,
    settings: defaultSettings,
    customQuotes: [],
    claimedRewards: [],
    earnedBadges: [], // Track earned badges with habit and timestamp
    manualAdjustment: 0, // Track manual MITHURA adjustments
    streakFreezes: 0,
    schemaVersion: SCHEMA_VERSION,
  }))
  const [loading, setLoading] = useState(true)
  const [storageError, setStorageError] = useState(null)
  const [storagePersistence, setStoragePersistence] = useState({ supported: false, persisted: null })
  const [nativeCapabilities, setNativeCapabilities] = useState(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [saveAttempt, setSaveAttempt] = useState(0)
  const saveQueue = useRef(Promise.resolve())
  const loadQueue = useRef(Promise.resolve())
  const editingSession = useRef(null)
  const lastSaved = useRef(null)
  const retryStorage = async () => {
    if (loading) {
      setStorageError(null)
      setLoadAttempt(attempt => attempt + 1)
    } else {
      // Reopen failed connections, but never replace a newer saved version
      // with this tab's unsaved snapshot when retrying a failed write.
      let replacement
      try {
        await saveQueue.current
        await editingSession.current?.release().catch(() => {})
        editingSession.current = null
        replacement = await openEditingSession(localforage)
        const current = replacement.snapshot
          ? replacement.snapshot[STORAGE_KEY] : await localforage.getItem(STORAGE_KEY)
        if (JSON.stringify(current ?? null) !== lastSaved.current && JSON.stringify(current ?? null) !== JSON.stringify(state)) {
          await replacement.release()
          setStorageError({ kind: 'conflict', message: 'Another copy saved different changes. Download this tab’s unsaved changes before reloading; the newer saved data has been left untouched.' })
          return
        }
        editingSession.current = replacement
      } catch (error) {
        await replacement?.release().catch(() => {})
        setStorageError({ kind: 'save', message: error.message })
        return
      }
      // Retry the in-memory changes, never reload over an unsaved check-in.
      setSaveAttempt(attempt => attempt + 1)
    }
  }
  const downloadRecovery = () => {
    const blob = new Blob([JSON.stringify(loading ? storageError?.recovery : state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'namami-unsaved-recovery.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  useEffect(() => {
    let active = true
    ensurePersistentStorage().then((status) => {
      if (active) setStoragePersistence(status)
    })
    namamiBridge.getDeviceCapabilities().then((res) => {
      if (active && res?.ok) setNativeCapabilities(res.data)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        if (!active) return
        const session = await openEditingSession(localforage)
        if (!active) { await session.release(); return }
        editingSession.current = session
        lastSaved.current = JSON.stringify((session.snapshot
          ? session.snapshot[STORAGE_KEY] : await localforage.getItem(STORAGE_KEY)) ?? null)
        const saved = await loadStoredState(localforage, migrateData, session.snapshot)
        if (!active) return
        if (saved !== null) setState(saved)
        else setState(previous => prepareEarnings(previous))
        setStorageError(null)
        // Only a successful read may enable saving or show the habit controls.
        setLoading(false)
      } catch (error) {
        await editingSession.current?.release().catch(() => {})
        editingSession.current = null
        if (active) setStorageError({ kind: 'load', message: error.message, recovery: error.recovery })
      }
    }
    // StrictMode can start and cancel a load immediately. Finish cleanup
    // before opening the next storage connection.
    loadQueue.current = loadQueue.current.then(load)
    return () => {
      active = false
      loadQueue.current = loadQueue.current.then(async () => {
        await saveQueue.current
        await editingSession.current?.release().catch(() => {})
        editingSession.current = null
      })
    }
  }, [loadAttempt])

  useEffect(() => {
    if (loading) return
    let active = true
    // Preserve write order even when IndexedDB is slow. Every queued snapshot
    // includes earlier edits; an old save must never finish after a newer save.
    saveQueue.current = saveQueue.current
      .then(() => editingSession.current.save(state))
      .then(() => {
        lastSaved.current = JSON.stringify(state)
        if (active) setStorageError(null)
      })
      .catch((error) => {
        if (active) setStorageError({ kind: error.name === 'StorageConflictError' ? 'conflict' : 'save', message: error.message })
      })
    return () => { active = false }
  }, [state, loading, saveAttempt])

  // Apply theme to document
  useEffect(() => {
    const rawTheme = state.settings?.theme
    const theme = ['dark', 'light', 'cyber-dark', 'cyber-light'].includes(rawTheme) ? rawTheme : 'dark'
    document.documentElement.classList.remove('light', 'dark', 'cyber-dark', 'cyber-light')
    if (theme === 'cyber-dark') document.documentElement.classList.add('dark', 'cyber-dark')
    else if (theme === 'cyber-light') document.documentElement.classList.add('light', 'cyber-light')
    else document.documentElement.classList.add(theme)
  }, [state.settings?.theme])

  const { habits, points: lifetimePoints, bonusDays, globalStreak } = useMemo(
    () => deriveStats(state.habits, state.settings, today, state.streakEarnings, state.suppressedDailyBonuses),
    [state.habits, state.settings, state.streakEarnings, state.suppressedDailyBonuses, today],
  )

  const pointsSpent = useMemo(
    () => calculatePointsSpent(state.claimedRewards, state.rewards) + (state.manualAdjustment || 0),
    [state.claimedRewards, state.rewards, state.manualAdjustment],
  )

  const points = Math.max(0, lifetimePoints - pointsSpent)

  // Check for newly earned badges and update streak tracking
  useEffect(() => {
    if (loading || !habits.length) return

    // Keep existing badge/streak persistence; the updater returns prev when nothing changed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((prev) => {
      const newBadges = checkBadgesEarned(habits, lifetimePoints)
      const existingBadgeIds = new Set((prev.earnedBadges || []).map((b) => b.id))
      const badgesToAdd = newBadges.filter((b) => !existingBadgeIds.has(b.id))
      const badgeEvidence = { ...prev.badgeEvidence }
      for (const habit of prev.habits) {
        for (const event of getBadgeEvents(habit, today)) {
          const id = 'streak-badge:' + event.id
          if (badgesToAdd.some(b => b.id === id)) badgeEvidence[id] = requirementsFor(event, prev)
        }
      }

      const updatedHabits = prev.habits.map((habit) => {
        const updated = habits.find((h) => h.id === habit.id)
        const seen = new Set(habit.streakMilestones?.badgePeriods || [])
        const additions = getBadgeEvents(habit, today).map(event => event.id).filter(id => !seen.has(id))
        if (updated && (updated.streak !== habit.previousStreak || additions.length || !habit.streakMilestones?.badgePeriods)) {
          return { ...habit, previousStreak: updated.streak,
            streakMilestones: { ...habit.streakMilestones, badgePeriods: [...seen, ...additions], badgeCoverage: getFreshBadgeEvents(habit, today).covered } }
        }
        return habit
      })

      const hasStreakUpdates = updatedHabits.some((habit, idx) => habit !== prev.habits[idx])

      if (!badgesToAdd.length && !hasStreakUpdates) {
        return recordMithuraChanges(prev, reconcileStreakEarnings(prev, prev, today), today)
      }

      return {
        ...recordMithuraChanges(prev, reconcileStreakEarnings(prev, prev, today), today),
        badgeEvidence,
        earnedBadges: badgesToAdd.length > 0 ? [...(prev.earnedBadges || []), ...badgesToAdd] : prev.earnedBadges,
        habits: hasStreakUpdates ? updatedHabits : prev.habits,
      }
    })
  }, [habits, lifetimePoints, loading, today])

  const quoteOfDay = useMemo(() => {
    const seed = Number(today.replaceAll('-', ''))
    return pickQuote(state.settings.quoteCategory, state.customQuotes, seed)
  }, [state.settings.quoteCategory, state.customQuotes, today])

  const {
    addHabit,
    updateHabit,
    deleteHabit,
    toggleCompletion,
    addReward,
    claimReward,
    updateReward,
    deleteReward,
    buyStreakFreeze,
    useStreakFreeze,
    removeStreakFreeze,
    addCustomQuote,
    updateSettings,
    updateHabitGamification,
    adjustMithura,
  } = createAppActions({ setState: updater => setState(previous => {
    const next = typeof updater === 'function' ? updater(previous) : updater
    return recordMithuraChanges(previous, reconcileBadgeCorrections(previous, reconcileStreakEarnings(previous, next)))
  }) })

  const habitEarnings = useMemo(() => new Map(state.habits.map(habit => [habit.id,
    habitMithura({ habits: state.habits, settings: state.settings, streakEarnings: state.streakEarnings }, habit.id),
  ])), [state.habits, state.settings, state.streakEarnings])

  const exportBackup = () => exportBackupFile(state)

  const importBackup = (text) => {
    const restored = prepareEarnings(parseBackupText(text, migrateData))
    setState(restored)
    return { habitsCount: restored.habits.length }
  }

  const applyVerificationResult = (habitId, dateKey, result) => {
    if (!result?.ok) return
    setState((previous) => {
      let changed = false
      const nextHabits = previous.habits.map((habit) => {
        if (habit.id !== habitId) return habit
        const existingEvidence = habit.verificationEvidence?.[dateKey]
        const hasManualHistoryEntry = habit.history?.[dateKey] !== undefined && !existingEvidence
        if (existingEvidence?.manualOverride || hasManualHistoryEntry) return habit
        changed = true
        const verificationEvidence = {
          ...(habit.verificationEvidence || {}),
          [dateKey]: { ...result.evidence, status: result.status, passed: result.passed, manualOverride: false },
        }
        if (result.status !== 'verified') {
          return { ...habit, verificationEvidence }
        }
        const goal = dateKey === todayKey() ? currentGoal(habit) : goalOnDate(habit, dateKey)
        const goalHistory = { ...habit.goalHistory, [dateKey]: goal }
        const history = { ...(habit.history || {}), [dateKey]: Boolean(result.passed) }
        const dailyValueHistory = Number.isFinite(result.observedValue)
          ? { ...(habit.dailyValueHistory || {}), [dateKey]: result.observedValue }
          : habit.dailyValueHistory
        return { ...habit, history, dailyValueHistory, goalHistory, verificationEvidence }
      })
      if (!changed) return previous
      const next = { ...previous, habits: nextHabits }
      return recordMithuraChanges(previous, reconcileBadgeCorrections(previous, reconcileStreakEarnings(previous, next)))
    })

    if (namamiBridge.isNative()) {
      namamiBridge.saveVerificationRecord({
        habitId,
        dateKey,
        metricType: result.metricType,
        operator: result.operator,
        targetValue: result.target,
        observedValue: result.observedValue ?? 0,
        passed: Boolean(result.passed),
        evidence: result.evidence,
      })
    }
  }

  const verifyHabitNow = async (habitId, dateKey = todayKey()) => {
    const habit = state.habits.find((h) => h.id === habitId)
    if (!habit) return { ok: false, status: 'not_found' }
    const result = await verifyHabitForDate(habit, dateKey, namamiBridge, today)
    if (result.ok) {
      applyVerificationResult(habitId, dateKey, result)
    }
    return result
  }

  const requestNativePermission = async (permission) => {
    const res = await namamiBridge.requestPermission(permission)
    const caps = await namamiBridge.getDeviceCapabilities()
    if (caps?.ok) setNativeCapabilities(caps.data)
    return res
  }

  const scheduleHabitReminder = async (habitId, reminderConfig) => {
    const habit = state.habits.find((h) => h.id === habitId)
    if (!habit) return { ok: false }
    updateHabit(habitId, { reminder: reminderConfig })
    return namamiBridge.scheduleReminder({
      habitId,
      habitName: habit.name,
      ...reminderConfig,
    })
  }

  useEffect(() => {
    if (loading || !namamiBridge.isNative()) return
    const completedCount = habits.filter((h) => isHabitCompletedOnDate(h, today)).length
    namamiBridge.syncWidgetSummary({
      dateKey: today,
      completedCount,
      totalCount: habits.length,
      globalStreak,
      mithuraPoints: points,
    })
  }, [habits, loading, today, globalStreak, points])

  const value = {
    loading,
    storageError,
    storagePersistence,
    nativeCapabilities,
    retryStorage,
    downloadRecovery,
    exportBackup,
    importBackup,
    verifyHabitNow,
    requestNativePermission,
    scheduleHabitReminder,
    habits: habits.map(h => ({ ...h, mithuraEarned: habitEarnings.get(h.id) || 0 })),
    mithuraHistory: state.mithuraHistory?.entries || [],
    points,
    lifetimePoints,
    pointsSpent,
    bonusDays,
    globalStreak,
    rewards: state.rewards.filter((r) => !r.deleted),
    settings: state.settings,
    customQuotes: state.customQuotes,
    quoteOfDay,
    claimedRewards: state.claimedRewards,
    earnedBadges: activeEarnedBadges(state, lifetimePoints),
    badgeDefinitions: BADGE_DEFINITIONS,
    streakFreezes: state.streakFreezes || 0,
    streakFreezeCost: STREAK_FREEZE_COST,
    addHabit,
    updateHabit,
    deleteHabit,
    toggleCompletion,
    addReward,
    claimReward,
    updateReward,
    deleteReward,
    buyStreakFreeze,
    useStreakFreeze,
    removeStreakFreeze,
    addCustomQuote,
    updateSettings,
    updateHabitGamification,
    adjustMithura,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useApp = () => useContext(AppContext)
