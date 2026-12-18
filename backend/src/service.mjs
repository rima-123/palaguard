/**
 * Application logic shared by the API handler and the scheduled handler.
 */
import { assess, MODEL } from './engine/frost.mjs';
import { buildActions } from './engine/advice.mjs';
import { getCritical } from './engine/crops.mjs';
import { buildScenarioForecast, SCENARIOS } from './engine/scenarios.mjs';
import { fetchForecast } from './weather.mjs';

/** Today's date in India Standard Time, used only for simulated scenarios. */
export function todayIST(now = Date.now()) {
  return new Date(now + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

/**
 * @param {{lat:number, lon:number, crop:string, stage:string, scenario?:string}} input
 * @param {{fetchImpl?:Function, forecastCache?:Map}} deps
 */
export async function assessField(input, deps = {}) {
  const criticalC = getCritical(input.crop, input.stage);
  let forecast;
  if (input.scenario && SCENARIOS[input.scenario]) {
    forecast = buildScenarioForecast(input.scenario, todayIST());
  } else {
    // Fields within about 1 km share one upstream call inside a batch run.
    const key = `${input.lat.toFixed(2)},${input.lon.toFixed(2)}`;
    const cache = deps.forecastCache;
    if (cache?.has(key)) forecast = cache.get(key);
    else {
      forecast = await fetchForecast(input.lat, input.lon, deps.fetchImpl);
      cache?.set(key, forecast);
    }
  }
  const nights = assess(forecast, criticalC).map((n) => ({ ...n, actions: buildActions(n, input.crop) }));
  return {
    source: forecast.source,
    scenario: forecast.scenario ?? null,
    simulated: forecast.source === 'simulated',
    timezone: forecast.timezone,
    generatedForLocalTime: forecast.nowLocal,
    location: { lat: input.lat, lon: input.lon },
    crop: input.crop,
    stage: input.stage,
    criticalC,
    modelVersion: MODEL.version,
    nights,
  };
}

/**
 * Evaluate tonight for a list of fields and store an alert for each field at
 * watch level or above. Used by the daily schedule and the "run now" button.
 */
export async function runCheck(store, fields, opts = {}) {
  const forecastCache = new Map();
  const summary = { checked: 0, alerts: 0, failed: 0, results: [] };
  for (const f of fields) {
    try {
      const a = await assessField(
        { lat: f.lat, lon: f.lon, crop: f.crop, stage: f.stage, scenario: opts.scenario },
        { fetchImpl: opts.fetchImpl, forecastCache },
      );
      const tonight = a.nights[0];
      summary.checked++;
      if (!tonight) continue;
      summary.results.push({ fieldId: f.id, level: tonight.level, date: tonight.date });
      if (tonight.level === 'none') continue;
      await store.putAlert(f.deviceId, {
        fieldId: f.id,
        fieldName: f.name,
        crop: f.crop,
        stage: f.stage,
        date: tonight.date,
        level: tonight.level,
        minAirC: tonight.minAirC,
        minCanopyC: tonight.minCanopyC,
        criticalC: tonight.criticalC,
        window: tonight.window,
        frostType: tonight.frostType,
        topAction: tonight.actions[0]?.text ?? null,
        simulated: a.simulated,
        trigger: opts.trigger ?? 'manual',
        createdAt: new Date().toISOString(),
      });
      summary.alerts++;
    } catch (err) {
      summary.failed++;
      console.error('check failed', { fieldId: f.id, error: err.message });
    }
  }
  return summary;
}
