import { Plus, Trash2 } from 'lucide-react'
import type { ParamValue } from '@/lib/types'
import { cn, fmtParam, parseParam, uid } from '@/lib/utils'
import { Input } from './ui/input'
import { Button } from './ui/button'

export interface ParamRow { key: string; name: string; value: string; parent?: ParamValue }

export function rowsFrom(params: Record<string, ParamValue>, withParent = true): ParamRow[] {
  return Object.entries(params).map(([name, v]) => ({ key: uid(), name, value: fmtParam(v) === '–' ? '' : String(v), parent: withParent ? v : undefined }))
}

export function rowsToParams(rows: ParamRow[]) {
  const out: Record<string, ParamValue> = {}
  for (const r of rows) if (r.name.trim()) out[r.name.trim()] = parseParam(r.value)
  return out
}

export function rowState(r: ParamRow): 'inherited' | 'changed' | 'new' {
  if (r.parent === undefined) return 'new'
  return String(parseParam(r.value)) === String(r.parent) ? 'inherited' : 'changed'
}

/** Editable key/value parameter list with inherited / changed / new highlighting. */
export function ParamEditor({ rows, onChange, showParent = true }: {
  rows: ParamRow[]; onChange: (rows: ParamRow[]) => void; showParent?: boolean
}) {
  const set = (key: string, patch: Partial<ParamRow>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  return (
    <div>
      <div className={cn('mb-1 hidden gap-2 px-1 text-xs font-medium text-muted-foreground sm:grid', showParent ? 'grid-cols-[1fr_1fr_88px_32px]' : 'grid-cols-[1fr_1fr_32px]')}>
        <span>Name</span><span>Value</span>{showParent && <span>Parent value</span>}<span />
      </div>
      <ul className="space-y-2">
        {rows.map((r) => {
          const st = showParent ? rowState(r) : 'inherited'
          return (
            <li key={r.key} className={cn('grid grid-cols-[1fr_1fr_32px] items-center gap-2', showParent && 'sm:grid-cols-[1fr_1fr_88px_32px]')}>
              <Input
                aria-label="Parameter name" placeholder="name" value={r.name}
                onChange={(e) => set(r.key, { name: e.target.value })}
                readOnly={r.parent !== undefined}
                className={cn(st === 'new' && showParent && 'border-primary/40 bg-primary-soft', r.parent !== undefined && 'bg-muted/40')}
              />
              <Input
                aria-label={`Value of ${r.name || 'parameter'}`} placeholder="value" value={r.value}
                onChange={(e) => set(r.key, { value: e.target.value })}
                className={cn(
                  st === 'changed' && 'border-changed/50 bg-fuchsia-50 font-medium text-changed',
                  st === 'new' && showParent && 'border-primary/40 bg-primary-soft',
                )}
              />
              {showParent && (
                <span className={cn('col-span-2 -mt-1 truncate px-1 text-xs text-muted-foreground sm:col-span-1 sm:mt-0 sm:text-[13px]', st === 'new' && 'font-medium text-primary')}>
                  <span className="sm:hidden">Parent: </span>{st === 'new' ? 'New' : fmtParam(r.parent)}
                </span>
              )}
              <button
                type="button" aria-label={`Remove ${r.name || 'parameter'}`}
                onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
                className={cn('grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-red-50 hover:text-red-600', showParent && 'row-start-1 col-start-3 sm:col-start-4')}
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          )
        })}
      </ul>
      <Button
        type="button" variant="outline" size="sm" className="mt-3 border-dashed"
        onClick={() => onChange([...rows, { key: uid(), name: '', value: '' }])}
      >
        <Plus /> Add parameter
      </Button>
    </div>
  )
}
