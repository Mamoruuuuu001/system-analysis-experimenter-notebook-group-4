import * as React from 'react'
import { Navigate, createBrowserRouter, isRouteErrorResponse, useParams, useRouteError } from 'react-router-dom'
import { AppShell } from '@/layouts/AppShell'
import { TopShell } from '@/layouts/TopShell'
import { LoadingState } from '@/components/ui/spinner'
import Landing from '@/pages/Landing'

/**
 * After a deploy, a tab opened earlier may ask for a page file that has a new name now.
 * Reload once to pick up the new version; the flag stops a reload loop.
 */
const RELOAD_KEY = 'en-chunk-reload'
function isChunkError(e: unknown) {
  const m = String((e as Error)?.message ?? e)
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported|Loading chunk|ChunkLoadError/i.test(m)
}
function reloadOnce() {
  if (sessionStorage.getItem(RELOAD_KEY)) return false
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  window.location.reload()
  return true
}
function lazyPage<T extends React.ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return React.lazy(() =>
    load().then(
      (m) => { if (m?.default) sessionStorage.removeItem(RELOAD_KEY); return m },
      (e) => { if (isChunkError(e) && reloadOnce()) return new Promise<never>(() => {}); throw e },
    ),
  )
}

function RouteError() {
  const err = useRouteError()
  const chunk = isChunkError(err)
  const title = chunk ? 'A new version is available' : isRouteErrorResponse(err) ? `${err.status} ${err.statusText}` : 'Something went wrong'
  const body = chunk
    ? 'The notebook was updated while this page was open. Reload to continue.'
    : 'This page could not be shown. Try reloading; if it keeps happening, go back to your experiments.'
  return (
    <div className="grid min-h-[60vh] place-items-center p-6">
      <div className="max-w-sm text-center">
        <h1 className="text-lg font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{body}</p>
        <div className="mt-5 flex justify-center gap-2">
          <button className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" onClick={() => { sessionStorage.removeItem(RELOAD_KEY); window.location.reload() }}>Reload</button>
          <a href="/projects" className="rounded-md border px-4 py-2 text-sm font-medium">My Experiments</a>
        </div>
      </div>
    </div>
  )
}

const Projects = lazyPage(() => import('@/pages/Projects'))
const Settings = lazyPage(() => import('@/pages/Settings'))
const Overview = lazyPage(() => import('@/pages/Overview'))
const Experiments = lazyPage(() => import('@/pages/Experiments'))
const ExperimentDetail = lazyPage(() => import('@/pages/ExperimentDetail'))
const GridSearch = lazyPage(() => import('@/pages/GridSearch'))
const Compare = lazyPage(() => import('@/pages/Compare'))
const Search = lazyPage(() => import('@/pages/Search'))
const Docs = lazyPage(() => import('@/pages/Docs'))

const page = (el: React.ReactNode) => (
  <React.Suspense fallback={<LoadingState className="h-[60vh]" />}>{el}</React.Suspense>
)

function ProjectIndex() {
  return <Navigate to={`/p/${useParams().projectId}/overview`} replace />
}

function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div><p className="text-5xl font-semibold text-primary">404</p><p className="mt-2 text-muted-foreground">This page does not exist.</p><a href="/" className="mt-4 inline-block text-primary underline">Go home</a></div>
    </div>
  )
}

export const router = createBrowserRouter([
  {
  errorElement: <RouteError />,
  children: [
  { path: '/', element: <Landing /> },
  { path: '/docs', element: page(<Docs />) },
  // There is no login: old sign-in and demo links open the shared notebook.
  ...['/login', '/register', '/demo', '/demo/open', '/demo/projects'].map((path) => ({ path, element: <Navigate to="/projects" replace /> })),
      {
        element: <TopShell />,
        children: [
          { path: '/projects', element: page(<Projects />) },
          { path: '/settings', element: page(<Settings />) },
        ],
      },
      {
        path: '/p/:projectId',
        element: <AppShell />,
        children: [
          { index: true, element: <ProjectIndex /> },
          { path: 'overview', element: page(<Overview />) },
          { path: 'experiments', element: page(<Experiments />) },
          { path: 'experiments/:expId', element: page(<ExperimentDetail />) },
          { path: 'grid', element: page(<GridSearch />) },
          { path: 'grid/:expId', element: page(<GridSearch />) },
          { path: 'compare', element: page(<Compare />) },
          { path: 'search', element: page(<Search />) },
        ],
      },
  { path: '*', element: <NotFound /> },
  ],
  },
])
