import { useEffect, useState } from 'react'

export default function LiveClock() {
  const [t, setT] = useState(() => new Date())

  useEffect(() => {
    let interval
    // Align ticks to the second boundary so the display never skips.
    const timeout = setTimeout(() => {
      setT(new Date())
      interval = setInterval(() => setT(new Date()), 1000)
    }, 1000 - new Date().getMilliseconds())
    return () => { clearTimeout(timeout); clearInterval(interval) }
  }, [])

  const time = t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
  const secs = String(t.getSeconds()).padStart(2, '0')
  const date = t.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })

  return (
    <time dateTime={t.toISOString()} className="flex items-baseline gap-2 font-mono tabular-nums">
      <span className="text-sm font-medium text-ink">
        {time}<span className="text-faint">:{secs}</span>
      </span>
      <span className="hidden text-[11px] uppercase text-faint sm:inline">{date}</span>
    </time>
  )
}
