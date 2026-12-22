import * as React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Info } from 'lucide-react'
import { Nav } from '@/pages/Landing'
import { STATUS, STATUS_ORDER } from '@/lib/status'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/* Building blocks                                                    */
/* ------------------------------------------------------------------ */

function Shot({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  return (
    <figure className="my-5">
      <a href={src} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border bg-muted shadow-sm transition-shadow hover:shadow-md">
        <img src={src} alt={alt} loading="lazy" decoding="async" width={800} height={499} className="h-auto w-full" />
      </a>
      {caption && <figcaption className="mt-2 text-center text-xs text-muted-foreground">{caption}</figcaption>}
    </figure>
  )
}

function Steps({ children }: { children: React.ReactNode }) {
  return <ol className="my-4 space-y-2.5 [counter-reset:step]">{children}</ol>
}
function Step({ children }: { children: React.ReactNode }) {
  return (
    <li className="relative pl-9 text-[15px] leading-relaxed [counter-increment:step] before:absolute before:left-0 before:top-0.5 before:grid before:size-6 before:place-items-center before:rounded-full before:bg-primary-soft before:text-xs before:font-semibold before:text-primary before:content-[counter(step)]">
      {children}
    </li>
  )
}

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-4 flex gap-2.5 rounded-lg bg-primary-soft p-3.5 text-sm text-primary">
      <Info className="mt-0.5 size-4 shrink-0" />
      <div className="leading-relaxed">{children}</div>
    </div>
  )
}

function K({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border bg-card px-1.5 py-0.5 text-[12px] font-medium">{children}</kbd>
}

function UI({ children }: { children: React.ReactNode }) {
  return <b className="font-semibold text-foreground">{children}</b>
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-b py-10 first:pt-0 last:border-b-0">
      <h2 className="text-2xl font-semibold tracking-tight">
        <a href={`#${id}`} className="hover:underline">{title}</a>
      </h2>
      <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-foreground/85">{children}</div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Content                                                            */
/* ------------------------------------------------------------------ */

const TOC = [
  { id: 'start', title: 'Getting started' },
  { id: 'projects', title: 'Projects' },
  { id: 'overview', title: 'Project overview' },
  { id: 'plan', title: 'Plan an experiment' },
  { id: 'status', title: 'Statuses and rules' },
  { id: 'tree', title: 'Experiment tree' },
  { id: 'detail', title: 'Experiment page' },
  { id: 'branch', title: 'Branch an experiment' },
  { id: 'graph', title: 'Connection graph' },
  { id: 'table', title: 'Table view' },
  { id: 'grid', title: 'Grid search' },
  { id: 'compare', title: 'Compare experiments' },
  { id: 'search', title: 'Search' },
  { id: 'export', title: 'Download and files' },
  { id: 'appearance', title: 'Appearance' },
]

const STATUS_HELP: Record<string, string> = {
  PLANNED: 'Written down before training. Parameters can still change.',
  IN_PROGRESS: 'Training now. You can save interim metrics while it runs.',
  COMPLETED: 'Finished with results. Only the completion date is locked; everything else can still be edited.',
  PAUSED: 'Stopped for now; can be resumed later.',
  ABANDONED: 'Stopped for good, for example loss became NaN. Notes stay for reference.',
}

function useActiveSection(ids: string[]) {
  const [active, setActive] = React.useState(ids[0])
  React.useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      // The current section is the last one whose heading has passed just under the sticky header.
      let current = ids[0]
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= 120) current = id
      }
      // At the very bottom, the last section counts even if it is short.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = ids[ids.length - 1]
      setActive(current)
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf) }
  }, [ids])
  return active
}

