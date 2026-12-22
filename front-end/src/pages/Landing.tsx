import { Credits } from '@/components/Credits'
import * as React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { BarChart3, Bell, ChevronRight, GitFork, Grid2x2, Menu, Search, Workflow, X } from 'lucide-react'
import { Logo } from '@/components/common'
import { ExportPreview } from '@/features/landing/ExportPreview'
import { ScienceHero } from '@/features/landing/ScienceHero'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

const ProductDemo = React.lazy(() => import('@/features/landing/ProductDemo'))

const reveal = {
  initial: { opacity: 0, y: 14 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
}

export function Nav() {
  const [open, setOpen] = React.useState(false)
  const links = [['Features', '/#features'], ['How it works', '/#how'], ['Storage', '/#storage'], ['Docs', '/docs']]
  return (
    <header className="sticky top-0 z-40 border-b border-transparent bg-white/85 backdrop-blur supports-[backdrop-filter]:bg-white/70">
      <div className="container flex h-[4.5rem] items-center gap-6">
        <Logo />
        <span className="hidden h-6 w-px bg-border md:block" />
        <span className="hidden text-sm font-semibold text-primary md:block">Experiment Notebook</span>
        <nav className="ml-2 hidden items-center gap-6 text-sm text-foreground/75 lg:flex">
          {links.map(([l, h]) => h.startsWith('/#') ? <a key={l} href={h} className="hover:text-foreground">{l}</a> : <Link key={l} to={h} className="hover:text-foreground">{l}</Link>)}
        </nav>
        <div className="ml-auto hidden items-center gap-2 sm:flex">
          <Button asChild><Link to="/projects">Open notebook</Link></Button>
        </div>
        <button className="ml-auto grid size-10 place-items-center rounded-md hover:bg-muted sm:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <div className="border-t bg-white px-4 pb-4 pt-2 sm:hidden">
          {links.map(([l, h]) => <a key={l} href={h} onClick={() => setOpen(false)} className="block py-2.5 text-[15px]">{l}</a>)}
          <Button asChild className="mt-2 w-full"><Link to="/projects">Open notebook</Link></Button>
        </div>
      )}
    </header>
  )
}

function MiniTree() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-md bg-muted p-4 text-xs">
      <span className="rounded border bg-white px-2 py-1 font-medium">✓ Baseline 0.82</span>
      <span className="h-3 w-px bg-gray-300" />
      <div className="flex flex-wrap justify-center gap-2">
        <span className="rounded border bg-white px-2 py-1">✓ LR 0.1</span>
        <span className="rounded border-2 border-primary bg-white px-2 py-1 font-semibold">✓ LR 0.01 0.88</span>
        <span className="rounded border border-dashed bg-white px-2 py-1 text-muted-foreground">○ Planned</span>
      </div>
    </div>
  )
}

function MiniHeatmap() {
  const v = [[0.2, 0.35, 0.25], [0.55, 1, 0.7], [0.4, 0.5, 0.3]]
  return (
    <div className="grid grid-cols-3 gap-1.5 rounded-md bg-muted p-3">
      {v.flat().map((x, i) => (
        <motion.span key={i} className={cn('h-6 rounded', x === 1 && 'ring-2 ring-primary ring-offset-1')} style={{ background: `hsl(210 ${55 + x * 34}% ${88 - x * 56}%)` }}
          initial={{ opacity: 0, scale: 0.8 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.04 }} />
      ))}
    </div>
  )
}

function MiniParams() {
  return (
    <dl className="space-y-1.5 rounded-md bg-muted p-3 text-xs">
      <div className="flex justify-between"><dt>learning_rate</dt><dd className="text-muted-foreground">0.01 inherited</dd></div>
      <div className="flex justify-between"><dt>epochs</dt><dd className="font-semibold text-changed">80 changed</dd></div>
      <div className="flex justify-between"><dt>augment</dt><dd className="font-semibold text-primary">crop + flip new</dd></div>
    </dl>
  )
}

