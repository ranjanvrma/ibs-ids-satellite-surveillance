import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowRight, ArrowUpRight, Satellite, Video, Radar, Gauge, Layers, CheckCircle2,
  CircleDashed, Loader2, Users, Car, Footprints, Clock3, Mountain,
} from 'lucide-react'
import { useMission } from '../context/MissionContext'
import { Tile, TileHeader, Chip, StatusDot, PageHeader, AnimatedNumber, Skeleton } from '../components/ui'
import { levelOf, TONE, satelliteVerdict, formatMs, timeAgo } from '../lib/risk'

function RadarArt({ tone = 'accent' }) {
  const c = TONE[tone].rgb
  return (
    <div aria-hidden className="pointer-events-none absolute -right-40 top-1/2 size-[360px] -translate-y-1/2 opacity-40 sm:-right-24 sm:opacity-70 lg:size-[440px] xl:-right-10 xl:opacity-90">
      <div className="absolute inset-0 rounded-full"
        style={{ background: `radial-gradient(circle, rgb(${c} / 0.10), transparent 65%)` }} />
      {[1, 0.75, 0.5, 0.25].map(s => (
        <div key={s} className="absolute rounded-full border"
          style={{ inset: `${(1 - s) * 50}%`, borderColor: `rgb(${c} / 0.14)` }} />
      ))}
      <div className="absolute inset-0 animate-sweep rounded-full"
        style={{ background: `conic-gradient(from 0deg, rgb(${c} / 0.22), transparent 20%)`,
                 maskImage: 'radial-gradient(circle, black 69%, transparent 70%)' }} />
      <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2" style={{ background: `rgb(${c} / 0.10)` }} />
      <div className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2" style={{ background: `rgb(${c} / 0.10)` }} />
    </div>
  )
}

function PostureTile() {
  const { sat, vid } = useMission()
  const v = vid.status === 'done' ? vid.result : null
  const lvl = v ? levelOf(v.risk_level) : null
  const tone = lvl ? lvl.tone : 'accent'

  return (
    <Tile i={0} className="relative overflow-hidden md:col-span-2 lg:col-span-4 lg:row-span-2">
      <RadarArt tone={tone} />
      <div className="relative flex h-full min-h-[300px] flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={tone} dot pulse>{v ? 'Live assessment' : 'Standing by'}</Chip>
          {sat.status === 'done' && <Chip tone="muted">Satellite context applied</Chip>}
        </div>

        <div className="mt-auto max-w-lg pt-10">
          <p className="eyebrow mb-3">Current threat posture</p>
          {v ? (
            <>
              <h2 className={`text-4xl font-semibold tracking-tight sm:text-5xl ${TONE[tone].text}`}>{lvl.label}</h2>
              <p className="mt-3 text-sm text-muted">
                Peak risk <span className="font-medium text-ink">{v.risk_score}/100</span> from the last feed ·{' '}
                {v.zone_log?.length ?? 0} restricted-zone {v.zone_log?.length === 1 ? 'entry' : 'entries'} · {timeAgo(vid.at)}
              </p>
            </>
          ) : (
            <>
              <h2 className="text-balance text-4xl font-semibold tracking-tight text-ink sm:text-5xl">Awaiting intelligence</h2>
              <p className="mt-3 max-w-md text-pretty text-sm text-muted">
                Sweep a sector from orbit, then analyse a ground feed. The fusion engine combines both into one threat level.
              </p>
            </>
          )}
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to={sat.status === 'done' ? '/video' : '/satellite'} className="btn btn-primary group">
              {sat.status === 'done' ? 'Analyse a feed' : 'Start a satellite sweep'}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            {v && <Link to="/video" className="btn btn-ghost">Open report</Link>}
          </div>
        </div>
      </div>
    </Tile>
  )
}

function ModuleTile({ i, to, icon: Icon, title, sub, state, children }) {
  return (
    <Tile i={i} className="group lg:col-span-2" pad={false}>
      <Link to={to} className="flex h-full flex-col rounded-tile p-5 transition-colors hover:bg-line/[0.02] sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg border border-line/10 bg-raised">
              <Icon className="size-4 text-accent" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-ink">{title}</h3>
              <p className="text-xs text-faint">{sub}</p>
            </div>
          </div>
          <ArrowUpRight className="size-4 text-faint transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" />
        </div>
        <div className="mt-auto">{children}</div>
        {state && <div className="mt-4 border-t border-line/[0.06] pt-3 text-xs text-faint">{state}</div>}
      </Link>
    </Tile>
  )
}

