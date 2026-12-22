import { Link, NavLink, Outlet } from 'react-router-dom'
import { Logo } from '@/components/common'
import { cn } from '@/lib/utils'

/** Header-only shell for pages outside a project (My Experiments, Settings). */
export function TopShell() {
  const home = '/projects'
  const link = ({ isActive }: { isActive: boolean }) => cn('whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm hover:bg-muted', isActive ? 'font-semibold' : 'text-foreground/75')
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-14 sm:h-[4.5rem] max-w-[1440px] items-center gap-2 px-3 sm:gap-4 sm:px-6">
          <Logo to={home} compact />
          <span className="hidden h-6 w-px bg-border lg:block" />
          <Link to={home} className="hidden whitespace-nowrap text-sm font-semibold text-primary lg:block">Experiment Notebook</Link>
          <nav className="ml-3 hidden items-center gap-0.5 sm:flex">
            <NavLink to={home} className={link}>My Experiments</NavLink>
            <NavLink to="/docs" className={link}>Docs</NavLink>
            <NavLink to="/settings" className={link}>Settings</NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-3 py-5 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  )
}
