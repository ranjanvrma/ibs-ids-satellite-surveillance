import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  UploadCloud, Film, Play, Loader2, CheckCircle2, CircleDashed, Users, Car, Footprints,
  ShieldAlert, Siren, Clapperboard, Download, ListChecks, Satellite, Timer, RotateCcw, LogIn, Clock3,
} from 'lucide-react'
import { useMission } from '../context/MissionContext'
import { BASE } from '../api'
import { Tile, TileHeader, Stat, PageHeader, Notice, Stepper, Chip, Progress, Skeleton } from '../components/ui'
import RiskGauge from '../components/RiskGauge'
import { formatBytes, formatMs, levelOf, TONE } from '../lib/risk'

const LOITER_SECS = 10

function useElapsed(running, startedAt) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [running])
  return running && startedAt ? now - startedAt : null
}

function Dropzone() {
  const { file, setFile, vid, runVideo, backend } = useMission()
  const [drag, setDrag] = useState(false)
  const [bad, setBad] = useState(null)
  const inputRef = useRef(null)
  const busy = vid.status === 'uploading' || vid.status === 'processing'
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  const accept = f => {
    if (!f) return
    if (!f.type.startsWith('video/')) { setBad(`“${f.name}” isn't a video file.`); return }
    setBad(null); setFile(f)
  }

  return (
    <Tile i={0} className="xl:col-span-4">
      <TileHeader icon={UploadCloud} title="Feed" hint="Drone or CCTV footage · MP4, AVI, MOV" tone="accent"
        right={file && !busy && <button className="btn btn-ghost py-1.5 text-xs" onClick={() => inputRef.current?.click()}>Replace</button>} />

      <input ref={inputRef} type="file" accept="video/*" className="sr-only" tabIndex={-1}
        onChange={e => { accept(e.target.files?.[0]); e.target.value = '' }} />

      {bad && <p role="alert" className="mb-3 rounded-xl border border-danger/25 bg-danger/10 px-3 py-2 text-xs text-danger">{bad}</p>}

      {!file ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={e => { e.preventDefault(); setDrag(true) }}
          onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); accept(e.dataTransfer.files?.[0]) }}
          className={`relative grid aspect-video w-full place-items-center overflow-hidden rounded-2xl border border-dashed transition-colors ${
            drag ? 'border-accent bg-accent/5' : 'border-line/15 hover:border-line/30 hover:bg-line/[0.02]'}`}
        >
          <div className="grid-bg absolute inset-0" />
          <div className="relative px-6 text-center">
            <motion.span animate={drag ? { y: -6, scale: 1.08 } : { y: 0, scale: 1 }}
              className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl border border-accent/25 bg-accent/10">
              <UploadCloud className="size-6 text-accent" />
            </motion.span>
            <p className="text-sm font-medium text-ink">{drag ? 'Release to load the feed' : 'Drop a video here, or click to browse'}</p>
            <p className="mt-1 text-xs text-muted">Processed on your backend — nothing leaves this machine</p>
          </div>
        </button>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line/[0.08] bg-black">
          <video src={preview} className="aspect-video w-full object-contain" muted controls playsInline preload="metadata" />
        </div>
      )}

      {file && (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line/10 bg-raised"><Film className="size-4 text-muted" /></span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">{file.name}</p>
              <p className="text-xs text-faint">{formatBytes(file.size)}</p>
            </div>
          </div>
          <button onClick={runVideo} disabled={busy || backend === 'offline'} className="btn btn-primary w-full py-3 sm:w-auto">
            {busy ? <><Loader2 className="size-4 animate-spin" /> Analysing</>
              : vid.status === 'done' ? <><RotateCcw className="size-4" /> Analyse again</>
              : <><Play className="size-4 fill-current" /> Analyse feed</>}
          </button>
        </div>
      )}
    </Tile>
  )
}

