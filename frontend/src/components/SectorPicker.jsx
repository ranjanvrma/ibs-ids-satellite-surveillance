import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Search, Check, ChevronLeft, ChevronRight, Shuffle, X } from 'lucide-react'
import { Skeleton } from './ui'

const LIMIT = 150

/** Searchable, keyboard-navigable combobox for thousands of sector files. */
export default function SectorPicker({ maps, value, onChange, loading, disabled }) {
  const [query, setQuery] = useState('')
  const [open, setOpen]   = useState(false)
  const [active, setActive] = useState(0)
  const wrapRef = useRef(null)
  const listRef = useRef(null)
  const listId  = useId()

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? maps.filter(m => m.toLowerCase().includes(q)) : maps
  }, [maps, query])
  const shown = filtered.slice(0, LIMIT)

  useEffect(() => {
    const close = e => { if (!wrapRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])

  useEffect(() => { setActive(0) }, [query])
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const pick = m => { onChange(m); setQuery(''); setOpen(false) }

  const onKey = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(a => Math.min(a + 1, shown.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter' && open && shown[active]) { e.preventDefault(); pick(shown[active]) }
    else if (e.key === 'Escape') { setOpen(false) }
  }

  const idx = maps.indexOf(value)
  const step = d => { if (maps.length) onChange(maps[(idx + d + maps.length) % maps.length]) }
  const random = () => { if (maps.length) onChange(maps[Math.floor(Math.random() * maps.length)]) }

  if (loading) return <div className="space-y-2"><Skeleton className="h-11 w-full rounded-xl" /><Skeleton className="h-9 w-full rounded-xl" /></div>

  return (
    <div ref={wrapRef} className="relative">
      <label htmlFor={`${listId}-input`} className="sr-only">Search sector maps</label>
      <div className={`flex items-center gap-2 rounded-xl border bg-raised px-3 transition-colors ${open ? 'border-accent/50' : 'border-line/10 hover:border-line/20'}`}>
        <Search className="size-4 shrink-0 text-faint" />
        <input
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
          autoComplete="off"
          disabled={disabled}
          value={query}
          placeholder={value ? value : `Search ${maps.length.toLocaleString()} sectors…`}
          onChange={e => { setQuery(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          className={`h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted ${value && !query ? 'placeholder:text-ink' : ''}`}
        />
        {query && (
          <button onClick={() => setQuery('')} aria-label="Clear search" className="rounded p-1 text-faint hover:text-ink"><X className="size-3.5" /></button>
        )}
      </div>

      <div className="mt-2 grid grid-cols-[auto_auto_1fr] gap-2">
        <button className="btn btn-ghost px-3 py-2" onClick={() => step(-1)} disabled={disabled || !value} aria-label="Previous sector"><ChevronLeft className="size-4" /></button>
        <button className="btn btn-ghost px-3 py-2" onClick={() => step(1)} disabled={disabled || !maps.length} aria-label="Next sector"><ChevronRight className="size-4" /></button>
        <button className="btn btn-ghost py-2 text-xs" onClick={random} disabled={disabled || !maps.length}><Shuffle className="size-3.5" /> Random sector</button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-x-0 top-[52px] z-30 origin-top overflow-hidden rounded-xl border border-line/10 bg-raised shadow-2xl shadow-black/50"
          >
            <ul ref={listRef} id={listId} role="listbox" className="max-h-72 overflow-y-auto p-1">
              {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-faint">No sector matches “{query}”</li>}
              {shown.map((m, i) => (
                <li key={m} id={`${listId}-${i}`} data-idx={i} role="option" aria-selected={m === value}
                  onPointerDown={e => e.preventDefault()}
                  onClick={() => pick(m)}
                  onMouseEnter={() => setActive(i)}
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 font-mono text-[13px] ${
                    i === active ? 'bg-line/[0.06] text-ink' : 'text-muted'}`}>
                  {m}
                  {m === value && <Check className="size-3.5 text-accent" />}
                </li>
              ))}
            </ul>
            <div className="border-t border-line/[0.06] px-3 py-2 text-[11px] text-faint">
              {filtered.length > LIMIT ? `Showing ${LIMIT} of ${filtered.length.toLocaleString()} — keep typing to narrow` : `${filtered.length.toLocaleString()} sectors`}
              <span className="float-right hidden sm:inline">↑↓ navigate · ↵ select</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
