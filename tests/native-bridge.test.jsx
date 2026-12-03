import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import localforage from 'localforage'
import { AppProvider, useApp } from '../src/context/AppContext'
import { installGlobalBridge, isNativeAndroid, namamiBridge } from '../src/utils/nativeBridge'
import { evaluateRule, verifyHabitForDate } from '../src/utils/autoVerification'
import { makeHabit, makeState, memoryStorage } from './fixtures'

vi.mock('../src/utils/editingSession', () => ({
  openEditingSession: async storage => ({
    save: state => storage.setItem('namami-state-v1', state),
    renew: async () => {},
    release: async () => {},
  }),
}))

const storage = memoryStorage()
vi.mock('localforage', () => ({ default: { config: vi.fn(), getItem: vi.fn(), setItem: vi.fn() } }))

describe('Native Android Bridge & Automatic Verification', () => {
  afterEach(() => {
    delete window.__NAMAMI_NATIVE__
    vi.restoreAllMocks()
  })

  it('provides safe browser-PWA fallbacks when not running in Android WebView', async () => {
    expect(isNativeAndroid()).toBe(false)
    installGlobalBridge()
    expect(window.NAMAMI).toBe(namamiBridge)

    const caps = await window.NAMAMI.getDeviceCapabilities()
    expect(caps.ok).toBe(true)
    expect(caps.data.native).toBe(false)
    expect(caps.data.platform).toBe('web')

    const screenRes = await window.NAMAMI.getScreenTime('2026-12-03')
    expect(screenRes.ok).toBe(false)
    expect(screenRes.fallback).toBe(true)
  })

  it('dispatches async calls through __NAMAMI_NATIVE__ and resolves structured JSON', async () => {
    window.__NAMAMI_NATIVE__ = {
      invoke: vi.fn((callId, method, payloadJson) => {
        const payload = JSON.parse(payloadJson)
        setTimeout(() => {
          window.__NAMAMI_RESOLVE__(callId, JSON.stringify({
            ok: true,
            data: { available: true, permissionGranted: true, hasData: true, date: payload.date, steps: 9200 },
          }))
        }, 0)
      }),
    }

    const res = await namamiBridge.getSteps('2026-12-03')
    expect(res.ok).toBe(true)
    expect(res.data.steps).toBe(9200)
    expect(window.__NAMAMI_NATIVE__.invoke).toHaveBeenCalledTimes(1)
  })

  it('evaluates upper-bound (screen time) and lower-bound (steps/sleep) rules deterministically', async () => {
    const screenRule = { enabled: true, type: 'screen_time', operator: 'less_than', target: 240, unit: 'minutes' }
    expect(evaluateRule(screenRule, 120, { dateKey: '2026-12-03', today: '2026-12-03' })).toEqual({
      status: 'pending_end_of_day',
      passed: false,
      observedValue: 120,
    })
    expect(evaluateRule(screenRule, 260, { dateKey: '2026-12-03', today: '2026-12-03' })).toEqual({
      status: 'verified',
      passed: false,
      observedValue: 260,
    })
    expect(evaluateRule(screenRule, 180, { dateKey: '2026-12-02', today: '2026-12-03' })).toEqual({
      status: 'verified',
      passed: true,
      observedValue: 180,
    })

    const mockBridge = {
      getSteps: vi.fn().mockResolvedValue({
        ok: true,
        data: { available: true, permissionGranted: true, hasData: true, steps: 8500 },
      }),
      getSleepData: vi.fn().mockResolvedValue({
        ok: true,
        data: { available: true, permissionGranted: true, hasData: false, totalMinutes: 0 },
      }),
    }

    const stepHabit = makeHabit({
      autoVerification: { enabled: true, type: 'steps', operator: 'greater_than_or_equal', target: 8000, unit: 'steps' },
    })
    const stepRes = await verifyHabitForDate(stepHabit, '2026-12-03', mockBridge, '2026-12-03')
    expect(stepRes.ok).toBe(true)
    expect(stepRes.passed).toBe(true)
    expect(stepRes.observedValue).toBe(8500)

    const sleepHabit = makeHabit({
      autoVerification: { enabled: true, type: 'sleep', operator: 'greater_than_or_equal', target: 420, unit: 'minutes' },
    })
    const sleepRes = await verifyHabitForDate(sleepHabit, '2026-12-03', mockBridge, '2026-12-03')
    expect(sleepRes.ok).toBe(false)
    expect(sleepRes.status).toBe('no_data')
  })

  it('updates habit completion from verifyHabitNow and respects manual overrides', async () => {
    storage.records.clear()
    storage.records.set('namami-state-v1', makeState({
      habits: [makeHabit({
        id: 'steps-1',
        name: 'Walk 8k',
        goalType: 'count',
        goalTarget: 8000,
        autoVerification: { enabled: true, type: 'steps', operator: 'greater_than_or_equal', target: 8000, unit: 'steps' },
      })],
    }))
    localforage.getItem.mockImplementation(storage.getItem)
    localforage.setItem.mockImplementation(storage.setItem)

    window.__NAMAMI_NATIVE__ = {
      invoke: vi.fn((callId, method) => {
        const data = method === 'getSteps'
          ? { available: true, permissionGranted: true, hasData: true, steps: 9100 }
          : method === 'getDeviceCapabilities'
            ? { platform: 'android', native: true }
            : { synced: true, saved: true }
        setTimeout(() => window.__NAMAMI_RESOLVE__(callId, JSON.stringify({ ok: true, data })), 0)
      }),
    }

    const { result } = renderHook(() => useApp(), {
      wrapper: ({ children }) => <AppProvider>{children}</AppProvider>,
    })
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.verifyHabitNow('steps-1', '2026-12-03')
    })

    expect(result.current.habits[0].history['2026-12-03']).toBe(true)
    expect(result.current.habits[0].dailyValueHistory['2026-12-03']).toBe(9100)
    expect(result.current.habits[0].verificationEvidence['2026-12-03'].manualOverride).toBe(false)

    // User manually overrides completion to false; subsequent verification must respect it.
    act(() => {
      result.current.toggleCompletion('steps-1', '2026-12-03', false, 0)
    })
    expect(result.current.habits[0].history['2026-12-03']).toBe(false)
    expect(result.current.habits[0].verificationEvidence['2026-12-03'].manualOverride).toBe(true)

    await act(async () => {
      await result.current.verifyHabitNow('steps-1', '2026-12-03')
    })
    expect(result.current.habits[0].history['2026-12-03']).toBe(false)
  })

  it('supports app_limit by app name/package and custom cutoffTime for avoid_app_after', async () => {
    const mockBridge = {
      getScreenTime: vi.fn(async (_date, opts) => ({
        ok: true,
        data: {
          permissionGranted: true,
          cutoffTime: opts?.cutoffTime || '22:00',
          totalMinutes: 120,
          afterCutoffMinutes: opts?.cutoffTime === '21:30' ? 15 : 0,
          apps: [
            { packageName: 'com.instagram.android', appName: 'Instagram', minutes: 0, afterCutoffMinutes: 0 },
            { packageName: 'com.google.android.youtube', appName: 'YouTube', minutes: 25, afterCutoffMinutes: 15 },
          ],
        },
      })),
    }

    const stopInsta = await verifyHabitForDate(
      {
        id: 'app-stop',
        autoVerification: {
          enabled: true,
          type: 'app_limit',
          operator: 'less_than_or_equal',
          target: 0,
          unit: 'minutes',
          packageName: 'Instagram',
        },
      },
      '2026-12-03',
      mockBridge,
      '2026-12-04',
    )
    expect(stopInsta.ok).toBe(true)
    expect(stopInsta.passed).toBe(true)
    expect(stopInsta.observedValue).toBe(0)

    const limitYt = await verifyHabitForDate(
      {
        id: 'app-limit',
        autoVerification: {
          enabled: true,
          type: 'app_limit',
          operator: 'less_than_or_equal',
          target: 15,
          unit: 'minutes',
          packageName: 'com.google.android.youtube',
        },
      },
      '2026-12-03',
      mockBridge,
      '2026-12-04',
    )
    expect(limitYt.ok).toBe(true)
    expect(limitYt.passed).toBe(false)
    expect(limitYt.observedValue).toBe(25)

    const customCutoff = await verifyHabitForDate(
      {
        id: 'cutoff-custom',
        autoVerification: {
          enabled: true,
          type: 'avoid_app_after',
          operator: 'less_than_or_equal',
          target: 0,
          unit: 'minutes',
          cutoffTime: '21:30',
        },
      },
      '2026-12-03',
      mockBridge,
      '2026-12-04',
    )
    expect(mockBridge.getScreenTime).toHaveBeenCalledWith('2026-12-03', { cutoffTime: '21:30' })
    expect(customCutoff.ok).toBe(true)
    expect(customCutoff.passed).toBe(false)
    expect(customCutoff.observedValue).toBe(15)
    expect(customCutoff.evidence.cutoffTime).toBe('21:30')
  })
})
