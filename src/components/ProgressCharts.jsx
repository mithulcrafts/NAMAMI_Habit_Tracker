import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { getMonthBuckets, getWeekBuckets } from '../utils/date'

const formatWeekLabel = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { day: 'numeric', month: 'short' }).toUpperCase()
}

const toChartArray = (buckets, limit = 4, format = (v) => v) =>
  Object.entries(buckets)
    .sort(([a], [b]) => (a > b ? 1 : -1))
    .slice(-limit)
    .map(([key, value]) => ({ label: format(key), value }))

export const ProgressCharts = ({ history }) => {
  const weekly = toChartArray(getWeekBuckets(history), 4, formatWeekLabel)
  const monthly = toChartArray(getMonthBuckets(history), 6)

  return (
    <div className="grid gap-6 border-t border-[var(--border-color)] pt-4 md:grid-cols-2">
      <div>
        <h4 className="font-editorial text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Completions by week
        </h4>
        <div className="mt-3 h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weekly} margin={{ top: 18, bottom: 4, left: 0, right: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
              <XAxis
                dataKey="label"
                axisLine={{ stroke: 'var(--border-color)' }}
                tickLine={false}
                tick={{ fill: 'var(--text-secondary)', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
              />
              <YAxis hide allowDecimals={false} />
              <Tooltip
                cursor={{ fill: 'var(--bg-raised)' }}
                contentStyle={{
                  background: 'var(--bg-raised)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  fontSize: '12px',
                  borderRadius: '4px',
                }}
              />
              <Bar dataKey="value" fill="var(--text-primary)" radius={[2, 2, 0, 0]} maxBarSize={44}>
                <LabelList
                  dataKey="value"
                  position="top"
                  style={{ fill: 'var(--text-primary)', fontSize: 11, fontFamily: 'JetBrains Mono, monospace', fontWeight: 600 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <h4 className="font-editorial text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Monthly completions
        </h4>
        <div className="mt-3 h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthly} margin={{ top: 18, bottom: 4, left: 0, right: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
              <XAxis
                dataKey="label"
                axisLine={{ stroke: 'var(--border-color)' }}
                tickLine={false}
                tick={{ fill: 'var(--text-secondary)', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
              />
              <YAxis hide allowDecimals={false} />
              <Tooltip
                cursor={{ fill: 'var(--bg-raised)' }}
                contentStyle={{
                  background: 'var(--bg-raised)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  fontSize: '12px',
                  borderRadius: '4px',
                }}
              />
              <Bar dataKey="value" fill="var(--accent)" radius={[2, 2, 0, 0]} maxBarSize={36}>
                <LabelList
                  dataKey="value"
                  position="top"
                  style={{ fill: 'var(--text-primary)', fontSize: 11, fontFamily: 'JetBrains Mono, monospace', fontWeight: 600 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
