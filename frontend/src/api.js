// Override with VITE_API_BASE in frontend/.env.local (e.g. VITE_API_BASE=http://192.168.1.10:8000)
export const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000'

export async function getHealth() {
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 4000)
    const res = await fetch(`${BASE}/`, { signal: ctrl.signal })
    clearTimeout(t)
    return res.ok
  } catch {
    return false
  }
}

export async function getSatelliteMaps() {
  const res = await fetch(`${BASE}/satellite-maps`)
  if (!res.ok) throw new Error('Failed to fetch maps')
  return res.json()          // { maps: string[] }
}

export async function analyzeSatellite(filename) {
  const res = await fetch(`${BASE}/analyze-satellite?filename=${encodeURIComponent(filename)}`, {
    method: 'POST',
  })
  if (!res.ok) throw new Error(res.status === 404 ? 'Image pair not found on the server' : 'Satellite analysis failed')
  return res.json()
  // { similarity_score, changes_detected, diff_image_url }
}

export async function analyzeVideo(file, onProgress) {
  const formData = new FormData()
  formData.append('file', file)

  // Fetch with progress via XHR
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${BASE}/analyze-video`)

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    }

    xhr.onload = () => {
      if (xhr.status === 200) {
        try { resolve(JSON.parse(xhr.responseText)) }
        catch { reject(new Error('Invalid response')) }
      } else {
        reject(new Error(`Server error: ${xhr.status}`))
      }
    }

    xhr.onerror = () => reject(new Error(`Network error — is the backend running at ${BASE}?`))
    xhr.send(formData)
  })
}
