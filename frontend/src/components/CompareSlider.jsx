import { useState } from 'react'
import { MoveHorizontal } from 'lucide-react'
import { Skeleton } from './ui'

/** Image that shows a skeleton until it has loaded, and a message if it fails. */
export function SmartImage({ src, alt, className = '', onLoad }) {
  const [state, setState] = useState('loading')
  return (
    <div className={`relative overflow-hidden bg-raised ${className}`}>
      {state === 'loading' && <Skeleton className="absolute inset-0 rounded-none" />}
      {state === 'error' ? (
        <div className="absolute inset-0 grid place-items-center text-xs text-faint">Image unavailable</div>
      ) : (
        <img
          key={src}
          src={src}
          alt={alt}
          draggable={false}
          onLoad={() => { setState('ready'); onLoad?.() }}
          onError={() => setState('error')}
          className={`block size-full object-cover transition-opacity duration-500 ${state === 'ready' ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </div>
  )
}

/**
 * Before/after comparison. A transparent native range input covers the image,
 * so dragging, clicking, touch and arrow keys all work and it stays accessible.
 */
export default function CompareSlider({ before, after, beforeLabel = 'Before', afterLabel = 'After' }) {
  const [pos, setPos] = useState(50)
  return (
    <div className="group relative aspect-square w-full select-none overflow-hidden rounded-2xl border border-line/[0.08] bg-raised">
      <SmartImage src={after} alt={afterLabel} className="absolute inset-0" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <SmartImage src={before} alt={beforeLabel} className="absolute inset-0" />
      </div>

      <div className="pointer-events-none absolute inset-y-0 w-px bg-white/80 shadow-[0_0_12px_rgba(0,0,0,0.6)]" style={{ left: `${pos}%` }}>
        <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/40 bg-bg/70 text-white shadow-lg backdrop-blur transition-transform group-active:scale-90">
          <MoveHorizontal className="size-4" />
        </span>
      </div>

      <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-bg/70 px-2 py-1 text-[11px] font-medium text-ink backdrop-blur">{beforeLabel}</span>
      <span className="pointer-events-none absolute right-3 top-3 rounded-md bg-bg/70 px-2 py-1 text-[11px] font-medium text-ink backdrop-blur">{afterLabel}</span>

      <input
        type="range" min={0} max={100} step={0.5} value={pos}
        onChange={e => setPos(Number(e.target.value))}
        aria-label={`Comparison slider: ${beforeLabel} versus ${afterLabel}`}
        className="absolute inset-0 size-full cursor-ew-resize appearance-none bg-transparent opacity-0"
      />
    </div>
  )
}
