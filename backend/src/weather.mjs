/**
 * Open-Meteo client (https://open-meteo.com, data licensed CC BY 4.0).
 * No API key is needed. Free tier is for non-commercial use.
 */

const FORECAST_URL = process.env.OPEN_METEO_FORECAST_URL || 'https://api.open-meteo.com/v1/forecast';
const GEOCODE_URL = process.env.OPEN_METEO_GEOCODE_URL || 'https://geocoding-api.open-meteo.com/v1/search';
const TIMEOUT_MS = 8000;

export class UpstreamError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UpstreamError';
  }
}

async function getJson(url, fetchImpl) {
  let res;
  try {
    res = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    throw new UpstreamError(`Weather service unreachable: ${err.name}`);
  }
  if (!res.ok) throw new UpstreamError(`Weather service returned HTTP ${res.status}`);
  try {
    return await res.json();
  } catch {
    throw new UpstreamError('Weather service returned invalid JSON');
  }
}

/** Convert an Open-Meteo forecast response to the engine's input shape. */
export function parseForecast(json) {
  const h = json?.hourly;
  if (!h || !Array.isArray(h.time)) throw new UpstreamError('Weather response has no hourly data');
  const need = ['temperature_2m', 'dew_point_2m', 'wind_speed_10m', 'cloud_cover'];
  for (const k of need) {
    if (!Array.isArray(h[k]) || h[k].length !== h.time.length) {
      throw new UpstreamError(`Weather response is missing ${k}`);
    }
  }
  const hours = [];
  for (let i = 0; i < h.time.length; i++) {
    const airC = h.temperature_2m[i];
    const dewC = h.dew_point_2m[i];
    const windMs = h.wind_speed_10m[i];
    const cloudPct = h.cloud_cover[i];
    if ([airC, dewC, windMs, cloudPct].some((v) => typeof v !== 'number')) continue; // skip gaps
    hours.push({ time: h.time[i], airC, dewC, windMs, cloudPct });
  }
  const sunsetByDate = {};
  const d = json.daily;
  if (d && Array.isArray(d.time) && Array.isArray(d.sunset)) {
    d.time.forEach((date, i) => {
      if (d.sunset[i]) sunsetByDate[date] = d.sunset[i];
    });
  }
  const nowLocal = json.current?.time ?? hours[0]?.time;
  if (!nowLocal) throw new UpstreamError('Weather response has no usable hours');
  return {
    source: 'open-meteo',
    timezone: json.timezone ?? 'unknown',
    nowLocal,
    hours,
    sunsetByDate,
  };
}

export async function fetchForecast(lat, lon, fetchImpl = fetch) {
  const p = new URLSearchParams({
    latitude: lat.toFixed(3),
    longitude: lon.toFixed(3),
    hourly: 'temperature_2m,dew_point_2m,wind_speed_10m,cloud_cover',
    daily: 'sunset',
    current: 'temperature_2m',
    wind_speed_unit: 'ms',
    timezone: 'auto',
    past_days: '1',
    forecast_days: '4',
  });
  return parseForecast(await getJson(`${FORECAST_URL}?${p}`, fetchImpl));
}

export async function geocode(query, fetchImpl = fetch) {
  const p = new URLSearchParams({ name: query, count: '6', language: 'en', format: 'json' });
  const json = await getJson(`${GEOCODE_URL}?${p}`, fetchImpl);
  return (json.results ?? []).map((r) => ({
    name: r.name,
    region: [r.admin2, r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude,
  }));
}
