/**
 * Async JavaScript-Native bridge for NAMAMI (`window.NAMAMI`).
 * Falls back cleanly when running as a standard browser PWA.
 */

const pendingCalls = new Map()
let sequence = 0

if (typeof window !== 'undefined' && !window.__NAMAMI_RESOLVE__) {
  window.__NAMAMI_RESOLVE__ = (callId, rawJson) => {
    const entry = pendingCalls.get(callId)
    if (!entry) return
    pendingCalls.delete(callId)
    try {
      entry.resolve(JSON.parse(rawJson))
    } catch (error) {
      entry.resolve({
        ok: false,
        error: { code: 'PARSE_ERROR', message: error?.message || 'Invalid JSON from native bridge.' },
      })
    }
  }
}

export const isNativeAndroid = () =>
  typeof window !== 'undefined' &&
  Boolean(window.__NAMAMI_NATIVE__ && typeof window.__NAMAMI_NATIVE__.invoke === 'function')

const invokeNative = (method, payload = {}) => {
  if (!isNativeAndroid()) {
    return Promise.resolve({
      ok: false,
      fallback: true,
      data: null,
      error: {
        code: 'UNAVAILABLE_IN_BROWSER',
        message: 'Native Android capabilities require the NAMAMI Android app.',
      },
    })
  }

  return new Promise((resolve) => {
    const callId = `namami-${++sequence}-${Date.now()}`
    const timer = setTimeout(() => {
      if (pendingCalls.has(callId)) {
        pendingCalls.delete(callId)
        resolve({
          ok: false,
          error: { code: 'BRIDGE_TIMEOUT', message: `Native call "${method}" timed out.` },
        })
      }
    }, 15000)

    pendingCalls.set(callId, {
      resolve: (res) => {
        clearTimeout(timer)
        resolve(res)
      },
    })

    try {
      window.__NAMAMI_NATIVE__.invoke(callId, method, JSON.stringify(payload))
    } catch (error) {
      clearTimeout(timer)
      pendingCalls.delete(callId)
      resolve({
        ok: false,
        error: { code: 'INVOKE_FAILED', message: error?.message || 'Failed to invoke native bridge.' },
      })
    }
  })
}

export const namamiBridge = {
  isNative: isNativeAndroid,

  getScreenTime: (date, optionsOrEndDate) => {
    const opts = typeof optionsOrEndDate === 'string'
      ? { endDate: optionsOrEndDate }
      : (optionsOrEndDate || {})
    return invokeNative('getScreenTime', {
      date,
      ...(opts.endDate ? { endDate: opts.endDate } : {}),
      ...(opts.cutoffTime ? { cutoffTime: opts.cutoffTime } : {}),
    })
  },

  getSteps: (date) => invokeNative('getSteps', { date }),

  getSleepData: (date) => invokeNative('getSleepData', { date }),

  scheduleReminder: (config) => invokeNative('scheduleReminder', config),

  requestPermission: (permission) => invokeNative('requestPermission', { permission }),

  syncWidgetSummary: (summary) => invokeNative('syncWidgetSummary', summary),

  saveVerificationRecord: (record) => invokeNative('saveVerificationRecord', record),

  getVerificationRecords: (dateKey) => invokeNative('getVerificationRecords', { dateKey }),

  getDeviceCapabilities: async () => {
    if (!isNativeAndroid()) {
      return {
        ok: true,
        fallback: true,
        data: {
          platform: 'web',
          native: false,
          screenTime: false,
          steps: false,
          sleep: false,
          notifications: typeof window !== 'undefined' && 'Notification' in window,
          widget: false,
        },
      }
    }
    return invokeNative('getDeviceCapabilities', {})
  },
}

export const installGlobalBridge = () => {
  if (typeof window !== 'undefined') {
    window.NAMAMI = namamiBridge
  }
  return namamiBridge
}
