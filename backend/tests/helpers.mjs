import { buildScenarioForecast } from '../src/engine/scenarios.mjs';

/** Build a synthetic response in the Open-Meteo forecast JSON shape. */
export function fakeOpenMeteoResponse(scenario = 'severe-frost', today = '2026-12-18') {
  const f = buildScenarioForecast(scenario, today);
  return {
    latitude: 27.18,
    longitude: 78.01,
    timezone: 'Asia/Kolkata',
    current: { time: `${today}T15:00`, temperature_2m: 17 },
    hourly: {
      time: f.hours.map((h) => h.time),
      temperature_2m: f.hours.map((h) => h.airC),
      dew_point_2m: f.hours.map((h) => h.dewC),
      wind_speed_10m: f.hours.map((h) => h.windMs),
      cloud_cover: f.hours.map((h) => h.cloudPct),
    },
    daily: {
      time: Object.keys(f.sunsetByDate),
      sunset: Object.values(f.sunsetByDate),
    },
  };
}

/** fetch() stand-in that serves the synthetic forecast and a geocoding hit. */
export function fakeFetch(scenario = 'severe-frost') {
  const calls = [];
  const impl = async (url) => {
    calls.push(String(url));
    if (String(url).includes('geocoding')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          results: [{ name: 'Agra', admin1: 'Uttar Pradesh', country: 'India', latitude: 27.18, longitude: 78.01 }],
        }),
      };
    }
    return { ok: true, status: 200, json: async () => fakeOpenMeteoResponse(scenario) };
  };
  impl.calls = calls;
  return impl;
}

export const DEVICE = 'test-device-0123456789';
