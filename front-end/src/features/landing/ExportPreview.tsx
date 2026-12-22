import * as React from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { Braces, FileText, Table2 } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * The same experiment shown in each export format the app offers (Markdown, JSON, CSV).
 * Cycles on its own while on screen; lines type in one by one. Click a tab to pick one.
 */

type Fmt = 'md' | 'json' | 'csv'

const FORMATS: { id: Fmt; label: string; file: string; icon: typeof FileText; lines: string[] }[] = [
  {
    id: 'md',
    label: 'Markdown',
    file: 'cnn-cifar10/exp-003.md',
    icon: FileText,
    lines: [
      '---',
      'code: exp-003',
      'title: LR 0.01',
      'status: COMPLETED',
      'parentIds: [exp-001]',
      'parameters:',
      '  learning_rate: 0.01',
      '  batch_size: 32',
      'metrics:',
      '  accuracy: 0.88',
      '  f1: 0.87',
      '---',
      'Converges more stably than LR 0.1.',
      'The cat class is still weak, try',
      'augmentation in the next branch.',
    ],
  },
  {
    id: 'json',
    label: 'JSON',
    file: 'cnn-cifar10/exp-003.json',
    icon: Braces,
    lines: [
      '{',
      '  "code": "exp-003",',
      '  "title": "LR 0.01",',
      '  "status": "COMPLETED",',
      '  "parentIds": ["exp-001"],',
      '  "parameters": {',
      '    "learning_rate": 0.01,',
      '    "batch_size": 32',
      '  },',
      '  "metrics": {',
      '    "accuracy": 0.88,',
      '    "f1": 0.87',
      '  },',
      '  "notes": "Converges more stably than LR 0.1. …"',
      '}',
    ],
  },
  {
    id: 'csv',
    label: 'CSV',
    file: 'cnn-cifar10/branch-exp-001.csv',
    icon: Table2,
    lines: [
      'code,title,status,parent,learning_rate,batch_size,accuracy,f1',
      'exp-001,Baseline,COMPLETED,,0.05,32,0.82,0.80',
      'exp-002,LR 0.1,COMPLETED,exp-001,0.1,32,0.78,0.76',
      'exp-003,LR 0.01,COMPLETED,exp-001,0.01,32,0.88,0.87',
      'exp-004,LR 0.001,PAUSED,exp-001,0.001,32,0.71,',
      'exp-005,Batch 64,IN_PROGRESS,exp-003,0.01,64,0.86,',
      'exp-008,Batch 16,COMPLETED,exp-003,0.01,16,0.85,0.84',
    ],
  },
]

/** The demo project's best run, as it is saved on the server. */
export const DEMO_JSON: (typeof FORMATS)[number] = {
  id: 'json',
  label: 'JSON',
  file: 'cat-and-dog-classification/exp-003.json',
  icon: Braces,
  lines: [
    '{',
    '  "code": "exp-003",',
    '  "title": "Transfer learning ResNet-18",',
    '  "status": "COMPLETED",',
    '  "seed": 42,',
    '  "assignee": "Researcher A",',
    '  "parameters": {',
    '    "learning_rate": 0.001,',
    '    "batch_size": 32,',
    '    "optimizer": "Adam"',
    '  },',
    '  "metrics": {',
    '    "accuracy": 0.94,',
    '    "f1": 0.94',
    '  },',
    '  "parentIds": ["exp-002"],',
    '  "notes": "Big jump from pretrained weights. …"',
    '}',
  ],
}

const CYCLE_MS = 5200

