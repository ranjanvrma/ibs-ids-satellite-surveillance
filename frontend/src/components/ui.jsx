import { useEffect, useRef, useState } from 'react'
import { motion, animate, useReducedMotion } from 'motion/react'
import { AlertTriangle, X } from 'lucide-react'
import { TONE } from '../lib/risk'

const ease = [0.22, 1, 0.36, 1]

/** Bento tile with a staggered entrance. `i` = position in the stagger. */
export function Tile({ as = 'section', i = 0, className = '', pad = true, children, ...rest }) {
  const reduce = useReducedMotion()
  const Comp = motion[as]
  return (
    <Comp
      initial={reduce ? false : { opacity: 0, y: 14, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, ease, delay: Math.min(i, 10) * 0.05 }}
      className={`tile min-w-0 ${pad ? 'tile-pad' : ''} ${className}`}
      {...rest}
    >
      {children}
    </Comp>
  )
}

export function TileHeader({ icon: Icon, title, hint, right, tone = 'muted' }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon && (
          <span className={`grid size-7 shrink-0 place-items-center rounded-lg border ${TONE[tone].border} ${TONE[tone].bg}`}>
            <Icon className={`size-3.5 ${TONE[tone].text}`} />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-[13px] font-semibold text-ink">{title}</h2>
          {hint && <p className="truncate text-xs text-faint">{hint}</p>}
        </div>
      </div>
      {right}
    </div>
  )
}

export function Skeleton({ className = '' }) {
  return <div aria-hidden className={`skel ${className}`} />
}

export function Chip({ tone = 'muted', children, dot = false, pulse = false, className = '' }) {
  const t = TONE[tone]
  return (
    <span className={`chip ${t.text} ${t.bg} ${t.border} ${className}`}>
      {dot && <StatusDot tone={tone} pulse={pulse} size="size-1.5" />}
      {children}
    </span>
  )
}

export function StatusDot({ tone = 'ok', pulse = false, size = 'size-2' }) {
  const t = TONE[tone]
  return (
    <span className={`relative inline-flex ${size} shrink-0`}>
      {pulse && <span className={`absolute inset-0 rounded-full ${t.dot} animate-ping2`} />}
      <span className={`relative inline-flex ${size} rounded-full ${t.dot}`} />
    </span>
  )
}

/** Counts from the previous value to `value`. Never gated on visibility, so
 *  an off-screen number is never left showing a misleading 0. */
export function AnimatedNumber({ value, decimals = 0, className = '' }) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(reduce ? value : 0)
  const from = useRef(0)

  useEffect(() => {
    if (typeof value !== 'number') return
    if (reduce) { setShown(value); return }
    const c = animate(from.current, value, {
      duration: 1.1, ease,
      onUpdate: v => { from.current = v; setShown(v) },
    })
    return () => c.stop()
  }, [value, reduce])

  return (
    <span className={`tabular-nums ${className}`}>
      {typeof value === 'number'
        ? shown.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
        : value}
    </span>
  )
}

export function Stat({ label, value, sub, icon: Icon, tone, decimals = 0, suffix, i = 0, loading = false }) {
  const t = tone ? TONE[tone] : null
  return (
    <Tile i={i} className="flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="eyebrow truncate">{label}</span>
        {Icon && <Icon className="size-4 shrink-0 text-faint" />}
      </div>
      {loading ? (
        <div className="space-y-2"><Skeleton className="h-8 w-20" /><Skeleton className="h-3 w-28" /></div>
      ) : (
        <div className="min-w-0">
          <div className={`stat-num ${t ? t.text : 'text-ink'}`}>
            <AnimatedNumber value={value} decimals={decimals} />
            {suffix && <span className="ml-0.5 text-lg font-medium text-faint">{suffix}</span>}
          </div>
          {sub && <p className="mt-2 line-clamp-2 text-xs text-muted">{sub}</p>}
        </div>
      )}
    </Tile>
  )
}

export function PageHeader({ eyebrow, title, desc, right }) {
  return (
    <motion.header
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease }}
      className="mb-6 flex flex-col gap-4 sm:mb-8 md:flex-row md:items-end md:justify-between"
    >
      <div className="min-w-0">
        <p className="eyebrow mb-2">{eyebrow}</p>
        <h1 className="text-balance text-[28px] font-semibold leading-tight tracking-tight text-ink sm:text-[34px]">{title}</h1>
        {desc && <p className="mt-2 max-w-2xl text-pretty text-sm text-muted">{desc}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </motion.header>
  )
}

export function Notice({ tone = 'danger', title, children, onClose, action }) {
  const t = TONE[tone]
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      className={`mb-4 flex items-start gap-3 rounded-2xl border ${t.border} ${t.bg} px-4 py-3`}
    >
      <AlertTriangle className={`mt-0.5 size-4 shrink-0 ${t.text}`} />
      <div className="min-w-0 flex-1 text-sm">
        {title && <p className={`font-medium ${t.text}`}>{title}</p>}
        <div className="break-words text-muted">{children}</div>
      </div>
      {action}
      {onClose && (
        <button onClick={onClose} aria-label="Dismiss" className="rounded-md p-1 text-muted hover:text-ink">
          <X className="size-4" />
        </button>
      )}
    </motion.div>
  )
}

/** Three-step workflow indicator. */
export function Stepper({ steps, current }) {
  return (
    <ol className="flex items-center gap-2 text-xs" aria-label="Progress">
      {steps.map((s, idx) => {
        const state = idx < current ? 'done' : idx === current ? 'now' : 'next'
        return (
          <li key={s} className="flex min-w-0 items-center gap-2">
            <span
              aria-current={state === 'now' ? 'step' : undefined}
              className={`flex items-center gap-2 rounded-full border px-2.5 py-1 transition-colors duration-300 ${
                state === 'now' ? 'border-accent/40 bg-accent/10 text-accent'
                : state === 'done' ? 'border-ok/25 bg-ok/10 text-ok'
                : 'border-line/10 text-faint'}`}
            >
              <span className="font-mono">{idx + 1}</span>
              <span className={`truncate ${state === 'now' ? 'inline' : 'hidden sm:inline'}`}>{s}</span>
            </span>
            {idx < steps.length - 1 && <span className={`h-px w-3 sm:w-6 ${idx < current ? 'bg-ok/40' : 'bg-line/10'}`} />}
          </li>
        )
      })}
    </ol>
  )
}

/** Thin progress bar: determinate when `value` is a number, otherwise indeterminate. */
export function Progress({ value }) {
  return (
    <div className="relative h-1 overflow-hidden rounded-full bg-line/[0.06]" role="progressbar"
         aria-valuenow={value ?? undefined} aria-valuemin={0} aria-valuemax={100}>
      {typeof value === 'number' ? (
        <motion.div className="h-full rounded-full bg-accent" animate={{ width: `${value}%` }} transition={{ ease }} />
      ) : (
        <div className="absolute inset-y-0 w-2/5 animate-indet rounded-full bg-accent" />
      )}
    </div>
  )
}
