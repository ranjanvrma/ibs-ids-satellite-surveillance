import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Play, Loader2, Satellite as SatIcon, ScanLine, Images, Layers3, SplitSquareHorizontal,
  Percent, Shapes, ShieldCheck, Timer, RotateCcw, MapPin,
} from 'lucide-react'
import { useMission } from '../context/MissionContext'
import { BASE } from '../api'
import { Tile, TileHeader, Stat, PageHeader, Notice, Stepper, Chip, Progress, Skeleton } from '../components/ui'
import SectorPicker from '../components/SectorPicker'
import CompareSlider, { SmartImage } from '../components/CompareSlider'
import { satelliteVerdict, formatMs, TONE } from '../lib/risk'

const STAGES = ['ORB alignment', 'CLAHE + SSIM', 'Adaptive threshold', 'Edge refinement', 'Contour scoring']

const VIEWS = [
  { id: 'compare', label: 'Compare', icon: SplitSquareHorizontal },
  { id: 'change',  label: 'Change map', icon: Layers3 },
  { id: 'grid',    label: 'All', icon: Images },
]

function Tabs({ value, onChange, disabled }) {
  return (
    <div role="tablist" className="inline-flex rounded-xl border border-line/[0.08] bg-raised/60 p-1">
      {VIEWS.map(v => {
        const isOff = disabled.includes(v.id)
        return (
          <button key={v.id} role="tab" aria-selected={value === v.id} disabled={isOff}
            onClick={() => onChange(v.id)}
            className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-30 sm:px-3 ${
              value === v.id ? 'text-ink' : 'text-muted hover:text-ink'}`}>
            {value === v.id && <motion.span layoutId="sat-tab" className="absolute inset-0 rounded-lg bg-surface shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
            <v.icon className="relative size-3.5" />
            <span className="relative hidden sm:inline">{v.label}</span>
          </button>
        )
      })}
    </div>
  )
}

function ScanOverlay() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
      <div className="absolute inset-0 bg-bg/40" />
      <motion.div
        className="absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-accent/25 to-transparent"
        initial={{ top: '-25%' }} animate={{ top: '100%' }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
      />
      <div className="grid-bg absolute inset-0 opacity-60" />
      <div className="absolute inset-x-0 bottom-4 flex justify-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-bg/80 px-3 py-1.5 text-xs text-accent backdrop-blur">
          <Loader2 className="size-3.5 animate-spin" /> Analysing imagery
        </span>
      </div>
    </div>
  )
}

function EmptyImagery() {
  return (
    <div className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-2xl border border-dashed border-line/10">
      <div className="grid-bg absolute inset-0" />
      <div className="relative max-w-xs px-6 text-center">
        <span className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl border border-accent/25 bg-accent/10">
          <MapPin className="size-5 text-accent" />
        </span>
        <p className="text-sm font-medium text-ink">Choose a sector to preview</p>
        <p className="mt-1 text-xs text-muted">Baseline and current imagery appear here. Drag to compare before running the sweep.</p>
      </div>
    </div>
  )
}

function Legend() {
  const items = [
    { c: 'bg-danger', label: 'Major', d: '> 8,000 px²' },
    { c: 'bg-alert',  label: 'Moderate', d: '2,000–8,000 px²' },
    { c: 'bg-warn',   label: 'Minor', d: '400–2,000 px²' },
  ]
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
      {items.map(i => (
        <li key={i.label} className="flex items-center gap-2">
          <span className={`size-2.5 rounded-sm ${i.c}`} />
          <span className="text-ink">{i.label}</span>
          <span className="font-mono text-faint">{i.d}</span>
        </li>
      ))}
    </ul>
  )
}

export default function SatellitePage() {
  const { maps, mapsState, loadMaps, sector, setSector, sat, runSatellite, backend } = useMission()
  const [view, setView] = useState('compare')
  const [dismissed, setDismissed] = useState(null)

  const running   = sat.status === 'running'
  const hasResult = sat.status === 'done' && sat.sector === sector
  const result    = hasResult ? sat.result : null
  const verdict   = satelliteVerdict(result)
  const diffUrl   = result?.diff_image_url ? `${BASE}${result.diff_image_url}?t=${sat.at?.getTime()}` : null

  const step = !sector ? 0 : hasResult ? 2 : 1
  const im1 = sector ? `${BASE}/data/satellite/im1/${encodeURIComponent(sector)}` : null
  const im2 = sector ? `${BASE}/data/satellite/im2/${encodeURIComponent(sector)}` : null

  const choose = m => { setSector(m); setView('compare') }
  const run = async () => { await runSatellite(sector) }
  const activeView = view === 'change' && !diffUrl ? 'compare' : view

  return (
    <>
      <PageHeader
        eyebrow="Module 01 · Strategic layer"
        title="Satellite change detection"
        desc="Align a baseline and current image of the same sector, then highlight new structures, cleared land and roads."
        right={<Stepper steps={['Select sector', 'Preview', 'Review']} current={step} />}
      />

      <AnimatePresence>
        {mapsState === 'error' && (
          <Notice title="Can't load sector list" action={<button className="btn btn-ghost py-1.5 text-xs" onClick={loadMaps}><RotateCcw className="size-3.5" />Retry</button>}>
            {backend === 'offline' ? `The backend at ${BASE} isn't reachable. Start it and this will retry automatically.` : 'The server returned an error.'}
          </Notice>
        )}
        {sat.status === 'error' && dismissed !== sat.error && (
          <Notice title="Sweep failed" onClose={() => setDismissed(sat.error)}>{sat.error}</Notice>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 xl:grid-cols-6">
        {/* Controls */}
        {/* On phones this wrapper dissolves (contents) so the imagery can sit right after the picker. */}
        <div className="contents xl:col-span-2 xl:flex xl:min-w-0 xl:flex-col xl:gap-4">
          <Tile i={0} className="order-1 overflow-visible">
            <TileHeader icon={SatIcon} title="Sector" hint="Paired images from im1/ and im2/" tone="accent" />
            <SectorPicker maps={maps} value={sector} onChange={choose} loading={mapsState === 'loading'} disabled={running || mapsState !== 'ready'} />
            <button onClick={run} disabled={!sector || running || backend === 'offline'} className="btn btn-primary mt-4 w-full py-3">
              {running ? <><Loader2 className="size-4 animate-spin" /> Sweeping {sat.sector}</>
                : hasResult ? <><RotateCcw className="size-4" /> Run again</>
                : <><Play className="size-4 fill-current" /> Run sweep</>}
            </button>
            {!sector && mapsState === 'ready' && <p className="mt-2 text-center text-xs text-faint">Pick a sector to enable the sweep</p>}
          </Tile>

          {/* Results — sits beside the imagery on desktop */}
          <AnimatePresence>
            {(running || hasResult) && (
              <motion.section
                aria-label="Sweep results" aria-busy={running} style={{ order: 3 }}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-2"
              >
                <Stat i={0} loading={running} label="Similarity" icon={Percent}
                  value={result ? result.similarity_score * 100 : 0} decimals={1} suffix="%"
                  sub="SSIM match" />
                <Stat i={1} loading={running} label="Changes" icon={Shapes}
                  value={result?.changes_detected ?? 0} tone={verdict?.tone}
                  sub="Areas over 400 px²" />
                <Tile i={2} className="flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between gap-2"><span className="eyebrow">Verdict</span><ShieldCheck className="size-4 text-faint" /></div>
                  {running ? <div className="space-y-2"><Skeleton className="h-7 w-32" /><Skeleton className="h-3 w-24" /></div> : (
                    <div>
                      <p className={`text-xl font-semibold leading-tight ${TONE[verdict.tone].text}`}>{verdict.label}</p>
                      <p className="mt-2 text-xs text-muted">Feeds × 1.5 into video risk{result.changes_detected === 0 && result.similarity_score >= 0.85 ? ' — not applied' : ''}</p>
                    </div>
                  )}
                </Tile>
                <Tile i={3} className="flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between gap-2"><span className="eyebrow">Processing</span><Timer className="size-4 text-faint" /></div>
                  {running ? <div className="space-y-2"><Skeleton className="h-7 w-20" /><Skeleton className="h-3 w-28" /></div> : (
                    <div>
                      <p className="stat-num text-ink">{formatMs(sat.ms)}</p>
                      <p className="mt-2 text-xs text-muted">Round trip</p>
                    </div>
                  )}
                </Tile>
              </motion.section>
            )}
          </AnimatePresence>
          <Tile i={1} className="order-4">
            <TileHeader icon={ScanLine} title="Pipeline" hint={running ? 'Running on the server…' : 'What the sweep does'} />
            {running && <div className="mb-4"><Progress /></div>}
            <ol className="space-y-2.5">
              {STAGES.map((s, i) => (
                <li key={s} className="flex items-center gap-3 text-sm">
                  <span className={`grid size-5 shrink-0 place-items-center rounded-full border font-mono text-[10px] ${
                    hasResult ? 'border-ok/30 bg-ok/10 text-ok' : running ? 'border-accent/30 bg-accent/10 text-accent' : 'border-line/10 text-faint'}`}>{i + 1}</span>
                  <span className={hasResult || running ? 'text-ink' : 'text-muted'}>{s}</span>
                </li>
              ))}
            </ol>
          </Tile>
        </div>

        {/* Imagery */}
        <Tile i={2} className="order-2 xl:order-none xl:col-span-4">
          <TileHeader
            icon={Images} title="Imagery"
            hint={sector ? `${sector} · 512 × 512` : 'No sector selected'}
            right={sector && <Tabs value={activeView} onChange={setView} disabled={diffUrl ? [] : ['change']} />}
          />
          <div className="relative mx-auto w-full md:max-w-[max(420px,min(100%,calc(100dvh_-_250px)))]">
            {!sector ? <EmptyImagery /> : (
              <AnimatePresence mode="wait">
                <motion.div key={activeView + sector} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  {activeView === 'compare' && <CompareSlider before={im1} after={im2} beforeLabel="Baseline" afterLabel="Current" />}
                  {activeView === 'change' && diffUrl && (
                    <SmartImage src={diffUrl} alt="Change map" className="aspect-square w-full rounded-2xl border border-line/[0.08]" />
                  )}
                  {activeView === 'grid' && (
                    <div className={`grid gap-2 ${diffUrl ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'}`}>
                      {[[im1, 'Baseline'], [im2, 'Current'], ...(diffUrl ? [[diffUrl, 'Change map']] : [])].map(([src, label]) => (
                        <figure key={label}>
                          <SmartImage src={src} alt={label} className="aspect-square w-full rounded-xl border border-line/[0.08]" />
                          <figcaption className="mt-1.5 text-xs text-muted">{label}</figcaption>
                        </figure>
                      ))}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            )}
            {running && sat.sector === sector && <ScanOverlay />}
          </div>
          {sector && (
            <div className="mt-4 flex flex-col gap-3 border-t border-line/[0.06] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Legend />
              {hasResult && result.changes_detected === 0 && <Chip tone="ok">No change map — sector clear</Chip>}
            </div>
          )}
        </Tile>
      </div>

    </>
  )
}