function SatelliteSummary() {
  const { sat, maps, mapsState } = useMission()
  if (sat.status === 'running') return <RunningLine label={`Sweeping ${sat.sector}`} />
  if (sat.status !== 'done') {
    return (
      <div>
        <div className="text-3xl font-semibold tracking-tight text-ink">
          {mapsState === 'loading' ? <Skeleton className="h-8 w-24" /> : <AnimatedNumber value={maps.length} />}
        </div>
        <p className="mt-1 text-xs text-muted">sector pairs ready to sweep</p>
      </div>
    )
  }
  const verdict = satelliteVerdict(sat.result)
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
      <div className="min-w-0">
        <p className={`text-3xl font-semibold tracking-tight ${TONE[verdict.tone].text}`}>
          <AnimatedNumber value={sat.result.changes_detected} />
          <span className="ml-1.5 text-sm font-normal text-muted">changes</span>
        </p>
        <p className="mt-1 truncate text-xs text-muted">{sat.sector} · SSIM {(sat.result.similarity_score * 100).toFixed(1)}%</p>
      </div>
      <Chip tone={verdict.tone}>{verdict.label}</Chip>
    </div>
  )
}

function VideoSummary() {
  const { vid, file } = useMission()
  if (vid.status === 'uploading') return <RunningLine label={`Uploading · ${vid.upload}%`} />
  if (vid.status === 'processing') return <RunningLine label="Running detection & tracking" />
  if (vid.status !== 'done') {
    return (
      <div>
        <p className="text-sm font-medium text-ink">{file ? file.name : 'No feed loaded'}</p>
        <p className="mt-1 text-xs text-muted">{file ? 'Ready to analyse' : 'Drop drone or CCTV footage to begin'}</p>
      </div>
    )
  }
  const r = vid.result
  const lvl = levelOf(r.risk_level)
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        <MiniStat icon={Users} value={r.class_counts?.people ?? 0} label="people" />
        <MiniStat icon={Car} value={r.class_counts?.vehicles ?? 0} label="vehicles" />
        <MiniStat icon={Footprints} value={r.zone_log?.length ?? 0} label="in zone" />
      </div>
      <Chip tone={lvl.tone}>{r.risk_score}</Chip>
    </div>
  )
}

function MiniStat({ icon: Icon, value, label }) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-2xl font-semibold tracking-tight text-ink">
        <AnimatedNumber value={value} />
      </p>
      <p className="mt-0.5 flex items-center gap-1 whitespace-nowrap text-[11px] text-faint"><Icon className="size-3 shrink-0" />{label}</p>
    </div>
  )
}

function RunningLine({ label }) {
  return (
    <div className="flex items-center gap-2 text-sm text-accent">
      <Loader2 className="size-4 animate-spin" /> {label}
    </div>
  )
}

function WorkflowTile() {
  const { sat, vid } = useMission()
  const steps = [
    { title: 'Sweep sector', desc: 'Compare before/after imagery for new structures.', to: '/satellite', icon: Satellite,
      state: sat.status === 'done' ? 'done' : sat.status === 'running' ? 'running' : 'todo' },
    { title: 'Analyse feed', desc: 'Detect, track and time subjects in the restricted zone.', to: '/video', icon: Video,
      state: vid.status === 'done' ? 'done' : ['uploading', 'processing'].includes(vid.status) ? 'running' : 'todo' },
    { title: 'Review fused risk', desc: 'Ground activity scored with orbital context.', to: '/video', icon: Gauge,
      state: vid.status === 'done' ? (sat.status === 'done' ? 'done' : 'partial') : 'todo' },
  ]
  const icon = s => s === 'done' ? <CheckCircle2 className="size-4 text-ok" />
    : s === 'running' ? <Loader2 className="size-4 animate-spin text-accent" />
    : <CircleDashed className="size-4 text-faint" />

  return (
    <Tile i={3} className="md:col-span-2 lg:col-span-4">
      <TileHeader icon={Layers} title="Mission workflow" hint="Each step feeds the next" tone="accent" />
      <ol className="grid gap-3 sm:grid-cols-3">
        {steps.map((s, idx) => (
          <li key={s.title}>
            <Link to={s.to}
              className="group flex h-full flex-col rounded-2xl border border-line/[0.06] bg-raised/50 p-4 transition-colors hover:border-accent/30 hover:bg-raised">
              <div className="mb-6 flex items-center justify-between">
                <span className="font-mono text-xs text-faint">0{idx + 1}</span>
                {icon(s.state)}
              </div>
              <s.icon className="mb-3 size-5 text-muted transition-colors group-hover:text-accent" />
              <p className="text-sm font-medium text-ink">{s.title}</p>
              <p className="mt-1 text-xs text-muted">{s.desc}</p>
              {s.state === 'partial' && <p className="mt-2 text-[11px] text-warn">Scored without a satellite sweep</p>}
            </Link>
          </li>
        ))}
      </ol>
    </Tile>
  )
}