export default function Landing() {
  const features = [
    { icon: Workflow, title: 'Experiment tree', body: 'Every run grows from a parent. Status, best result and history stay visible as the tree grows.', visual: <MiniTree /> },
    { icon: Grid2x2, title: 'Grid search heatmap', body: 'Create every combination of hyperparameters and seeds at once, then spot the winner by color.', visual: <MiniHeatmap /> },
    { icon: GitFork, title: 'Parameter inheritance', body: 'A child run copies its parent settings. Only what you change or add is highlighted.', visual: <MiniParams /> },
  ]
  const small = [
    { icon: BarChart3, title: 'Compare side by side', body: 'Pick up to four runs and see which settings differ and which metric wins.' },
    { icon: Search, title: 'Search notes and results', body: 'Find runs by keyword, status, owner, metric threshold or parameter range.' },
    { icon: Bell, title: 'Plan before you train', body: 'Planned runs stay on the tree with an owner, so ideas are never forgotten.' },
  ]
  return (
    <div className="min-h-dvh bg-white">
      <a href="#how" className="block bg-muted px-4 py-2 text-center text-[13px] text-foreground/80 hover:text-foreground">
        Grid search heatmaps for long training runs. <b>See how it works</b> <ChevronRight className="inline size-3.5" />
      </a>
      <Nav />

      <main>
        <section className="container pb-16 pt-6 sm:pt-8 lg:pb-24">
          <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_360px] xl:items-center xl:gap-10">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="max-w-3xl">
            <span className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[13px]">For research labs and students <ChevronRight className="size-3.5" /></span>
            <h1 className="mt-4 text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-6xl lg:text-[68px]">One notebook for every experiment you run</h1>
            <Credits />
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Plan runs before you train, branch from the best result, and keep every parameter, seed and metric connected to the experiment that produced it.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button size="lg" asChild className="h-12 px-6"><Link to="/projects">Open the notebook</Link></Button>
            </div>
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.2 }} className="hidden xl:block">
            <ScienceHero />
          </motion.div>
          </div>

          <motion.div id="demo" className="mt-8 scroll-mt-24 sm:mt-10" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}>
            <React.Suspense fallback={<Skeleton className="aspect-[960/600] w-full rounded-xl" />}>
              <ProductDemo />
            </React.Suspense>
          </motion.div>
        </section>

        <section id="features" className="scroll-mt-20 bg-white">
          <div className="container py-16 sm:py-20">
            <motion.div {...reveal}>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Features</p>
              <h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">See how every run is related, not just how it scored</h2>
            </motion.div>
            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {features.map((f, i) => (
                <motion.article key={f.title} {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }} className="card flex flex-col gap-4 p-5">
                  <div className="flex items-center gap-3">
                    <span className="grid size-8 place-items-center rounded-md bg-primary-soft text-primary"><f.icon className="size-4" /></span>
                    <h3 className="font-semibold">{f.title}</h3>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                  <div className="mt-auto">{f.visual}</div>
                </motion.article>
              ))}
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {small.map((f) => (
                <motion.div key={f.title} {...reveal} className="flex gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary"><f.icon className="size-4" /></span>
                  <div><p className="text-sm font-semibold">{f.title}</p><p className="text-sm text-muted-foreground">{f.body}</p></div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className="scroll-mt-20">
          <div className="container py-16 sm:py-20">
            <motion.div {...reveal}>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">How it works</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">From idea to result in three steps</h2>
            </motion.div>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {[
                ['Plan', 'Add experiments as Planned nodes, assign them to a researcher, and set the parameters you want to try.'],
                ['Run', 'Mark runs In progress, record results when they finish, and pause or abandon the ones that go wrong.'],
                ['Compare and branch', 'Compare the best runs, then branch from the winner with its settings already filled in.'],
              ].map(([t, b], i) => (
                <motion.li key={t} {...reveal} transition={{ ...reveal.transition, delay: i * 0.1 }} className="border-t-2 border-primary pt-4">
                  <p className="text-xs font-semibold text-primary">Step {i + 1}</p>
                  <p className="mt-1 text-lg font-semibold">{t}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{b}</p>
                </motion.li>
              ))}
            </ol>
          </div>
        </section>

        <section id="storage" className="scroll-mt-20 border-y bg-muted/50">
          <div className="container grid items-center gap-8 py-16 md:grid-cols-2">
            <motion.div {...reveal}>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Storage</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight">Every experiment is a plain file you own</h2>
              <p className="mt-3 text-muted-foreground">One folder per project. Each run is saved as a <code className="rounded bg-white px-1 text-sm">.json</code> file, with a readable <code className="rounded bg-white px-1 text-sm">.md</code> copy beside it. Export a branch or the whole tree any time as Markdown, JSON or CSV.</p>
            </motion.div>
            <motion.div {...reveal} className="min-w-0"><ExportPreview /></motion.div>
          </div>
        </section>

        <section className="container py-16 sm:py-20">
          <motion.div {...reveal} className="flex flex-col gap-6 rounded-2xl bg-primary px-6 py-10 text-white sm:px-10 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="max-w-lg text-2xl font-semibold tracking-tight sm:text-3xl">Start your next experiment with its history attached</h2>
              <p className="mt-2 text-white/80">No sign-up needed. Bring your existing runs as Markdown and keep working the way you do.</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button size="lg" asChild className="bg-white text-primary hover:bg-white/90"><Link to="/projects">Open the notebook</Link></Button>
            </div>
          </motion.div>
        </section>
      </main>

      <footer className="border-t">
        <div className="container flex flex-col gap-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4"><Logo /><span>Experiment Notebook</span></div>
          <div className="flex gap-5"><a href="/docs" className="hover:text-foreground">Docs</a><a href="#storage" className="hover:text-foreground">Data policy</a><a href="mailto:" className="hover:text-foreground">Contact</a></div>
        </div>
      </footer>
    </div>
  )
}
