import * as React from 'react'
import {
  AnimatePresence, motion, useAnimationFrame, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform,
  type MotionValue,
} from 'motion/react'
import { BarChart3, GitBranch, Home, Lock, Pause, Play, RotateCcw, Search, Plus } from 'lucide-react'
import { StatusBadge, StatusBar } from '@/components/common'
import { cn } from '@/lib/utils'
import {
  CANVAS_H, CANVAS_W, CHAPTERS, CLICKS, CURSOR, DEMO_PROJECTS, LOOP, NEW_PROJECT, RUNS, sameSnapshot, snapshotAt, type DemoSnapshot,
} from './demoData'
import { DemoTime } from './DemoFlow'

const DemoFlow = React.lazy(() => import('./DemoFlow'))
const ease = [0.22, 1, 0.36, 1] as const
const SERIES = ['#0b5cad', '#f2762e', '#14a37f']

/* ---------- Scenes (all mock, reuse design tokens & shared components) ---------- */

function ProjectsScene({ snap }: { snap: DemoSnapshot }) {
  return (
    <div className="absolute inset-0 px-6 pt-3">
      <div className="flex h-10 items-center justify-between">
        <p className="text-lg font-semibold">My Experiments</p>
        <span className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-white"><Plus className="size-3.5" /> New project</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-4">
        {DEMO_PROJECTS.map((p) => <ProjectCardMini key={p.name} {...p} />)}
        <AnimatePresence>
          {snap.newCard && (
            <motion.div initial={{ opacity: 0, y: 10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.4, ease }}>
              <ProjectCardMini name={NEW_PROJECT.name.slice(0, snap.typed)} color={NEW_PROJECT.color} desc={NEW_PROJECT.desc} done={0} total={0} best={null} caret={snap.typed < NEW_PROJECT.name.length} highlight />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function ProjectCardMini({ name, color, desc, done, total, best, caret, highlight }: {
  name: string; color: string; desc: string; done: number; total: number; best: number | null; caret?: boolean; highlight?: boolean
}) {
  return (
    <div className={cn('flex h-[150px] flex-col rounded-lg border bg-white p-3.5 shadow-card', highlight && 'border-primary/40 ring-2 ring-primary/10')}>
      <div className="flex gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-md text-xs font-semibold text-white" style={{ background: color }}>{name[0] ?? ''}</span>
        <div className="min-w-0">
          <p className="h-4 truncate text-[13px] font-semibold text-primary">{name}{caret && <span className="ml-px inline-block h-3.5 w-px animate-pulse bg-primary align-middle" />}</p>
          <p className="truncate text-[11px] text-gray-500">{desc}</p>
        </div>
      </div>
      <div className="mt-3 flex justify-between text-[10px] text-gray-500"><span>{done} of {total} completed</span><span className="font-semibold text-gray-800">{total ? Math.round((done / total) * 100) : 0}%</span></div>
      <StatusBar counts={total ? { COMPLETED: done, IN_PROGRESS: 1, PLANNED: total - done - 1 } : {}} height="h-1.5" className="mt-1" />
      <div className="mt-auto flex gap-2">
        <span className="inline-flex h-7 w-[120px] items-center justify-center rounded-md bg-primary text-[11px] font-medium text-white">Open</span>
        <span className="inline-flex h-7 flex-1 items-center justify-center rounded-md border text-[11px]">Best {best?.toFixed(2) ?? '–'}</span>
      </div>
    </div>
  )
}

function TreeScene({ snap }: { snap: DemoSnapshot }) {
  return (
    <div className="absolute inset-0">
      <div className="flex h-[52px] items-center justify-between px-4 pt-2">
        <div>
          <p className="text-[15px] font-semibold leading-tight">Experiments</p>
          <p className="text-[11px] text-gray-500">{NEW_PROJECT.name} · {snap.baseline ? 1 + snap.children : 0} experiments</p>
        </div>
        <div className="flex gap-2">
          <span className="inline-flex h-7 items-center rounded-md border border-primary/40 px-3 text-xs font-medium text-primary">Grid search</span>
          <span className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-white"><Plus className="size-3.5" /> New experiment</span>
        </div>
      </div>
      <div className="absolute left-4 right-4 top-[52px] bottom-3 overflow-hidden rounded-lg border bg-gray-50">
        <React.Suspense fallback={null}><DemoFlow snap={snap} /></React.Suspense>
        {!snap.baseline && (
          <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-xs text-gray-400">No experiments yet. Start with a baseline.</p>
        )}
        <AnimatePresence>
          {snap.inspector && (
            <motion.aside
              initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ duration: 0.35, ease }}
              className="absolute bottom-0 right-0 top-0 flex w-[232px] flex-col border-l bg-white"
            >
              <div className="border-b p-3">
                <StatusBadge status="COMPLETED" />
                <p className="mt-1 text-sm font-semibold">Baseline</p>
                <p className="text-[11px] text-gray-500">exp-001, root</p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-3">
                {[['Accuracy', RUNS.base.acc], ['F1', RUNS.base.f1], ['AUC', RUNS.base.auc], ['Loss', RUNS.base.loss]].map(([k, v]) => (
                  <div key={k} className="rounded bg-primary-soft px-2 py-1.5"><p className="text-[10px] text-primary/80">{k}</p><p className="text-sm font-semibold text-primary tabular">{Number(v).toFixed(2)}</p></div>
                ))}
              </div>
              <dl className="space-y-1.5 px-3 text-[11px]">
                {[['learning_rate', '0.05'], ['batch_size', '32'], ['epochs', '50'], ['seed', '42']].map(([k, v]) => (
                  <div key={k} className="flex justify-between border-b pb-1.5"><dt className="text-gray-500">{k}</dt><dd className="font-medium">{v}</dd></div>
                ))}
              </dl>
              <div className="mt-auto p-3">
                <span className="flex h-8 items-center justify-center gap-1.5 rounded-md bg-primary text-xs font-medium text-white"><GitBranch className="size-3.5" /> Branch</span>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function Counter({ time, from, to, value }: { time: MotionValue<number>; from: number; to: number; value: number }) {
  const v = useTransform(time, [from, to], [0, value], { clamp: true })
  const text = useTransform(v, (x) => x.toFixed(2))
  return <motion.span className="tabular">{text}</motion.span>
}

function CompareScene({ snap, time }: { snap: DemoSnapshot; time: MotionValue<number> }) {
  const runs = [RUNS.base, RUNS.lr, RUNS.batch]
  const metrics = ['acc', 'f1', 'auc'] as const
  const chartH = 290
  const lo = 0.6
  return (
    <div className="absolute inset-0 px-4 pt-2">
      <div className="flex h-[44px] items-center justify-between">
        <div>
          <p className="text-[15px] font-semibold leading-tight">Compare experiments</p>
          <p className="text-[11px] text-gray-500">3 of 4 selected · settings that differ are highlighted</p>
        </div>
        <span className="inline-flex h-7 items-center rounded-md border px-3 text-xs">Export comparison</span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-3">
        {runs.map((r, i) => (
          <motion.div key={r.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i, duration: 0.35, ease }}
            className={cn('rounded-lg border bg-white p-3 transition-shadow duration-500', snap.compare >= 2 && i === 1 && 'border-primary ring-2 ring-primary/15')}>
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 font-semibold"><span className="size-2 rounded-sm" style={{ background: SERIES[i] }} />{r.title}</span>
              <span className="text-gray-400">{r.code}</span>
            </div>
            <p className="mt-1 text-[10px] text-gray-500"><span className={cn(i > 0 && 'rounded bg-amber-50 px-1 text-amber-700')}>{r.params}</span></p>
            <p className="mt-1.5 text-xl font-semibold text-primary"><Counter time={time} from={10.9} to={11.9} value={r.acc} /></p>
            <p className="text-[10px] text-gray-500">accuracy</p>
          </motion.div>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-[1.5fr_1fr] gap-3">
        <div className="rounded-lg border bg-white p-3">
          <p className="text-xs font-semibold">Metrics (higher is better)</p>
          <svg viewBox={`0 0 420 ${chartH}`} className="mt-1 h-[268px] w-full">
            {[0, 0.5, 1].map((g) => <line key={g} x1="24" x2="420" y1={20 + (1 - g) * (chartH - 44)} y2={20 + (1 - g) * (chartH - 44)} stroke="#eef0f3" />)}
            {metrics.map((m, gi) => runs.map((r, ri) => {
              const v = r[m]
              const h = ((v - lo) / (1 - lo)) * (chartH - 44)
              const x = 48 + gi * 128 + ri * 30
              return (
                <g key={`${m}${r.id}`}>
                  <motion.rect x={x} width={22} rx={3} fill={SERIES[ri]}
                    initial={{ height: 0, y: chartH - 24 }}
                    animate={snap.compare >= 1 ? { height: h, y: chartH - 24 - h } : { height: 0, y: chartH - 24 }}
                    transition={{ duration: 0.7, delay: gi * 0.12 + ri * 0.05, ease }} />
                  <motion.text x={x + 11} y={chartH - 30 - h} textAnchor="middle" fontSize="10" fill="#4b5563"
                    initial={{ opacity: 0 }} animate={{ opacity: snap.compare >= 1 ? 1 : 0 }} transition={{ delay: 0.6 + gi * 0.12 }}>{v.toFixed(2)}</motion.text>
                </g>
              )
            }))}
            {['Accuracy', 'F1', 'AUC'].map((l, i) => <text key={l} x={86 + i * 128} y={chartH - 6} textAnchor="middle" fontSize="11" fontWeight="600" fill="#374151">{l}</text>)}
          </svg>
        </div>
        <div className="flex flex-col rounded-lg border bg-white p-3">
          <p className="text-xs font-semibold">Loss (lower is better)</p>
          <div className="mt-3 space-y-3">
            {runs.map((r, i) => (
              <div key={r.id} className="grid grid-cols-[56px_1fr_30px] items-center gap-2 text-[10px]">
                <span className="truncate">{r.title}</span>
                <span className="h-2.5 rounded-sm bg-gray-100">
                  <motion.span className="block h-full rounded-sm" style={{ background: SERIES[i] }} initial={{ width: 0 }}
                    animate={{ width: snap.compare >= 1 ? `${(r.loss / 0.6) * 100}%` : 0 }} transition={{ duration: 0.7, delay: 0.2 + i * 0.08, ease }} />
                </span>
                <span className="text-right font-semibold tabular">{r.loss.toFixed(2)}</span>
              </div>
            ))}
          </div>
          <AnimatePresence>
            {snap.compare >= 2 && (
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease }}
                className="mt-auto rounded-md border-2 border-primary/70 bg-primary-soft p-2.5 text-[11px] text-primary">
                <b>Best so far:</b> LR 0.01 wins on every metric. Branch from it next.
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

/* ---------- Cursor ---------- */

function Cursor({ time }: { time: MotionValue<number> }) {
  const ts = CURSOR.map((c) => c[0])
  const x = useTransform(time, ts, CURSOR.map((c) => c[1]))
  const y = useTransform(time, ts, CURSOR.map((c) => c[2]))
  const pressTimes = CLICKS.flatMap((c) => [c - 0.08, c, c + 0.12])
  const scale = useTransform(time, [0, ...pressTimes, LOOP], [1, ...CLICKS.flatMap(() => [1, 0.82, 1]), 1])
  const [ripple, setRipple] = React.useState<number | null>(null)
  const last = React.useRef(0)
  useMotionValueEvent(time, 'change', (t) => {
    const hit = CLICKS.findIndex((c) => last.current < c && t >= c)
    if (hit >= 0) setRipple(hit + Math.floor(t / LOOP) * 100 + Math.random())
    last.current = t
  })
  return (
    <motion.div className="pointer-events-none absolute left-0 top-0 z-30" style={{ x, y }}>
      <AnimatePresence>
        {ripple !== null && (
          <motion.span key={ripple} className="absolute -left-4 -top-4 size-8 rounded-full border-2 border-primary/60"
            initial={{ scale: 0.3, opacity: 0.9 }} animate={{ scale: 1.4, opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} />
        )}
      </AnimatePresence>
      <motion.svg width="20" height="22" viewBox="0 0 20 22" style={{ scale, originX: 0, originY: 0 }} className="drop-shadow-[0_2px_3px_rgba(0,0,0,.25)]">
        <path d="M2 1.5v16.2l4.3-4.1 2.8 6.4 3-1.3-2.8-6.3h6.1L2 1.5Z" fill="#111827" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
      </motion.svg>
    </motion.div>
  )
}

/* ---------- Frame + player ---------- */

function useFitScale(ref: React.RefObject<HTMLDivElement | null>) {
  const [scale, setScale] = React.useState(1)
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / CANVAS_W))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return scale
}

export default function ProductDemo() {
  const reduce = useReducedMotion()
  const rootRef = React.useRef<HTMLDivElement>(null)
  const fitRef = React.useRef<HTMLDivElement>(null)
  const scale = useFitScale(fitRef)
  const inView = useInView(rootRef, { amount: 0.25 })
  const [userPaused, setUserPaused] = React.useState(!!reduce)
  const [pageHidden, setPageHidden] = React.useState(document.hidden)
  // Reduced motion: show a meaningful still frame (branch view) until the user presses play.
  const time = useMotionValue(reduce ? 9.6 : 0)
  const [snap, setSnap] = React.useState<DemoSnapshot>(() => snapshotAt(time.get()))
  const [t, setT] = React.useState(time.get())
  const playing = !userPaused && inView && !pageHidden

  React.useEffect(() => {
    const fn = () => setPageHidden(document.hidden)
    document.addEventListener('visibilitychange', fn)
    return () => document.removeEventListener('visibilitychange', fn)
  }, [])

  useAnimationFrame((_, delta) => {
    if (!playing) return
    time.set((time.get() + Math.min(delta, 64) / 1000) % LOOP)
  })
  useMotionValueEvent(time, 'change', (v) => {
    const next = snapshotAt(v)
    setSnap((cur) => (sameSnapshot(cur, next) ? cur : next))
    setT((cur) => (Math.abs(cur - v) > 0.25 || v < cur ? v : cur)) // coarse, for chapter UI only
  })

  const fade = useTransform(time, [0, 0.35, LOOP - 0.45, LOOP], [0, 1, 1, 0])

  // The loop fades out and back in around t=0. If it stops there (scrolled away, tab hidden,
  // paused, or not started yet after navigating back), the frame would stay blank: move to a
  // visible moment instead.
  React.useEffect(() => {
    if (playing) return
    const v = time.get()
    if (v < 0.35 || v > LOOP - 0.45) {
      time.set(0.36)
      setSnap(snapshotAt(0.36))
      setT(0.36)
    }
  }, [playing, time])
  const chapter = CHAPTERS.findIndex((c) => t >= c.start && t < c.end)
  const seek = (s: number) => { time.set(s); setSnap(snapshotAt(s)); setT(s) }

  return (
    <div ref={rootRef} className="relative">
      <figure className="overflow-hidden rounded-xl border bg-white shadow-[0_24px_60px_-20px_rgba(15,40,80,.25)]" aria-label="Animated demo of Experiment Notebook: create a project, plan and run an experiment, branch it, compare results">
        {/* Browser chrome */}
        <div className="flex h-9 items-center gap-3 border-b bg-gray-50 px-3 sm:h-10">
          <div className="flex gap-1.5" aria-hidden>{['#f87171', '#fbbf24', '#34d399'].map((c) => <span key={c} className="size-2.5 rounded-full" style={{ background: c }} />)}</div>
          <div className="mx-auto flex h-6 w-full max-w-sm items-center justify-center gap-1.5 rounded-md bg-white px-3 text-[11px] text-gray-500 ring-1 ring-gray-200">
            <Lock className="size-3" /> experiment-note.site
          </div>
          <span className="hidden w-12 sm:block" />
        </div>

        {/* Scaled canvas */}
        <div ref={fitRef} className="relative w-full" style={{ height: CANVAS_H * scale }}>
          <DemoTime.Provider value={time}>
            <motion.div
              aria-hidden
              className="pointer-events-none absolute left-0 top-0 origin-top-left select-none bg-background text-foreground"
              style={{ width: CANVAS_W, height: CANVAS_H, scale, opacity: reduce ? 1 : fade }}
            >
              {/* App top bar */}
              <div className="flex h-10 items-center gap-3 border-b bg-white px-3">
                <img src="/ntust-logo.png" alt="" className="en-logo h-6" />
                <span className="text-xs font-semibold text-primary">Experiment Notebook</span>
                <span className="mx-auto flex h-6 w-72 items-center gap-1.5 rounded-md bg-gray-100 px-2 text-[11px] text-gray-400"><Search className="size-3" /> Search experiments</span>
              </div>
              <div className="absolute bottom-0 left-0 top-10 flex w-14 flex-col items-center gap-2 bg-primary pt-3 text-white/80">
                {[
                  { i: Home, on: snap.scene === 'projects' },
                  { i: GitBranch, on: snap.scene === 'tree' },
                  { i: BarChart3, on: snap.scene === 'compare' },
                  { i: Search, on: false },
                ].map(({ i: Icon, on }, k) => (
                  <span key={k} className={cn('grid size-9 place-items-center rounded-lg transition-colors duration-300', on && 'bg-white text-primary')}><Icon className="size-4" /></span>
                ))}
              </div>
              <div className="absolute bottom-0 left-14 right-0 top-10">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={snap.scene} className="absolute inset-0"
                    initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.28, ease }}>
                    {snap.scene === 'projects' && <ProjectsScene snap={snap} />}
                    {snap.scene === 'tree' && <TreeScene snap={snap} />}
                    {snap.scene === 'compare' && <CompareScene snap={snap} time={time} />}
                  </motion.div>
                </AnimatePresence>
              </div>
              {!reduce && <Cursor time={time} />}
            </motion.div>
          </DemoTime.Provider>
        </div>
      </figure>

      {/* Player controls */}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex items-center gap-1.5">
          <button onClick={() => setUserPaused(!userPaused)} className="grid size-8 place-items-center rounded-full border bg-card text-foreground hover:bg-muted" aria-label={userPaused ? 'Play demo' : 'Pause demo'}>
            {userPaused ? <Play className="size-3.5 fill-current" /> : <Pause className="size-3.5 fill-current" />}
          </button>
          <button onClick={() => { seek(0); setUserPaused(false) }} className="grid size-8 place-items-center rounded-full border bg-card hover:bg-muted" aria-label="Replay demo from the start">
            <RotateCcw className="size-3.5" />
          </button>
        </div>
        <ol className="grid flex-1 grid-cols-4 gap-2">
          {CHAPTERS.map((c, i) => {
            const pct = i < chapter ? 1 : i > chapter ? 0 : (t - c.start) / (c.end - c.start)
            return (
              <li key={c.label}>
                <button onClick={() => seek(c.start + 0.01)} className="group w-full text-left" aria-label={`Jump to: ${c.label}`} aria-current={i === chapter ? 'step' : undefined}>
                  <span className="block h-1 overflow-hidden rounded-full bg-border">
                    <span className="block h-full rounded-full bg-primary transition-[width] duration-300 ease-linear" style={{ width: `${Math.max(0, Math.min(1, pct)) * 100}%` }} />
                  </span>
                  <span className={cn('mt-1.5 block truncate text-[11px] text-muted-foreground group-hover:text-foreground sm:text-xs', i === chapter && 'font-medium text-foreground')}>{c.label}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>
      {reduce && userPaused && <p className="mt-2 text-xs text-muted-foreground">Animation paused because your system prefers reduced motion. Press play to watch it.</p>}
    </div>
  )
}