function SystemTile() {
  const { backend, maps, mapsState, sat, vid } = useMission()
  const rows = [
    { k: 'Backend', v: <span className="inline-flex items-center gap-1.5"><StatusDot tone={backend === 'online' ? 'ok' : backend === 'offline' ? 'danger' : 'warn'} pulse={backend === 'online'} size="size-1.5" /><span className="capitalize">{backend}</span></span> },
    { k: 'Sector pairs', v: mapsState === 'ready' ? maps.length.toLocaleString() : mapsState === 'error' ? 'unavailable' : '…' },
    { k: 'Last sweep', v: sat.ms ? formatMs(sat.ms) : '—' },
    { k: 'Last feed', v: vid.ms ? formatMs(vid.ms) : '—' },
  ]
  return (
    <Tile i={4} className="lg:col-span-2">
      <TileHeader icon={Radar} title="System" hint="Live connection & timings" />
      <dl className="divide-y divide-line/[0.06]">
        {rows.map(r => (
          <div key={r.k} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <dt className="text-muted">{r.k}</dt>
            <dd className="font-mono text-xs text-ink">{r.v}</dd>
          </div>
        ))}
      </dl>
    </Tile>
  )
}

const BANDS = [
  { from: 0,  to: 1,   label: 'Normal',     tone: 'ok' },
  { from: 1,  to: 35,  label: 'Subject',    tone: 'warn' },
  { from: 35, to: 60,  label: 'Suspicious', tone: 'alert' },
  { from: 60, to: 85,  label: 'High',       tone: 'danger' },
  { from: 85, to: 100, label: 'Critical',   tone: 'danger' },
]

// Each level gets an equal-width segment; the marker interpolates inside its segment.
function scoreToPos(score) {
  if (score <= 0) return 10
  const idx = BANDS.findIndex((b, i) => i > 0 && score >= b.from && (score < b.to || i === BANDS.length - 1))
  const b = BANDS[idx]
  return ((idx + Math.min(1, (score - b.from) / (b.to - b.from))) / BANDS.length) * 100
}

function ScaleTile() {
  const { vid } = useMission()
  const score = vid.status === 'done' ? vid.result.risk_score : null
  return (
    <Tile i={5} className="lg:col-span-3">
      <TileHeader icon={Gauge} title="Risk scale" hint="Thresholds used by the fusion engine" />
      <div className="relative pt-7">
        <div className="grid h-2.5 grid-cols-5 gap-1">
          {BANDS.map((b, idx) => (
            <motion.div key={b.label}
              initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
              transition={{ delay: 0.3 + idx * 0.06, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className={`h-full origin-left rounded-full ${TONE[b.tone].dot}`}
              style={{ opacity: 0.45 + idx * 0.13 }} />
          ))}
        </div>
        {score != null && (
          <motion.div className="absolute top-0 -translate-x-1/2"
            initial={{ left: '0%', opacity: 0 }} animate={{ left: `${scoreToPos(score)}%`, opacity: 1 }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.5 }}>
            <div className="rounded-md bg-ink px-1.5 py-0.5 font-mono text-[10px] font-semibold text-bg">{score}</div>
          </motion.div>
        )}
        <div className="mt-3 grid grid-cols-5 gap-1 text-[10px] sm:text-[11px]">
          {BANDS.map(b => (
            <div key={b.label} className="min-w-0">
              <p className={`truncate font-medium ${TONE[b.tone].text}`} title={b.label}>{b.label}</p>
              <p className="font-mono text-faint">{b.from === 0 ? '0' : b.to === 100 ? `${b.from}–100` : `${b.from}–${b.to - 1}`}</p>
            </div>
          ))}
        </div>
      </div>
    </Tile>
  )
}

function FactorsTile() {
  const factors = [
    { icon: Users,      label: 'People',          v: 'n¹·⁵ × 5' },
    { icon: Car,        label: 'Vehicles',        v: '+15 each' },
    { icon: Footprints, label: 'Loitering',       v: '+20 each' },
    { icon: Car,        label: 'Vehicle + loiterer', v: '+25' },
    { icon: Mountain,   label: 'Terrain anomalies', v: '× 1.5' },
    { icon: Clock3,     label: 'Sustained presence', v: 'up to +15' },
  ]
  return (
    <Tile i={6} className="md:col-span-2 lg:col-span-3">
      <TileHeader icon={Layers} title="Scoring factors" hint="How ground activity becomes a score" />
      <ul className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {factors.map(f => (
          <li key={f.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-muted"><f.icon className="size-3.5 shrink-0 text-faint" /><span className="truncate">{f.label}</span></span>
            <span className="shrink-0 font-mono text-xs text-ink">{f.v}</span>
          </li>
        ))}
      </ul>
    </Tile>
  )
}

export default function Overview() {
  return (
    <>
      <PageHeader
        eyebrow="Command center"
        title="Border surveillance overview"
        desc="Strategic change detection from orbit, tactical analytics on the ground, fused into one threat assessment."
      />
      <div className="grid auto-rows-auto grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-6">
        <PostureTile />
        <ModuleTile i={1} to="/satellite" icon={Satellite} title="Satellite sweep" sub="ORB alignment · SSIM · edges">
          <SatelliteSummary />
        </ModuleTile>
        <ModuleTile i={2} to="/video" icon={Video} title="Tactical feed" sub="YOLOv8n · ByteTrack · loitering">
          <VideoSummary />
        </ModuleTile>
        <WorkflowTile />
        <SystemTile />
        <ScaleTile />
        <FactorsTile />
      </div>
    </>
  )
}
