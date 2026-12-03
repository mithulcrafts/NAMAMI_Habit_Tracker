import { todayKey } from './date'
import { namamiBridge } from './nativeBridge'

export const AUTO_RULE_TYPES = {
  screen_time: { label: 'Screen time', unit: 'minutes', defaultOperator: 'less_than' },
  app_limit: { label: 'App usage limit', unit: 'minutes', defaultOperator: 'less_than_or_equal' },
  steps: { label: 'Daily steps', unit: 'steps', defaultOperator: 'greater_than_or_equal' },
  sleep: { label: 'Sleep duration', unit: 'minutes', defaultOperator: 'greater_than_or_equal' },
  avoid_app_after: { label: 'Avoid usage after custom time', unit: 'minutes', defaultOperator: 'less_than_or_equal' },
}

export const compareMetric = (operator, observed, target) => {
  if (!Number.isFinite(observed) || !Number.isFinite(target)) return false
  switch (operator) {
    case 'less_than':
      return observed < target
    case 'less_than_or_equal':
      return observed <= target
    case 'greater_than':
      return observed > target
    case 'greater_than_or_equal':
      return observed >= target
    case 'equal':
      return observed === target
    default:
      return false
  }
}

export const evaluateRule = (rule, observedValue, { dateKey, today = todayKey() } = {}) => {
  if (!rule || !rule.enabled || !Number.isFinite(observedValue)) {
    return { status: 'unavailable', passed: false, observedValue: null }
  }
  const operator = rule.operator || AUTO_RULE_TYPES[rule.type]?.defaultOperator || 'greater_than_or_equal'
  const target = Number(rule.target)
  const matches = compareMetric(operator, observedValue, target)

  // Upper-bound rules (e.g. "screen time < 4h" or "no social media after 10 PM")
  // cannot pass before the day finishes, though they can already fail if exceeded.
  const isUpperBound = operator === 'less_than' || operator === 'less_than_or_equal'
  if (isUpperBound && dateKey === today) {
    return {
      status: matches ? 'pending_end_of_day' : 'verified',
      passed: false,
      observedValue,
    }
  }

  return {
    status: 'verified',
    passed: matches,
    observedValue,
  }
}

const findMatchingApp = (apps, packageOrName) => {
  if (!packageOrName || !Array.isArray(apps)) return null
  const query = String(packageOrName).trim().toLowerCase()
  if (!query) return null
  return (
    apps.find((a) => a.packageName?.toLowerCase() === query) ||
    apps.find((a) => a.appName?.toLowerCase() === query) ||
    apps.find((a) => a.appName?.toLowerCase().includes(query))
  ) || null
}

export const extractObservedMetric = (rule, metricData) => {
  if (!metricData) return { available: false, value: null }

  if (rule.type === 'screen_time' || rule.type === 'app_limit') {
    if (!metricData.permissionGranted) return { available: false, needsPermission: 'usage_stats', value: null }
    const targetApp = rule.packageName?.trim()
    if (targetApp) {
      const app = findMatchingApp(metricData.apps, targetApp)
      return { available: true, value: app ? (app.minutes ?? 0) : 0 }
    }
    return { available: true, value: metricData.totalMinutes ?? 0 }
  }

  if (rule.type === 'avoid_app_after') {
    if (!metricData.permissionGranted) return { available: false, needsPermission: 'usage_stats', value: null }
    const targetApp = rule.packageName?.trim()
    if (targetApp) {
      const app = findMatchingApp(metricData.apps, targetApp)
      return { available: true, value: app ? (app.afterCutoffMinutes ?? app.after22Minutes ?? 0) : 0 }
    }
    return { available: true, value: metricData.afterCutoffMinutes ?? metricData.after22Minutes ?? 0 }
  }

  if (rule.type === 'steps') {
    if (!metricData.available) return { available: false, value: null }
    if (!metricData.permissionGranted) return { available: false, needsPermission: 'health_connect', value: null }
    if (!metricData.hasData) return { available: false, noData: true, value: null }
    return { available: true, value: metricData.steps ?? 0 }
  }

  if (rule.type === 'sleep') {
    if (!metricData.available) return { available: false, value: null }
    if (!metricData.permissionGranted) return { available: false, needsPermission: 'health_connect', value: null }
    if (!metricData.hasData) return { available: false, noData: true, value: null }
    return { available: true, value: metricData.totalMinutes ?? 0 }
  }

  return { available: false, value: null }
}

export const verifyHabitForDate = async (habit, dateKey, bridge = namamiBridge, today = todayKey()) => {
  const rule = habit?.autoVerification
  if (!rule?.enabled) {
    return { ok: false, status: 'disabled' }
  }

  let res
  if (rule.type === 'screen_time' || rule.type === 'app_limit') {
    res = await bridge.getScreenTime(dateKey)
  } else if (rule.type === 'avoid_app_after') {
    res = await bridge.getScreenTime(dateKey, { cutoffTime: rule.cutoffTime || '22:00' })
  } else if (rule.type === 'steps') {
    res = await bridge.getSteps(dateKey)
  } else if (rule.type === 'sleep') {
    res = await bridge.getSleepData(dateKey)
  } else {
    return { ok: false, status: 'unsupported_rule' }
  }

  if (!res?.ok) {
    return { ok: false, status: res?.fallback ? 'browser_fallback' : 'bridge_error', error: res?.error }
  }

  const extracted = extractObservedMetric(rule, res.data)
  if (!extracted.available) {
    return {
      ok: false,
      status: extracted.needsPermission ? 'needs_permission' : extracted.noData ? 'no_data' : 'unavailable',
      needsPermission: extracted.needsPermission,
    }
  }

  const evaluation = evaluateRule(rule, extracted.value, { dateKey, today })
  const verifiedAt = new Date().toISOString()

  return {
    ok: true,
    ...evaluation,
    metricType: rule.type,
    operator: rule.operator,
    target: Number(rule.target),
    unit: rule.unit || AUTO_RULE_TYPES[rule.type]?.unit || 'units',
    verifiedAt,
    evidence: {
      metricType: rule.type,
      observedValue: evaluation.observedValue,
      target: Number(rule.target),
      operator: rule.operator,
      ...(rule.packageName ? { packageName: rule.packageName } : {}),
      ...(rule.type === 'avoid_app_after' ? { cutoffTime: rule.cutoffTime || '22:00' } : {}),
      dateKey,
      verifiedAt,
    },
  }
}
