import {
  Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { Experiment } from '@/lib/types'
import { fmtShort, metricLabel } from '@/lib/utils'

import { SERIES } from '@/lib/utils'
import { usePrimaryHex } from '@/lib/theme'

const tooltipStyle = { borderRadius: 8, border: '1px solid hsl(220 14% 90%)', fontSize: 12, boxShadow: '0 4px 12px rgba(0,0,0,.06)' }

/** Accuracy of each completed run over time plus best-so-far step line. */
export function MetricOverTime({ exps, metric }: { exps: Experiment[]; metric: string }) {
  const primary = usePrimaryHex()
  const done = exps
    .filter((e) => e.status === 'COMPLETED' && e.metrics?.[metric] !== undefined)
    .sort((a, b) => +new Date(a.completedAt ?? a.executedAt ?? a.createdAt) - +new Date(b.completedAt ?? b.executedAt ?? b.createdAt))
  let best = -Infinity
  const data = done.map((e) => {
    best = Math.max(best, e.metrics[metric])
    return { name: fmtShort(e.completedAt ?? e.executedAt ?? e.createdAt), label: `${e.code} ${e.title}`, value: e.metrics[metric], best }
  })
  if (data.length === 0) return <p className="py-16 text-center text-sm text-muted-foreground">No completed runs yet.</p>
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 16, right: 12, bottom: 0, left: -16 }}>
        <CartesianGrid vertical={false} stroke="hsl(220 14% 92%)" />
        <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#6b7280' }} tickLine={false} axisLine={{ stroke: '#d1d5db' }} />
        <YAxis domain={['dataMin - 0.03', 'dataMax + 0.02']} tick={{ fontSize: 12, fill: '#6b7280' }} tickLine={false} axisLine={false} tickFormatter={(v: number) => v.toFixed(2)} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => Number(v).toFixed(3)} labelFormatter={(_, p) => p?.[0]?.payload?.label ?? ''} />
        <Line type="stepAfter" dataKey="best" name="Best so far" stroke="#14a37f" strokeDasharray="5 4" dot={false} strokeWidth={1.5} isAnimationActive={false} />
        <Line type="linear" dataKey="value" name={metricLabel(metric)} stroke={primary} strokeWidth={2} dot={{ r: 4, fill: primary }} activeDot={{ r: 6 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}

/** Horizontal grouped bars of accuracy / F1 / AUC per completed run. */
export function MetricComparison({ exps }: { exps: Experiment[] }) {
  const keys = ['accuracy', 'f1', 'auc'] as const
  const data = exps
    .filter((e) => e.status === 'COMPLETED' && keys.some((k) => e.metrics?.[k] !== undefined))
    .slice(0, 6)
    .map((e) => ({ name: e.title, ...Object.fromEntries(keys.map((k) => [k, e.metrics?.[k]])) }))
  if (data.length === 0) return <p className="py-16 text-center text-sm text-muted-foreground">No completed runs yet.</p>
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, data.length * 64)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 36, bottom: 0, left: 0 }} barCategoryGap={10} barGap={2}>
        <XAxis type="number" domain={[0, 1]} hide />
        <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 12, fill: '#374151', fontWeight: 600 }} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'hsl(220 16% 96%)' }} formatter={(v) => Number(v).toFixed(2)} />
        <Legend verticalAlign="top" align="left" iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, paddingBottom: 8 }} formatter={(v: string) => metricLabel(v).replace(' score', '')} />
        {keys.map((k, i) => (
          <Bar key={k} dataKey={k} fill={SERIES[i === 0 ? 0 : i === 1 ? 1 : 2]} radius={[0, 3, 3, 0]} maxBarSize={10}>
            <LabelList dataKey={k} position="right" formatter={(v: unknown) => (typeof v === 'number' ? v.toFixed(2) : '')} style={{ fontSize: 11, fill: '#374151' }} />
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
