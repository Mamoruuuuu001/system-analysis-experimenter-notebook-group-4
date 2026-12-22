import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Experiment } from '@/lib/types'
import { SERIES } from '@/lib/utils'

export default function CompareCharts({ exps }: { exps: Experiment[] }) {
  const keys = ['accuracy', 'f1', 'auc'].filter((k) => exps.some((e) => e.metrics?.[k] !== undefined))
  const data = keys.map((k) => ({ name: k === 'accuracy' ? 'Accuracy' : k.toUpperCase(), ...Object.fromEntries(exps.map((e) => [e.id, e.metrics?.[k]])) }))
  const losses = exps.filter((e) => e.metrics?.loss !== undefined)
  const maxLoss = Math.max(...losses.map((e) => e.metrics.loss), 0.0001)
  return (
    <div className="space-y-6">
      {keys.length > 0 && (
        <div>
          <p className="mb-1 text-sm font-semibold">Metrics (higher is better)</p>
          <div className="mb-2 flex flex-wrap gap-3 text-xs">
            {exps.map((e, i) => (
              <span key={e.id} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: SERIES[i] }} />{e.title}</span>
            ))}
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data} margin={{ top: 18, right: 8, bottom: 0, left: -24 }} barGap={4}>
              <CartesianGrid vertical={false} stroke="hsl(220 14% 92%)" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#374151', fontWeight: 600 }} tickLine={false} axisLine={{ stroke: '#d1d5db' }} />
              <YAxis domain={[0, 1]} ticks={[0, 0.5, 1]} tick={{ fontSize: 11, fill: '#6b7280' }} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: 'hsl(220 16% 96%)' }} contentStyle={{ borderRadius: 8, fontSize: 12 }} formatter={(v, n) => [Number(v).toFixed(2), exps.find((e) => e.id === n)?.title ?? n]} />
              {exps.map((e, i) => (
                <Bar key={e.id} dataKey={e.id} fill={SERIES[i]} radius={[3, 3, 0, 0]} maxBarSize={28}>
                  <LabelList dataKey={e.id} position="top" formatter={(v: unknown) => (typeof v === 'number' ? v.toFixed(2) : '')} style={{ fontSize: 10, fill: '#4b5563' }} />
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      {losses.length > 0 && (
        <div>
          <p className="mb-3 text-sm font-semibold">Loss (lower is better)</p>
          <ul className="space-y-2">
            {exps.map((e, i) =>
              e.metrics?.loss === undefined ? null : (
                <li key={e.id} className="grid grid-cols-[88px_1fr_40px] items-center gap-3 text-xs sm:grid-cols-[120px_1fr_44px]">
                  <span className="truncate">{e.title}</span>
                  <span className="h-3 overflow-hidden rounded-sm bg-muted">
                    <span className="block h-full rounded-sm transition-[width] duration-700" style={{ width: `${(e.metrics.loss / maxLoss) * 100}%`, background: SERIES[i] }} />
                  </span>
                  <span className="text-right font-semibold tabular">{e.metrics.loss.toFixed(2)}</span>
                </li>
              ),
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