function ProcessPanel() {
  const { vid, sat, file } = useMission()
  const busy = vid.status === 'uploading' || vid.status === 'processing'
  const elapsed = useElapsed(busy, vid.startedAt)

  const stage = (key) => {
    const order = ['uploading', 'processing', 'done']
    const cur = order.indexOf(vid.status)
    const me = order.indexOf(key)
    if (cur === -1) return 'todo'
    return cur > me ? 'done' : cur === me ? (key === 'done' ? 'done' : 'now') : 'todo'
  }
  const icon = s => s === 'done' ? <CheckCircle2 className="size-4 text-ok" /> : s === 'now' ? <Loader2 className="size-4 animate-spin text-accent" /> : <CircleDashed className="size-4 text-faint" />

  const satOn = sat.status === 'done' && (sat.result.changes_detected > 0 || sat.result.similarity_score < 0.85)

  return (
    <Tile i={1} className="flex flex-col xl:col-span-2">
      <TileHeader icon={ListChecks} title="Processing" hint={busy ? 'Keep this tab open — you can switch pages' : 'Runs on the backend'} />
      <ol className="space-y-4">
        <li>
          <div className="flex items-center gap-3 text-sm">{icon(stage('uploading'))}<span className="flex-1 text-ink">Upload</span>
            <span className="font-mono text-xs text-faint">{vid.status === 'uploading' ? `${vid.upload}%` : stage('uploading') === 'done' ? formatBytes(file?.size ?? 0) : ''}</span></div>
          {vid.status === 'uploading' && <div className="mt-2 pl-7"><Progress value={vid.upload} /></div>}
        </li>
        <li>
          <div className="flex items-center gap-3 text-sm">{icon(stage('processing'))}<span className="flex-1 text-ink">Detect · track · score</span></div>
          {vid.status === 'processing' && <div className="mt-2 pl-7"><Progress /></div>}
          <p className="mt-1 pl-7 text-xs text-faint">YOLOv8n + ByteTrack on every 2nd frame</p>
        </li>
        <li className="flex items-center gap-3 text-sm">{icon(stage('done'))}<span className="flex-1 text-ink">Report ready</span></li>
      </ol>

      <div className="mt-6 grid grid-cols-2 gap-3 border-t border-line/[0.06] pt-4 text-xs">
        <div>
          <p className="eyebrow mb-1 flex items-center gap-1.5"><Timer className="size-3" />Elapsed</p>
          <p className="font-mono text-sm text-ink">{busy ? formatMs(elapsed) : vid.ms ? formatMs(vid.ms) : '—'}</p>
        </div>
        <div className="min-w-0">
          <p className="eyebrow mb-1 flex items-center gap-1.5"><Satellite className="size-3" />Orbital context</p>
          {sat.status === 'done'
            ? <p className={`truncate text-sm ${satOn ? 'text-alert' : 'text-ok'}`}>{satOn ? '× 1.5 applied' : 'Clear · × 1.0'}</p>
            : <Link to="/satellite" className="text-sm text-accent hover:underline">Run a sweep →</Link>}
        </div>
      </div>

      <div className="mt-auto pt-4">
        {vid.status === 'done' && vid.result ? (
          <a href="#report"
            className="group flex items-center justify-between gap-3 rounded-2xl border border-line/[0.08] bg-raised/60 p-4 transition-colors hover:border-accent/30">
            <div className="min-w-0">
              <p className="eyebrow mb-1">Report</p>
              <p className={`truncate text-sm font-medium ${TONE[levelOf(vid.result.risk_level).tone].text}`}>
                {levelOf(vid.result.risk_level).label} · {vid.result.risk_score}/100
              </p>
            </div>
            <span className="text-xs text-muted transition-colors group-hover:text-accent">View ↓</span>
          </a>
        ) : (
          <div className="rounded-2xl border border-dashed border-line/10 p-4 text-xs text-muted">
            {sat.status === 'done'
              ? 'Terrain context from your last sweep will be applied to this feed.'
              : 'Tip: sweep the matching sector first — terrain changes raise the ground risk score by 1.5×.'}
          </div>
        )}
      </div>
    </Tile>
  )
}

function ZoneLog({ entries }) {
  const [filter, setFilter] = useState('all')
  const [expanded, setExpanded] = useState(false)
  const MOBILE_LIMIT = 6
  const counts = {
    all: entries.length,
    loitering: entries.filter(e => e.duration > LOITER_SECS).length,
    inzone: entries.filter(e => e.status === 'IN ZONE').length,
  }
  const rows = entries.filter(e =>
    filter === 'loitering' ? e.duration > LOITER_SECS : filter === 'inzone' ? e.status === 'IN ZONE' : true)
  const maxDur = Math.max(1, ...entries.map(e => e.duration))

  const filters = [['all', 'All'], ['loitering', 'Loitering'], ['inzone', 'Still in zone']]

  return (
    <Tile i={6}>
      <TileHeader icon={ShieldAlert} title="Restricted-zone log" hint={`Loitering = stationary in zone for more than ${LOITER_SECS}s`} tone="danger" />
      <div role="tablist" aria-label="Filter entries" className="mb-4 flex flex-wrap gap-1 rounded-xl border border-line/[0.06] bg-raised/40 p-1 sm:inline-flex">
        {filters.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={filter === id} onClick={() => { setFilter(id); setExpanded(false) }}
            className={`relative flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:flex-none ${filter === id ? 'text-ink' : 'text-muted hover:text-ink'}`}>
            {filter === id && <motion.span layoutId="zone-filter" className="absolute inset-0 rounded-lg bg-surface shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
            <span className="relative">{label} <span className="font-mono text-faint">{counts[id]}</span></span>
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line/10 py-8 text-center text-sm text-faint">No entries match this filter.</p>
      ) : (
        <>
          {/* lg+: table */}
          <div className="hidden lg:block">
            <div className="grid grid-cols-[72px_1fr_96px_1.4fr_110px_110px] gap-4 border-b border-line/[0.06] px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-faint">
              <span>ID</span><span>Type</span><span>Entered</span><span>Time in zone</span><span>Status</span><span>Threat</span>
            </div>
            <ul className="max-h-[440px] overflow-y-auto">
              {rows.map((e, i) => <ZoneRow key={e.id} e={e} i={i} maxDur={maxDur} />)}
            </ul>
          </div>
          {/* phones: cards */}
          <ul className="grid gap-2 sm:grid-cols-2 lg:hidden">
            {(expanded ? rows : rows.slice(0, MOBILE_LIMIT)).map(e => <ZoneCard key={e.id} e={e} maxDur={maxDur} />)}
          </ul>
          {rows.length > MOBILE_LIMIT && (
            <button onClick={() => setExpanded(x => !x)} className="btn btn-ghost mt-3 w-full text-xs lg:hidden" aria-expanded={expanded}>
              {expanded ? 'Show fewer' : `Show all ${rows.length} entries`}
            </button>
          )}
        </>
      )}
    </Tile>
  )
}

