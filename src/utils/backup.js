import { todayKey } from './date'
import { validateStoredState } from './stateStorage'

export const createBackupPayload = (state) => ({
  app: 'namami',
  exportedAt: new Date().toISOString(),
  state,
})

export const parseBackupText = (text, migrate = (saved) => saved) => {
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('The selected file is not valid JSON.')
  }
  const candidate = parsed && typeof parsed === 'object' && parsed.app === 'namami' && parsed.state
    ? parsed.state
    : parsed
  validateStoredState(candidate)
  const migrated = migrate(candidate)
  validateStoredState(migrated)
  return { customQuotes: [], claimedRewards: [], earnedBadges: [], ...migrated }
}

export const exportBackupFile = async (state, env = globalThis) => {
  const filename = `namami-backup-${todayKey()}.json`
  const json = JSON.stringify(createBackupPayload(state), null, 2)
  const nav = env?.navigator

  if (nav && typeof nav.share === 'function' && typeof File === 'function') {
    const file = new File([json], filename, { type: 'application/json' })
    const canShareFiles = typeof nav.canShare !== 'function' || nav.canShare({ files: [file] })
    if (canShareFiles) {
      try {
        await nav.share({ title: 'NAMAMI Habit Backup', files: [file] })
        return { status: 'shared', filename }
      } catch (error) {
        if (error?.name === 'AbortError') return { status: 'cancelled', filename }
      }
    }
  }

  const doc = env?.document
  const urlApi = env?.URL
  if (!doc || !urlApi?.createObjectURL) {
    throw new Error('File download is unavailable in this browser.')
  }
  const blob = new Blob([json], { type: 'application/json' })
  const url = urlApi.createObjectURL(blob)
  const link = doc.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => urlApi.revokeObjectURL(url), 1000)
  return { status: 'downloaded', filename }
}
