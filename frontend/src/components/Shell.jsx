import { NavLink, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { LayoutGrid, Satellite, Video, ShieldHalf } from 'lucide-react'
import { useMission } from '../context/MissionContext'
import { StatusDot } from './ui'
import LiveClock from './LiveClock'

export const NAV = [
  { to: '/',          icon: LayoutGrid, label: 'Overview',  hint: 'Mission status' },
  { to: '/satellite', icon: Satellite,  label: 'Satellite', hint: 'Change detection' },
  { to: '/video',     icon: Video,      label: 'Video',     hint: 'Tactical analytics' },
]

function useActivity() {
  const { sat, vid } = useMission()
  return {
    '/satellite': sat.status === 'running',
    '/video': vid.status === 'uploading' || vid.status === 'processing',
  }
}

function Brand({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <span className="relative grid size-9 shrink-0 place-items-center rounded-xl border border-accent/30 bg-accent/10">
        <ShieldHalf className="size-[18px] text-accent" />
        <span className="absolute -right-0.5 -top-0.5"><StatusDot tone="accent" pulse size="size-2" /></span>
      </span>
      {!compact && (
        <div className="leading-tight">
          <p className="text-[15px] font-semibold tracking-tight text-ink">IBS·IDS</p>
          <p className="text-[11px] text-faint">Border surveillance</p>
        </div>
      )}
    </div>
  )
}

function BackendStatus({ compact = false }) {
  const { backend } = useMission()
  const map = {
    online:   { tone: 'ok',     label: 'Backend online' },
    offline:  { tone: 'danger', label: 'Backend offline' },
    checking: { tone: 'warn',   label: 'Connecting…' },
  }[backend]
  return (
    <span className="inline-flex items-center gap-2 text-xs text-muted" title={map.label} aria-live="polite">
      <StatusDot tone={map.tone} pulse={backend !== 'offline'} />
      {!compact && map.label}
    </span>
  )
}

/** Desktop sidebar (lg+) and icon rail (md). Hidden on mobile. */
export function Sidebar() {
  const busy = useActivity()
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[76px] flex-col border-r border-line/[0.06] bg-surface/60 backdrop-blur-xl md:flex lg:w-[248px]">
      <div className="flex h-16 items-center justify-center px-5 lg:justify-start">
        <span className="lg:hidden"><Brand compact /></span>
        <span className="hidden lg:block"><Brand /></span>
      </div>

      <p className="eyebrow mb-2 mt-4 hidden px-6 lg:block">Modules</p>
      <nav className="flex flex-col gap-1 px-3" aria-label="Main">
        {NAV.map(({ to, icon: Icon, label, hint }) => (
          <NavLink key={to} to={to} end={to === '/'} title={label}
            className={({ isActive }) =>
              `group relative flex items-center justify-center gap-3 rounded-xl px-3 py-2.5 transition-colors lg:justify-start ${
                isActive ? 'text-ink' : 'text-muted hover:bg-line/[0.04] hover:text-ink'}`}>
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span layoutId="nav-pill"
                    className="absolute inset-0 rounded-xl border border-line/[0.08] bg-raised"
                    transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
                )}
                <Icon className={`relative size-[18px] shrink-0 ${isActive ? 'text-accent' : ''}`} />
                <span className="relative hidden min-w-0 flex-1 lg:block">
                  <span className="block text-sm font-medium leading-tight">{label}</span>
                  <span className="block truncate text-[11px] text-faint">{hint}</span>
                </span>
                {busy[to] && (
                  <span className="absolute right-2 top-2 lg:relative lg:right-auto lg:top-auto">
                    <StatusDot tone="accent" pulse size="size-1.5" />
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto hidden p-4 lg:block">
        <div className="rounded-2xl border border-line/[0.06] bg-raised/60 p-4">
          <p className="eyebrow mb-3">Pipeline</p>
          <ul className="space-y-2 text-xs">
            {[['Detector', 'YOLOv8n'], ['Tracker', 'ByteTrack'], ['Change', 'ORB · SSIM']].map(([k, v]) => (
              <li key={k} className="flex justify-between gap-2">
                <span className="text-faint">{k}</span>
                <span className="font-mono text-muted">{v}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex justify-center p-4 lg:hidden"><BackendStatus compact /></div>
    </aside>
  )
}

export function TopBar() {
  const { pathname } = useLocation()
  const current = NAV.find(n => n.to === pathname) || NAV[0]
  return (
    <header className="sticky top-0 z-30 border-b border-line/[0.06] bg-bg/75 backdrop-blur-xl"
            style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:px-10">
        <div className="flex min-w-0 items-center gap-3">
          <span className="md:hidden"><Brand compact /></span>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
            <span className="hidden text-faint sm:inline">Command center</span>
            <span className="hidden text-faint/60 sm:inline">/</span>
            <span className="truncate font-medium text-ink">{current.label}</span>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden md:inline-flex"><BackendStatus /></span>
          <span className="md:hidden"><BackendStatus compact /></span>
          <span className="hidden h-5 w-px bg-line/10 sm:block" />
          <LiveClock />
        </div>
      </div>
    </header>
  )
}

/** Bottom tab bar on phones. */
export function MobileNav() {
  const busy = useActivity()
  return (
    <nav aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/[0.08] bg-surface/85 backdrop-blur-xl md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="grid grid-cols-3">
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink key={to} to={to} end={to === '/'}
            className={({ isActive }) => `relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${isActive ? 'text-accent' : 'text-muted'}`}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="tab-bar" className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-accent" />}
                <span className="relative">
                  <Icon className="size-5" />
                  {busy[to] && <span className="absolute -right-1 -top-1"><StatusDot tone="accent" pulse size="size-1.5" /></span>}
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