function Tag({ e }) {
  const loiter = e.duration > LOITER_SECS
  return <Chip tone={loiter ? 'danger' : 'warn'}>{loiter ? 'Loitering' : 'Intruder'}</Chip>
}
function StatusTag({ e }) {
  const inZone = e.status === 'IN ZONE'
  return <Chip tone={inZone ? 'alert' : 'muted'} dot pulse={inZone}>{inZone ? 'In zone' : 'Exited'}</Chip>
}
function DurBar({ e, maxDur }) {
  const loiter = e.duration > LOITER_SECS
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line/[0.06]">
        <motion.div className={`h-full rounded-full ${loiter ? 'bg-danger' : 'bg-warn/70'}`}
          initial={{ width: 0 }} whileInView={{ width: `${(e.duration / maxDur) * 100}%` }} viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      <span className={`w-12 text-right font-mono text-xs ${loiter ? 'text-danger' : 'text-muted'}`}>{e.duration}s</span>
    </div>
  )
}

function ZoneRow({ e, i, maxDur }) {
  return (
    <motion.li initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 12) * 0.025 }}
      className="grid grid-cols-[72px_1fr_96px_1.4fr_110px_110px] items-center gap-4 border-b border-line/[0.04] px-3 py-2.5 text-sm transition-colors hover:bg-line/[0.02]">
      <span className="font-mono text-xs text-accent">#{e.id}</span>
      <span className="truncate text-ink">{e.label}</span>
      <span className="flex items-center gap-1.5 font-mono text-xs text-muted"><LogIn className="size-3 text-ok" />{e.entry_time}</span>
      <DurBar e={e} maxDur={maxDur} />
      <span><StatusTag e={e} /></span>
      <span><Tag e={e} /></span>
    </motion.li>
  )
}

function ZoneCard({ e, maxDur }) {
  return (
    <li className="rounded-xl border border-line/[0.06] bg-raised/50 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm">
          <span className="font-mono text-xs text-accent">#{e.id}</span>
          <span className="truncate text-ink">{e.label}</span>
        </span>
        <Tag e={e} />
      </div>
      <DurBar e={e} maxDur={maxDur} />
      <div className="mt-2 flex items-center justify-between text-xs text-muted">
        <span className="flex items-center gap-1.5 font-mono"><Clock3 className="size-3" />entered {e.entry_time}</span>
        <StatusTag e={e} />
      </div>
    </li>
  )
}

