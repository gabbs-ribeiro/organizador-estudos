import test from 'node:test'
import assert from 'node:assert/strict'
import { parseWeather, localClock, WEATHER_URL } from '../src/lib/weather.js'

test('weather uses configured Curitiba coordinates and validates real numeric readings', () => {
  const url = new URL(WEATHER_URL)
  assert.equal(url.searchParams.get('timezone'), 'America/Sao_Paulo')
  assert.equal(url.searchParams.get('latitude'), '-25.4284')
  assert.deepEqual(parseWeather({ current: { temperature_2m: 0, weather_code: 3, is_day: 0, other: true } }), { temperature_2m: 0, weather_code: 3, is_day: 0 })
  for (const bad of [null, {}, { current: { temperature_2m: null, weather_code: 0, is_day: 1 } }, { current: { temperature_2m: 20 } }]) {
    assert.throws(() => parseWeather(bad))
  }
})

test('clock uses Brazilian local timezone with 24-hour formatting', () => {
  assert.equal(localClock(new Date('2026-12-22T21:05:00Z')), '18:05')
  assert.equal(localClock(new Date('2026-12-22T03:00:00Z')), '00:00')
})
