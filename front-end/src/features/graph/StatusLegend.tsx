import { STATUS } from '@/lib/status'
import { cn } from '@/lib/utils'

export function StatusLegend({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted-foreground', className)}>
      {(Object.keys(STATUS) as (keyof typeof STATUS)[]).map((k) => {
        const s = STATUS[k]
        const Icon = s.icon
        return (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className={cn('grid size-5 place-items-center rounded border', k === 'PLANNED' && 'border-dashed')} style={{ borderColor: s.color, color: s.color }}>
              <Icon className="size-3" strokeWidth={2.5} />
            </span>
            {s.label}
          </span>
        )
      })}
    </div>
  )
}