function ResultsSkeleton() {
  return (
    <div aria-busy aria-label="Loading results" className="mt-3 grid grid-cols-2 gap-3 sm:mt-4 sm:gap-4 xl:grid-cols-6">
      <div className="tile tile-pad col-span-2 flex flex-col items-center gap-4 md:col-span-1 xl:col-span-2">
        <Skeleton className="h-3 w-16 self-start" />
        <Skeleton className="aspect-square w-full max-w-[200px] rounded-full" />
        <Skeleton className="h-6 w-28 rounded-full" />
      </div>
      <div className="col-span-2 grid grid-cols-2 gap-3 sm:gap-4 md:col-span-1 xl:col-span-2">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="tile tile-pad space-y-4">
            <Skeleton className="h-3 w-16" /><Skeleton className="h-8 w-14" /><Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>
      <div className="tile tile-pad col-span-2 space-y-3">
        <Skeleton className="h-4 w-32" />{[0, 1, 2].map(i => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
      </div>
      <div className="tile tile-pad col-span-2 xl:col-span-6"><Skeleton className="mb-4 h-4 w-40" /><Skeleton className="aspect-video max-h-[60dvh] w-full rounded-2xl" /></div>
    </div>
  )
}

function Results({ r }) {
  const lvl = levelOf(r.risk_level)
  const loiterers = r.zone_log?.filter(e => e.duration > LOITER_SECS).length ?? 0
  const videoSrc = `${BASE}${r.video_url}`

  return (
    <motion.div id="report" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      className="scroll-mt-24 mt-3 grid grid-cols-2 gap-3 sm:mt-4 sm:gap-4 xl:grid-cols-6">
      <Tile i={0} className="col-span-2 flex flex-col items-center md:col-span-1 xl:col-span-2">
        <p className="eyebrow mb-2 self-start">Peak risk</p>
        <RiskGauge score={r.risk_score} level={r.risk_level} />
        <p className="mt-4 text-center text-xs text-muted">
          {r.incident_count} distinct {r.incident_count === 1 ? 'incident' : 'incidents'} scoring 35 or more
        </p>
      </Tile>
      <div className="col-span-2 grid grid-cols-2 gap-3 sm:gap-4 md:col-span-1 xl:col-span-2">
        <Stat i={1} label="People" icon={Users} value={r.class_counts?.people ?? 0} sub="At peak-risk frame" />
        <Stat i={2} label="Vehicles" icon={Car} value={r.class_counts?.vehicles ?? 0} sub="At peak-risk frame" />
        <Stat i={3} label="Zone entries" icon={Footprints} value={r.zone_log?.length ?? 0} tone={(r.zone_log?.length ?? 0) > 0 ? 'alert' : 'ok'} sub="Unique tracked IDs" />
        <Stat i={4} label="Loitering" icon={Siren} value={loiterers} tone={loiterers > 0 ? 'danger' : 'ok'} sub={`> ${LOITER_SECS}s stationary`} />
      </div>

      <Tile i={5} className="col-span-2">
        <TileHeader icon={ListChecks} title="Why this score" hint={`${r.reasons?.length ?? 0} contributing factors`} tone={lvl.tone} />
        {r.reasons?.length ? (
          <ol className="space-y-2">
            {r.reasons.map((reason, i) => {
              const [head, ...rest] = reason.split(':')
              return (
                <motion.li key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.07 }}
                  className="rounded-xl border-l-2 bg-raised/60 px-3 py-2.5"
                  style={{ borderLeftColor: `rgb(${TONE[lvl.tone].rgb} / 0.6)` }}>
                  <p className="text-xs font-medium text-ink">{rest.length ? head : 'Factor'}</p>
                  <p className="mt-0.5 text-xs text-muted">{rest.length ? rest.join(':').trim() : reason}</p>
                </motion.li>
              )
            })}
          </ol>
        ) : <p className="text-sm text-faint">No risk factors — the feed stayed normal.</p>}
      </Tile>

      <Tile i={6} className="col-span-2 xl:col-span-6">
        <TileHeader icon={Clapperboard} title="Annotated feed" hint={`${r.total_frames.toLocaleString()} frames · boxes, IDs, zone & HUD`}
          right={<a href={videoSrc} download className="btn btn-ghost py-1.5 text-xs"><Download className="size-3.5" />Download</a>} />
        <div className="overflow-hidden rounded-2xl border border-line/[0.08] bg-black">
          <video key={videoSrc} src={videoSrc} controls playsInline preload="metadata" className="mx-auto aspect-video max-h-[72dvh] w-full object-contain" />
        </div>
      </Tile>

      {r.zone_log?.length > 0 && <div className="col-span-2 xl:col-span-6"><ZoneLog entries={r.zone_log} /></div>}
    </motion.div>
  )
}

export default function VideoPage() {
  const { file, vid } = useMission()
  const [dismissed, setDismissed] = useState(null)
  const busy = vid.status === 'uploading' || vid.status === 'processing'
  const step = !file ? 0 : vid.status === 'done' ? 2 : 1

  return (
    <>
      <PageHeader
        eyebrow="Module 02 · Tactical layer"
        title="Video analytics"
        desc="Detect and track people and vehicles, time how long each stays in the restricted zone, and score the threat."
        right={<Stepper steps={['Load feed', 'Process', 'Review']} current={step} />}
      />

      <AnimatePresence>
        {vid.status === 'error' && dismissed !== vid.error && (
          <Notice title="Analysis failed" onClose={() => setDismissed(vid.error)}>{vid.error}</Notice>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 xl:grid-cols-6">
        <Dropzone />
        <ProcessPanel />
      </div>

      {busy && <ResultsSkeleton />}
      {vid.status === 'done' && vid.result && <Results r={vid.result} />}
    </>
  )
}
