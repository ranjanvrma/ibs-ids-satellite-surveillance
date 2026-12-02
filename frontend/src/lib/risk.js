// Single source of truth for how threat levels look everywhere in the UI.
export const LEVELS = {
  'NORMAL':              { label: 'Normal',             tone: 'ok',     rank: 0 },
  'SUBJECT DETECTED':    { label: 'Subject detected',   tone: 'warn',   rank: 1 },
  'SUSPICIOUS BEHAVIOR': { label: 'Suspicious',         tone: 'alert',  rank: 2 },
  'HIGH THREAT':         { label: 'High threat',        tone: 'danger', rank: 3 },
  'CRITICAL ALARM':      { label: 'Critical alarm',     tone: 'danger', rank: 4 },
}

export const levelOf = level => LEVELS[level] || LEVELS.NORMAL

// Tailwind needs full class names at build time, so map tones explicitly.
export const TONE = {
  ok:     { text: 'text-ok',     bg: 'bg-ok/10',     border: 'border-ok/25',     dot: 'bg-ok',     rgb: 'var(--ok)' },
  warn:   { text: 'text-warn',   bg: 'bg-warn/10',   border: 'border-warn/25',   dot: 'bg-warn',   rgb: 'var(--warn)' },
  alert:  { text: 'text-alert',  bg: 'bg-alert/10',  border: 'border-alert/25',  dot: 'bg-alert',  rgb: 'var(--alert)' },
  danger: { text: 'text-danger', bg: 'bg-danger/10', border: 'border-danger/25', dot: 'bg-danger', rgb: 'var(--danger)' },
  accent: { text: 'text-accent', bg: 'bg-accent/10', border: 'border-accent/25', dot: 'bg-accent', rgb: 'var(--accent)' },
  muted:  { text: 'text-muted',  bg: 'bg-line/5',    border: 'border-line/10',   dot: 'bg-muted',  rgb: 'var(--muted)' },
}

// Satellite verdict from SSIM + change count.
export function satelliteVerdict(result) {
  if (!result) return null
  const n = result.changes_detected ?? 0
  if (n === 0)  return { label: 'Sector clear',        tone: 'ok' }
  if (n <= 3)   return { label: 'Minor changes',       tone: 'warn' }
  if (n <= 10)  return { label: 'Notable changes',     tone: 'alert' }
  return              { label: 'Significant activity', tone: 'danger' }
}

export const formatBytes = b =>
  b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.ceil(b / 1e3)} KB`

export const formatMs = ms =>
  ms == null ? '—' : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`

export const timeAgo = date => {
  if (!date) return ''
  const s = Math.round((Date.now() - date.getTime()) / 1000)
  if (s < 10) return 'just now'
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
