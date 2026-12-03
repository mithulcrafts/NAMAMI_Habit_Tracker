import './App.css'
import { BadgeNotifications } from './components/BadgeNotifications'
import { useEffect, useReducer, useRef } from 'react'
import { AppProvider, useApp } from './context/AppContext'
import { Home } from './pages/Home'
import { RewardsPage } from './pages/RewardsPage'
import { Settings } from './pages/Settings'

const initialShellState = {
  currentPage: 'home',
  hydrated: false,
  installAvailable: false,
  installing: false,
}

const shellReducer = (state, action) => {
  switch (action.type) {
    case 'setPage':
      return { ...state, currentPage: action.payload }
    case 'setHydrated':
      return { ...state, hydrated: true }
    case 'setInstallAvailable':
      return { ...state, installAvailable: action.payload }
    case 'setInstalling':
      return { ...state, installing: action.payload }
    default:
      return state
  }
}

const GridNMark = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
    {[
      [0, 0], [0, 4], [0, 8], [0, 12], [0, 16],
      [4, 4], [8, 8], [12, 12],
      [16, 0], [16, 4], [16, 8], [16, 12], [16, 16],
    ].map(([x, y]) => (
      <rect key={`${x}-${y}`} x={x} y={y} width="3" height="3" fill="currentColor" />
    ))}
  </svg>
)

