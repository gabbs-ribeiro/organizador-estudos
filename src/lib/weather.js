import { CITY } from './config.js'

export const WEATHER_URL = `https://api.open-meteo.com/v1/forecast?latitude=${CITY.lat}&longitude=${CITY.lon}&current=temperature_2m,weather_code,is_day&timezone=${encodeURIComponent(CITY.tz)}`

export function parseWeather(response) {
  const current = response?.current
  if (!current || !Number.isFinite(current.temperature_2m) ||
      !Number.isInteger(current.weather_code) || ![0, 1].includes(current.is_day)) {
    throw new Error('Dados meteorológicos indisponíveis.')
  }
  return {
    temperature_2m: current.temperature_2m,
    weather_code: current.weather_code,
    is_day: current.is_day,
  }
}

export function localClock(date = new Date()) {
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: CITY.tz })
}