export default function Docs() {
  const ids = React.useMemo(() => TOC.map((t) => t.id), [])
  const active = useActiveSection(ids)

  const { hash } = useLocation()

  React.useEffect(() => {
    document.title = 'Docs · Group 4 - Experiment Notebook'
    return () => { document.title = 'Group 4 - Experiment Notebook' }
  }, [])

  // Jump to the section in the address (e.g. /docs#grid), also when it changes on this page.
  React.useEffect(() => {
    if (!hash) return
    const t = window.setTimeout(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView(), 0)
    return () => window.clearTimeout(t)
  }, [hash])

  return (
    <div className="min-h-dvh bg-background">
      <Nav />
      <div className="container grid grid-cols-[minmax(0,1fr)] gap-8 py-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10 lg:py-12">
        {/* Contents */}
        <aside className="min-w-0 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto scrollbar-thin">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">On this page</p>
          <nav aria-label="Docs contents" className="-mx-1 flex gap-1.5 overflow-x-auto pb-2 lg:mx-0 lg:block lg:space-y-0.5 lg:overflow-visible lg:pb-0">
            {TOC.map((t) => (
              <a
                key={t.id}
                href={`#${t.id}`}
                className={cn(
                  'block shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm text-foreground/75 hover:text-foreground lg:rounded-md lg:border-0 lg:px-2.5',
                  active === t.id && 'border-primary bg-primary-soft font-medium text-primary hover:text-primary',
                )}
              >
                {t.title}
              </a>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 max-w-3xl">
          <header className="mb-10">
            <p className="text-sm font-semibold text-primary">Docs</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">How to use Experiment Notebook</h1>
            <p className="mt-3 text-lg text-muted-foreground">
              A step-by-step guide: plan runs before you train, record what happened, branch from the best result, and compare everything in one place.
            </p>
          </header>

          <Section id="start" title="Getting started">
            <p>Experiment Notebook keeps every training run of a research project in one tree. Each run remembers its parameters, seed, software version, metrics and notes, and which run it came from.</p>
            <Steps>
              <Step>Open <Link to="/projects" className="font-medium text-primary hover:underline">My Experiments</Link>. There is no sign-up or login: everyone with the link works in the same shared notebook.</Step>
              <Step>Create a project, then plan your first experiment in it. That first run is the <UI>root</UI> (baseline) of the tree.</Step>
            </Steps>
            <Tip>Works on phones too. On small screens the project menu opens from the <UI>☰</UI> button and the main sections sit in a bar at the bottom.</Tip>
          </Section>

          <Section id="projects" title="Projects">
            <p>A project groups the experiments of one research question, for example "Helmet detection with YOLOv8". Each card shows the cover image, deadline, progress bar, best result and how many runs are running or planned.</p>
            <Shot src="/docs/projects.jpg" alt="My Experiments page with project cards" caption="My Experiments: click a card to open the project." />
            <Steps>
              <Step>Click <UI>+ New project</UI>.</Step>
              <Step>Optionally upload a <UI>cover image</UI> (PNG, JPEG, WebP or GIF, up to 5 MB). Without one, a coloured pattern is shown.</Step>
              <Step>Enter the <UI>project name</UI>, a short description, the <UI>due date</UI> and an accent colour, then click <UI>Create project</UI>.</Step>
            </Steps>
            <Shot src="/docs/new-project.jpg" alt="New project dialog with cover image upload" caption="The New project dialog." />
            <p>To rename, change the cover or delete a project, hover its card and click the <UI>pencil</UI> button (Edit project). Deleting asks for confirmation and removes all of its experiments.</p>
          </Section>

          <Section id="overview" title="Project overview">
            <p>Opening a project shows its <UI>Overview</UI>: totals, how many runs are completed, what is running right now, and the best result so far.</p>
            <Shot src="/docs/overview.jpg" alt="Project overview with stats, progress and charts" caption="Overview: progress per researcher, running runs and charts." />
            <ul className="list-disc space-y-1.5 pl-5">
              <li><UI>Project progress</UI> splits runs by status and by researcher.</li>
              <li><UI>Running</UI> lists runs in progress or paused, with their progress and interim result.</li>
              <li><UI>Accuracy over time</UI> plots each completed run and the best-so-far line.</li>
              <li><UI>Metric comparison</UI> puts accuracy, AUC and F1 of each run side by side.</li>
            </ul>
          </Section>

          <Section id="plan" title="Plan an experiment">
            <p>Write the experiment down <i>before</i> you train, so you always know why a run exists.</p>
            <Steps>
              <Step>Go to <UI>Experiments</UI> and click <UI>+ New experiment</UI>.</Step>
              <Step>Fill in the title, who it is assigned to, the <UI>random seed</UI>, software version and algorithm.</Step>
              <Step>Add each <UI>parameter</UI> as a name and value, for example <code>learning_rate = 0.01</code>.</Step>
              <Step>Write the plan in <UI>Plan / notes</UI>: what you want to test and what you expect.</Step>
              <Step>Click <UI>Create experiment</UI>. It appears in the tree as <UI>Planned</UI>.</Step>
            </Steps>
            <Shot src="/docs/new-experiment.jpg" alt="New experiment dialog" caption="A new experiment always starts as Planned." />
          </Section>

          <Section id="status" title="Statuses and rules">
            <p>Every experiment has one status. Change it with the status button on the experiment page.</p>
            <div className="overflow-hidden rounded-lg border">
              {STATUS_ORDER.map((k) => {
                const s = STATUS[k]
                const Icon = s.icon
                return (
                  <div key={k} className="flex items-start gap-3 border-b px-4 py-3 last:border-b-0">
                    <span className="inline-flex w-28 shrink-0 items-center gap-1.5 text-sm font-semibold" style={{ color: s.color }}>
                      <Icon className="size-4" /> {s.label}
                    </span>
                    <span className="text-sm text-muted-foreground">{STATUS_HELP[k]}</span>
                  </div>
                )
              })}
            </div>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>A run marked <UI>Completed</UI> without any results becomes <UI>Abandoned</UI> automatically.</li>
              <li>Completed runs can still be edited, for example to fix a typo or add a table. Only the completion date is locked. To try new parameter values, branch it so each result stays tied to its settings.</li>
              <li>While a run is <UI>In progress</UI> or <UI>Paused</UI>, tick <UI>Interim values</UI> to save results so far. They show with an asterisk, e.g. <code>0.86*</code>.</li>
            </ul>
          </Section>

          <Section id="tree" title="Experiment tree">
            <p>The tree shows how runs grew from the baseline. Each card shows the status, code, title and the chosen metric; the best run gets a <UI>Best</UI> label.</p>
            <Shot src="/docs/tree.jpg" alt="Experiment tree view" caption="The tree: running runs glow orange and the edge into them moves." />
            <ul className="list-disc space-y-1.5 pl-5">
              <li><UI>Click a card</UI> to see its details beside the tree; the path from the baseline lights up.</li>
              <li>Use <UI>−</UI>, <UI>+</UI> and <UI>Fit</UI> to zoom, or scroll and drag the canvas.</li>
              <li>Change the <UI>Metric</UI> shown on the cards, or filter by <UI>Status</UI>.</li>
              <li>Runs in progress have a moving border and a striped progress bar.</li>
            </ul>
          </Section>

          <Section id="detail" title="Experiment page">
            <p>Open an experiment to see and edit everything about it.</p>
            <Shot src="/docs/detail.jpg" alt="Experiment detail page" caption="An experiment page with metadata, metrics and actions." />
            <ul className="list-disc space-y-1.5 pl-5">
              <li><UI>Metadata</UI>: seed, software version, algorithm, owner and dates.</li>
              <li><UI>Parameters</UI>: the values used for this run.</li>
              <li><UI>Results: metrics</UI>: accuracy, F1, AUC, loss, or add your own with <UI>+ Metric</UI>.</li>
              <li><UI>Free tables</UI>: extra results such as per-class scores or timings.</li>
              <li><UI>Notes</UI> and <UI>attachments</UI>: what happened, logs and files.</li>
              <li><UI>Branches from this run</UI>: the runs that came from it.</li>
              <li>The <UI>⋯</UI> menu has <UI>Move to</UI> another parent and delete.</li>
            </ul>
          </Section>

          <Section id="branch" title="Branch an experiment">
            <p>Branching is how you try one change at a time. The new run copies the parent's parameters and remembers where it came from.</p>
            <Steps>
              <Step>Open the run you want to build on, usually the best one.</Step>
              <Step>Click <UI>Branch experiment</UI>.</Step>
              <Step>Change only what you want to test, for example <code>batch_size</code> from 32 to 64, and describe why in the notes.</Step>
              <Step>Create it. It appears under its parent in the tree as Planned.</Step>
            </Steps>
            <Tip><UI>Branch experiment</UI> in the project menu starts from the current best run.</Tip>
          </Section>

          <Section id="graph" title="Connection graph">
            <p>The graph view helps you spot clusters of related runs. Solid lines go from parent to child; dashed lines join runs with mostly the same parameters, even across branches. Bigger dots have more links and a higher score.</p>
            <Shot src="/docs/graph.jpg" alt="Connection graph view" caption="Drag nodes, scroll to zoom, hover to light up neighbours." />
            <p>Open the <UI>sliders</UI> button in the corner to turn similar-parameter links and labels on or off and tune the forces.</p>
          </Section>

          <Section id="table" title="Table view">
            <p>The table lists every run with its parameters and metrics, handy for sorting and exporting.</p>
            <Shot src="/docs/table.jpg" alt="Table view of experiments" caption="Tick up to 4 rows, then Compare selected." />
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Sort with <UI>Sort by</UI> and filter with <UI>Status</UI>.</li>
              <li>Tick rows and click <UI>Compare selected</UI>.</li>
              <li><UI>Export CSV</UI> downloads the table for Excel or Python.</li>
            </ul>
          </Section>

          <Section id="grid" title="Grid search">
            <p>Grid search plans every combination of several parameter values at once. Each combination becomes a child of the run you start from.</p>
            <Shot src="/docs/grid.jpg" alt="Grid search page with parameter grid and result heatmap" caption="Left: set up the grid. Right: watch results fill in." />
            <Steps>
              <Step>Open a run and click <UI>Grid search</UI>.</Step>
              <Step>Add values for each parameter, e.g. learning rate 0.1, 0.01, 0.001 and batch size 16, 32, 64.</Step>
              <Step>Choose who runs them and how many seeds to repeat, then click <UI>Create runs</UI> (here 3 × 3 = 9).</Step>
              <Step>As runs finish, the heatmap on the right darkens with better results. A thick border marks the best one; click a cell to open that run.</Step>
            </Steps>
          </Section>

          <Section id="compare" title="Compare experiments">
            <p>Put 2 to 4 runs side by side to see exactly what changed and how it affected the results.</p>
            <Shot src="/docs/compare.jpg" alt="Compare experiments page" caption="Rows that differ are highlighted." />
            <Steps>
              <Step>Open <UI>Compare</UI> and pick the runs at the top (planned and abandoned runs have no results yet).</Step>
              <Step>Tick <UI>Only show settings that differ</UI> to hide what is the same.</Step>
              <Step>Use <UI>Export comparison</UI> to save it.</Step>
            </Steps>
          </Section>

          <Section id="search" title="Search">
            <p>Search looks through titles, notes and text attachments of every experiment in the project.</p>
            <Shot src="/docs/search.jpg" alt="Search page with filters" caption="Filter by status, owner, date, metric or parameter." />
            <p>Press <K>⌘ K</K> (Mac) or <K>Ctrl K</K> (Windows) anywhere in a project to jump to the search box.</p>
          </Section>

          <Section id="export" title="Download and files">
            <ul className="list-disc space-y-1.5 pl-5">
              <li><UI>Download branch</UI> on an experiment page saves that run and everything under it as <UI>Markdown</UI>, <UI>JSON</UI> or <UI>CSV</UI>.</li>
              <li>The download button next to <UI>Grid search</UI> on the Experiments page exports the whole project.</li>
              <li>Every project is also kept as a folder on the server with one JSON file and one Markdown file per experiment, so your data is never locked in.</li>
            </ul>
          </Section>

          <Section id="appearance" title="Appearance">
            <p>Open <UI>Settings</UI> (the gear icon, or the link in the top bar).</p>
            <Shot src="/docs/appearance.jpg" alt="Appearance settings" caption="Theme colour, light or dark mode, and high contrast." />
            <ul className="list-disc space-y-1.5 pl-5">
              <li><UI>Theme color</UI>: the colour of buttons, links and highlights.</li>
              <li><UI>Color mode</UI>: Light, Dark, or Auto to follow your device.</li>
              <li><UI>High contrast mode</UI>: stronger text and borders.</li>
            </ul>
            <p>These are saved on the device you use.</p>
          </Section>

          <div className="mt-6 rounded-xl border bg-card p-6 text-center">
            <p className="text-lg font-semibold">Ready to plan your first run?</p>
            <div className="mt-4 flex justify-center">
              <Link to="/projects" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">Open the notebook</Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