const Shell = () => {
  const {
    loading,
    storageError,
    retryStorage,
    downloadRecovery,
    storagePersistence,
    nativeCapabilities,
    exportBackup,
    importBackup,
    verifyHabitNow,
    requestNativePermission,
    scheduleHabitReminder,
    habits,
    points,
    lifetimePoints,
    pointsSpent,
    mithuraHistory,
    bonusDays,
    globalStreak,
    rewards,
    claimedRewards,
    earnedBadges,
    badgeDefinitions,
    quoteOfDay,
    settings,
    streakFreezes,
    streakFreezeCost,
    addHabit,
    toggleCompletion,
    updateHabit,
    deleteHabit,
    addReward,
    claimReward,
    updateReward,
    deleteReward,
    buyStreakFreeze,
    useStreakFreeze,
    removeStreakFreeze,
    updateSettings,
    addCustomQuote,
    updateHabitGamification,
    adjustMithura,
  } = useApp()

  const [shellState, dispatch] = useReducer(shellReducer, initialShellState)
  const { currentPage, hydrated, installAvailable, installing } = shellState

  const shortcutHandled = useRef(false)
  useEffect(() => {
    if (loading || !hydrated || shortcutHandled.current) return
    const mode = new URLSearchParams(window.location.search).get('mode')
    if (mode !== 'add' && mode !== 'checkins') return
    const target = document.getElementById(mode === 'add' ? 'habit-name' : 'checkins')
    if (!target) return
    shortcutHandled.current = true
    target.scrollIntoView?.({ block: 'center' })
    if (mode === 'add') target.focus()
  }, [loading, hydrated])

  useEffect(() => {
    if ((!loading || storageError) && !hydrated) {
      dispatch({ type: 'setHydrated' })
      window._NAMAMI_HYDRATED?.()
    }
  }, [loading, storageError, hydrated])

  useEffect(() => {
    const onReady = () => dispatch({ type: 'setInstallAvailable', payload: true })
    const onInstalled = () => dispatch({ type: 'setInstallAvailable', payload: false })

    window.addEventListener('installPromptReady', onReady)
    window.addEventListener('appinstalled', onInstalled)

    if (window.__NAMAMI_INSTALL_READY) {
      dispatch({ type: 'setInstallAvailable', payload: true })
    }

    return () => {
      window.removeEventListener('installPromptReady', onReady)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const handleInstall = async () => {
    if (!installAvailable || typeof window.triggerInstall !== 'function') return
    dispatch({ type: 'setInstalling', payload: true })
    try {
      await window.triggerInstall()
    } finally {
      dispatch({ type: 'setInstallAvailable', payload: Boolean(window.__NAMAMI_INSTALL_READY) })
      dispatch({ type: 'setInstalling', payload: false })
    }
  }

  const jumpToAddHabit = () => {
    if (currentPage !== 'home') {
      dispatch({ type: 'setPage', payload: 'home' })
      setTimeout(() => {
        const el = document.getElementById('habit-name')
        el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
        el?.focus()
      }, 60)
      return
    }
    const el = document.getElementById('habit-name')
    el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
    el?.focus()
  }

  if (storageError?.kind === 'load') {
    return (
      <div className="min-h-screen p-6" style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
        <div role="alert" className="mx-auto max-w-xl space-y-3 border border-[var(--border-color)] p-5 rounded-[6px]">
          <h1 className="font-editorial text-3xl font-extrabold">Your habits could not be loaded</h1>
          <p className="text-sm text-[var(--text-secondary)]">Saving is paused to protect your existing data. Do not clear the app&apos;s site data.</p>
          <p className="font-meta text-xs text-[var(--accent)]">{storageError.message}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" className="btn-accent px-4 py-2 text-xs uppercase tracking-wider" onClick={retryStorage}>Retry</button>
            {(!loading || storageError.recovery) && (
              <button type="button" className="btn-outline px-4 py-2 text-xs uppercase tracking-wider" onClick={downloadRecovery}>
                {loading ? 'Download recovery copies' : "Download this tab's changes"}
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (!hydrated || loading) {
    return null
  }

  const pageContent =
    currentPage === 'home' ? (
      <Home
        habits={habits}
        points={points}
        lifetimePoints={lifetimePoints}
        pointsSpent={pointsSpent}
        bonusDays={bonusDays}
        mithuraHistory={mithuraHistory}
        globalStreak={globalStreak}
        earnedBadges={earnedBadges}
        quoteOfDay={quoteOfDay}
        category={settings.quoteCategory}
        onCategoryChange={(category) => updateSettings({ quoteCategory: category })}
        onAddCustomQuote={addCustomQuote}
        onAddHabit={addHabit}
        onToggle={toggleCompletion}
        onEditHabit={updateHabit}
        onDeleteHabit={deleteHabit}
        onUpdateHabitGamification={updateHabitGamification}
        streakFreezes={streakFreezes}
        onUseStreakFreeze={useStreakFreeze}
        onRemoveStreakFreeze={removeStreakFreeze}
        onVerifyHabit={verifyHabitNow}
        onScheduleReminder={scheduleHabitReminder}
      />
    ) : currentPage === 'rewards' ? (
      <RewardsPage
        rewards={rewards}
        claimedRewards={claimedRewards}
        points={points}
        lifetimePoints={lifetimePoints}
        pointsSpent={pointsSpent}
        earnedBadges={earnedBadges}
        badgeDefinitions={badgeDefinitions}
        habits={habits}
        streakFreezes={streakFreezes}
        streakFreezeCost={streakFreezeCost}
        onBuyStreakFreeze={buyStreakFreeze}
        onAddReward={addReward}
        onClaimReward={claimReward}
        onUpdateReward={updateReward}
        onDeleteReward={deleteReward}
      />
    ) : currentPage === 'settings' ? (
      <Settings
        settings={settings}
        onUpdate={updateSettings}
        onAdjustMithura={adjustMithura}
        storagePersistence={storagePersistence}
        nativeCapabilities={nativeCapabilities}
        onRequestNativePermission={requestNativePermission}
        onExportBackup={exportBackup}
        onImportBackup={importBackup}
      />
    ) : null

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
      <div className="mx-auto flex max-w-4xl flex-col gap-5 px-4 pb-24 pt-5 sm:pb-10">
        {/* Top Wordmark Bar */}
        <header className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
          <div className="flex items-center gap-2.5">
            <GridNMark />
            <span className="font-editorial text-2xl font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              NAMAMI
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {installAvailable && (
              <button
                type="button"
                onClick={handleInstall}
                disabled={installing}
                className="btn-outline px-2.5 py-1.5 font-meta text-[11px] uppercase tracking-wider disabled:opacity-60"
              >
                {installing ? 'Installing...' : 'Install'}
              </button>
            )}
            <button
              type="button"
              onClick={jumpToAddHabit}
              aria-label="Jump to add habit"
              title="Add habit"
              className="btn-outline flex h-8 w-8 items-center justify-center font-meta text-base leading-none"
            >
              +
            </button>
          </div>
        </header>

        {['save', 'conflict'].includes(storageError?.kind) && (
          <div role="alert" className="surface-raised p-4">
            <p className="text-sm font-semibold">Your latest changes could not be saved. Keep this app open and retry.</p>
            <p className="mt-1 font-meta text-xs text-[var(--accent)]">{storageError.message}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn-accent px-3 py-1.5 text-xs uppercase tracking-wider" onClick={retryStorage}>Retry</button>
              {storageError.kind === 'conflict' && (
                <button type="button" className="btn-outline px-3 py-1.5 text-xs uppercase tracking-wider" onClick={downloadRecovery}>
                  Download this tab&apos;s changes
                </button>
              )}
            </div>
          </div>
        )}

        <BadgeNotifications badges={earnedBadges} definitions={badgeDefinitions} />

        {/* Page Content */}
        <main>{pageContent}</main>

        {/* Minimal Editorial Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)] pt-3 font-meta text-[11px]" style={{ color: 'var(--text-secondary)' }}>
          <span>NAMAMI · Offline-first habit tracker</span>
          <a
            href="https://github.com/mithulcrafts/NAMAMI_Habit_Tracker"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="NAMAMI GitHub repository"
            className="inline-flex items-center gap-1.5 transition-colors hover:underline"
            style={{ color: 'var(--text-primary)' }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
            </svg>
            <span>GitHub</span>
          </a>
        </footer>

        {/* Minimal Editorial Bottom / Inline Navigation */}
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border-color)] bg-[var(--bg-primary)] sm:static sm:mt-4 sm:border-t sm:border-[var(--border-color)]"
        >
          <div className="mx-auto flex max-w-4xl items-center justify-around px-4 py-2.5 sm:justify-start sm:gap-8 sm:px-0">
            {[
              { id: 'home', label: 'Home' },
              { id: 'rewards', label: 'Rewards' },
              { id: 'settings', label: 'Settings' },
            ].map((item) => {
              const active = currentPage === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => dispatch({ type: 'setPage', payload: item.id })}
                  className="relative py-1.5 font-meta text-xs font-semibold uppercase tracking-[0.14em] transition-colors"
                  style={{ color: active ? 'var(--text-primary)' : 'var(--text-secondary)' }}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-[2px]"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  )}
                </button>
              )
            })}
          </div>
        </nav>
      </div>
    </div>
  )
}

const App = () => (
  <AppProvider>
    <Shell />
  </AppProvider>
)

export default App
