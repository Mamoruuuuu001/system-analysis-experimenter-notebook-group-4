import * as React from 'react'
import { Link } from 'react-router-dom'
import { STATUS, STATUS_ORDER } from '@/lib/status'
import type { NodeStatus, ProjectSummary } from '@/lib/types'
import { cn, projectColor } from '@/lib/utils'
import { Badge } from './ui/badge'

export function Logo({ className, compact = false, to = '/' }: { className?: string; compact?: boolean; to?: string }) {
  return (
    <Link to={to} className={cn('flex shrink-0 items-center gap-3', className)} aria-label="Experiment Notebook home">
      <img src="/ntust-logo.png" alt="" className={cn('en-logo h-11 w-auto', compact && 'h-8 sm:h-11')} />
    </Link>
  )
}

export function StatusBadge({ status, className, current }: { status: NodeStatus; className?: string; current?: boolean }) {
  const s = STATUS[status]
  const Icon = s.icon
  return (
    <Badge className={cn(s.badge, className)}>
      <Icon className="size-3" strokeWidth={2.5} />
      {s.label}
      {current && ' (current)'}
    </Badge>
  )
}

export function StatusDot({ status, className }: { status: NodeStatus; className?: string }) {
  return <span className={cn('inline-block size-2 shrink-0 rounded-full', className)} style={{ background: STATUS[status].color }} />
}

/** Stacked horizontal bar showing status distribution. */
export function StatusBar({ counts, className, height = 'h-2' }: {
  counts: Partial<Record<NodeStatus, number>>; className?: string; height?: string
}) {
  const total = STATUS_ORDER.reduce((a, s) => a + (counts[s] ?? 0), 0)
  return (
    <div className={cn('flex w-full gap-[2px] overflow-hidden rounded-full bg-muted', height, className)} role="img"
      aria-label={STATUS_ORDER.map((s) => `${STATUS[s].label} ${counts[s] ?? 0}`).join(', ')}>
      {total > 0 &&
        STATUS_ORDER.map((s) =>
          counts[s] ? <div key={s} style={{ width: `${((counts[s] ?? 0) / total) * 100}%`, background: STATUS[s].color }} /> : null,
        )}
    </div>
  )
}

type CoverProject = Pick<ProjectSummary, 'name' | 'color' | 'coverUrl'>

export function ProjectAvatar({ project, size = 'md', className }: { project: CoverProject; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const c = projectColor(project)
  const box = cn(
    'grid shrink-0 place-items-center overflow-hidden rounded-md font-semibold text-white',
    size === 'sm' && 'size-5 text-[11px]',
    size === 'md' && 'size-7 text-xs',
    size === 'lg' && 'size-12 text-base',
    className,
  )
  if (project.coverUrl) return <img src={project.coverUrl} alt="" aria-hidden className={cn(box, 'object-cover')} />
  return <span className={box} style={{ background: c }} aria-hidden>{project.name[0]?.toUpperCase()}</span>
}

/** The project's uploaded cover, or a generated pattern in the project colour. Fills its container. */
export function ProjectCover({ project, className }: { project: CoverProject; className?: string }) {
  const [broken, setBroken] = React.useState(false)
  if (project.coverUrl && !broken) {
    return <img src={project.coverUrl} alt="" onError={() => setBroken(true)} className={cn('size-full object-cover', className)} />
  }
  const c = projectColor(project)
  let h = 0
  for (const ch of project.name) h = (h * 17 + ch.charCodeAt(0)) >>> 0
  const pattern = h % 4
  return (
    <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" className={cn('size-full', className)} aria-hidden>
      <defs>
        <linearGradient id={`g${h}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c} />
          <stop offset="1" stopColor={c} stopOpacity=".72" />
        </linearGradient>
      </defs>
      <rect width="160" height="90" fill={`url(#g${h})`} />
      {pattern === 0 && [0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${-40 + i * 36} 90 L${i * 36 + 10} 0 L${i * 36 + 24} 0 L${-26 + i * 36} 90Z`} fill="#fff" opacity=".12" />)}
      {pattern === 1 && Array.from({ length: 24 }, (_, i) => <circle key={i} cx={14 + (i % 8) * 19} cy={15 + Math.floor(i / 8) * 30} r="3.5" fill="#fff" opacity=".22" />)}
      {pattern === 2 && [[0, 0], [80, 45], [80, 0], [0, 45]].map(([x, y], i) => <rect key={i} x={x} y={y} width="80" height="45" fill="#fff" opacity={i < 2 ? 0.14 : 0.04} />)}
      {pattern === 3 && [20, 40, 60, 80, 100, 120].map((r) => <circle key={r} cx="160" cy="90" r={r} fill="none" stroke="#fff" strokeWidth="7" opacity=".13" />)}
      <text x="12" y="40" fontSize="30" fontWeight="700" fill="#fff" opacity=".9" fontFamily="Inter Variable, Inter, sans-serif">{project.name[0]?.toUpperCase()}</text>
    </svg>
  )
}

export function PageHeader({ title, description, actions, className }: {
  title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; className?: string
}) {
  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, body, action, className }: {
  icon?: React.ComponentType<{ className?: string }>; title: string; body?: string; action?: React.ReactNode; className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-lg border border-dashed bg-card/50 px-6 py-12 text-center', className)}>
      {Icon && <Icon className="mb-3 size-8 text-muted-foreground/60" />}
      <p className="font-medium">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      {error}
      {onRetry && (
        <button onClick={onRetry} className="ml-2 font-medium underline underline-offset-2">Retry</button>
      )}
    </div>
  )
}

export function Stat({ label, value, sub, tone, className }: {
  label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: string; className?: string
}) {
  return (
    <div className={cn('card p-4 shadow-card', className)}>
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p className={cn('tabular mt-1 text-2xl font-semibold tracking-tight sm:text-[28px]', tone ?? 'text-primary')}>{value}</p>
      {sub && <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{sub}</p>}
    </div>
  )
}
