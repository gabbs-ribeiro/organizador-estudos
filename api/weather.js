import { WEATHER_URL, parseWeather } from '../src/lib/weather.js'

// Fixed configured city only: no user location, API key or arbitrary proxy URL.
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Método não permitido.' })
  try {
    const response = await fetch(WEATHER_URL, { signal: AbortSignal.timeout(7000) })
    if (!response.ok) throw new Error('Clima indisponível')
    const current = parseWeather(await response.json())
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=600, stale-while-revalidate=120')
    return res.status(200).json({ current })
  } catch {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(503).json({ error: 'Clima temporariamente indisponível.' })
  }
}