/** Light syntax colouring, enough to tell keys from values. */
function Line({ fmt, text, header }: { fmt: Fmt; text: string; header?: boolean }) {
  if (fmt === 'csv') {
    const cells = text.split(',')
    return (
      <>
        {cells.map((c, i) => (
          <React.Fragment key={i}>
            {i > 0 && <span className="text-muted-foreground/60">,</span>}
            <span className={cn(header ? 'font-semibold text-primary' : i === 0 && 'text-primary', c === 'COMPLETED' && 'text-[#2f855a]', c === 'IN_PROGRESS' && 'text-[#d9730d]', c === 'PAUSED' && 'text-[#7c3aed]')}>{c}</span>
          </React.Fragment>
        ))}
      </>
    )
  }
  const m = fmt === 'json' ? text.match(/^(\s*)("[^"]+")(:\s*)(.*)$/) : text.match(/^(\s*)([A-Za-z_]+)(:\s?)(.*)$/)
  if (!m) return <span className={cn(text === '---' && 'text-muted-foreground')}>{text}</span>
  const [, indent, key, sep, value] = m
  return (
    <>
      {indent}
      <span className="text-primary">{key}</span>
      <span className="text-muted-foreground">{sep}</span>
      <span className={cn(/^"|^\[/.test(value) ? 'text-[#2f855a]' : /^[\d.]+,?$/.test(value) ? 'text-[#b45309]' : '')}>{value}</span>
    </>
  )
}

export function ExportPreview({ className, formats = FORMATS, label = 'Export any branch' }: { className?: string; formats?: (typeof FORMATS)[number][]; label?: string }) {
  const reduce = useReducedMotion()
  const ref = React.useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { amount: 0.4 })
  const [idx, setIdx] = React.useState(0)
  const [auto, setAuto] = React.useState(true)
  const [hover, setHover] = React.useState(false)
  const running = auto && !hover && inView && !reduce && formats.length > 1

  React.useEffect(() => {
    if (!running) return
    const t = window.setTimeout(() => setIdx((i) => (i + 1) % formats.length), CYCLE_MS)
    return () => window.clearTimeout(t)
  }, [running, idx, formats.length])

  const f = formats[idx] ?? formats[0]
  const Icon = f.icon
  const step = reduce ? 0 : 0.055

  return (
    <div
      ref={ref}
      className={cn('overflow-hidden rounded-xl border bg-white shadow-card', className)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {/* Format tabs with a progress line under the active one */}
      <div className="flex items-center gap-1 border-b px-2 pt-2" role="tablist" aria-label="Export format">
        {formats.map((x, i) => {
          const XIcon = x.icon
          const on = i === idx
          return (
            <button
              key={x.id}
              role="tab"
              aria-selected={on}
              onClick={() => { setIdx(i); setAuto(false) }}
              className={cn('relative flex items-center gap-1.5 rounded-t-md px-3 pb-2 pt-1.5 text-xs font-medium transition-colors', on ? 'text-primary' : 'text-muted-foreground hover:text-foreground')}
            >
              <XIcon className="size-3.5" /> {x.label}
              <span className="absolute inset-x-1 bottom-0 h-0.5 overflow-hidden rounded-full bg-transparent">
                {on && (
                  running
                    ? <motion.span key={`p-${idx}`} className="block h-full bg-primary" initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: CYCLE_MS / 1000, ease: 'linear' }} />
                    : <span className="block h-full w-full bg-primary" />
                )}
              </span>
            </button>
          )
        })}
        <span className="ml-auto hidden pr-2 text-[11px] text-muted-foreground sm:block">{label}</span>
      </div>

      <div className="relative min-h-[22rem] p-4">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={f.id}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            <span className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><Icon className="size-3.5" /> {f.file}</span>
            <pre className={cn('overflow-x-auto text-[12.5px] leading-relaxed text-foreground/85 scrollbar-thin', f.id === 'csv' && 'text-[11.5px]')}>
              {f.lines.map((l, i) => (
                <motion.span
                  key={i}
                  className="block whitespace-pre"
                  initial={reduce ? false : { opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * step, duration: 0.18 }}
                >
                  <Line fmt={f.id} text={l} header={f.id === 'csv' && i === 0} />
                  {!reduce && i === f.lines.length - 1 && (
                    <motion.span aria-hidden className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[2px] bg-primary" animate={{ opacity: [1, 0, 1] }} transition={{ duration: 1, repeat: Infinity }} />
                  )}
                </motion.span>
              ))}
            </pre>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
