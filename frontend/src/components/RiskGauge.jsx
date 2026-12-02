import { motion, useReducedMotion } from 'motion/react'
import { levelOf, TONE } from '../lib/risk'
import { AnimatedNumber, Chip } from './ui'

/**
 * 270° arc gauge. Threshold ticks mark the 35 / 60 / 85 level boundaries
 * used by the backend's RiskFusionEngine.
 */
export default function RiskGauge({ score = 0, level = 'NORMAL' }) {
  const reduce = useReducedMotion()
  const cfg = levelOf(level)
  const r = 80
  const circ = 2 * Math.PI * r
  const arc = circ * 0.75
  const pct = Math.max(0, Math.min(100, score)) / 100

  const tick = v => {
    const a = (135 + 270 * (v / 100)) * (Math.PI / 180)
    return { x1: 100 + 68 * Math.cos(a), y1: 100 + 68 * Math.sin(a), x2: 100 + 74 * Math.cos(a), y2: 100 + 74 * Math.sin(a) }
  }

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full max-w-[220px]">
        <svg viewBox="0 0 200 200" className="w-full" role="img" aria-label={`Risk score ${score} of 100, ${cfg.label}`}>
          <defs>
            <filter id="gauge-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
          </defs>
          <g transform="rotate(135 100 100)">
            <circle cx="100" cy="100" r={r} fill="none" stroke="rgb(255 255 255 / 0.06)" strokeWidth="12"
                    strokeDasharray={`${arc} ${circ}`} strokeLinecap="round" />
            {[0, 1].map(k => (
              <motion.circle key={k} cx="100" cy="100" r={r} fill="none"
                stroke={`rgb(${TONE[cfg.tone].rgb})`} strokeWidth="12" strokeLinecap="round"
                strokeDasharray={`${arc} ${circ}`}
                filter={k === 0 ? 'url(#gauge-glow)' : undefined}
                opacity={k === 0 ? 0.5 : 1}
                initial={{ strokeDashoffset: reduce ? arc * (1 - pct) : arc }}
                animate={{ strokeDashoffset: arc * (1 - pct) }}
                transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1], delay: 0.15 }} />
            ))}
          </g>
          {[35, 60, 85].map(v => {
            const p = tick(v)
            return <line key={v} {...p} stroke="rgb(255 255 255 / 0.25)" strokeWidth="1.5" strokeLinecap="round" />
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-5xl font-semibold tracking-tight ${TONE[cfg.tone].text}`}>
            <AnimatedNumber value={score} />
          </span>
          <span className="mt-1 font-mono text-[11px] text-faint">/ 100</span>
        </div>
      </div>
      <Chip tone={cfg.tone} dot pulse={cfg.rank >= 3} className="-mt-3">{cfg.label}</Chip>
    </div>
  )
}
