import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { analyzeSatellite, analyzeVideo, getHealth, getSatelliteMaps } from '../api'

const MissionContext = createContext(null)

/**
 * App-wide state. Analyses live here (not in the pages) so a run keeps going
 * and its result stays visible when the user navigates between pages.
 */
export function MissionProvider({ children }) {
  // ── Backend health ────────────────────────────────────────────────────────
  const [backend, setBackend] = useState('checking') // checking | online | offline
  useEffect(() => {
    let alive = true
    const ping = () => getHealth().then(ok => alive && setBackend(ok ? 'online' : 'offline'))
    ping()
    const id = setInterval(ping, 10000)
    return () => { alive = false; clearInterval(id) }
  }, [])

  // ── Satellite ─────────────────────────────────────────────────────────────
  const [maps, setMaps]           = useState([])
  const [mapsState, setMapsState] = useState('loading') // loading | ready | error
  const [sector, setSector]       = useState('')
  const [sat, setSat]             = useState({ status: 'idle', result: null, error: null, sector: null })

  const loadMaps = useCallback(() => {
    setMapsState('loading')
    getSatelliteMaps()
      .then(d => { setMaps(d.maps || []); setMapsState('ready') })
      .catch(() => setMapsState('error'))
  }, [])
  useEffect(loadMaps, [loadMaps])
  // Retry the map list automatically once the backend comes back.
  useEffect(() => { if (backend === 'online' && mapsState === 'error') loadMaps() }, [backend, mapsState, loadMaps])

  const runSatellite = useCallback(async (name) => {
    setSat({ status: 'running', result: null, error: null, sector: name })
    const started = performance.now()
    try {
      const result = await analyzeSatellite(name)
      setSat({ status: 'done', result, error: null, sector: name, ms: performance.now() - started, at: new Date() })
    } catch (e) {
      setSat({ status: 'error', result: null, error: e.message, sector: name })
    }
  }, [])

  // ── Video ─────────────────────────────────────────────────────────────────
  const [file, setFileRaw] = useState(null)
  const [vid, setVid]      = useState({ status: 'idle', upload: 0, result: null, error: null })
  const startedRef         = useRef(0)

  const setFile = useCallback(f => {
    setFileRaw(f)
    setVid({ status: 'idle', upload: 0, result: null, error: null })
  }, [])

  const runVideo = useCallback(async () => {
    if (!file) return
    startedRef.current = performance.now()
    setVid({ status: 'uploading', upload: 0, result: null, error: null, startedAt: Date.now() })
    try {
      const result = await analyzeVideo(file, pct =>
        setVid(v => ({ ...v, upload: pct, status: pct >= 100 ? 'processing' : 'uploading' })))
      setVid(v => ({ ...v, status: 'done', result, ms: performance.now() - startedRef.current, at: new Date() }))
    } catch (e) {
      setVid(v => ({ ...v, status: 'error', error: e.message }))
    }
  }, [file])

  const value = {
    backend,
    maps, mapsState, loadMaps, sector, setSector, sat, runSatellite,
    file, setFile, vid, runVideo,
  }
  return <MissionContext.Provider value={value}>{children}</MissionContext.Provider>
}

export const useMission = () => useContext(MissionContext)
