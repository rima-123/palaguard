/**
 * PalaGuard frost engine.
 *
 * Pure functions, no I/O. Takes an hourly forecast and a crop stage, returns
 * a night by night frost assessment.
 *
 * Why not just use the forecast minimum temperature?
 * Weather forecasts give AIR temperature at 2 m height. On clear, calm nights
 * leaves lose heat by radiation to the sky and become several degrees colder
 * than the air around them (radiative frost). That is why crops freeze on
 * nights when the forecast says +2 or +3 deg C. This engine estimates that
 * leaf (canopy) temperature from cloud cover, wind and dew point.
 *
 * The model is a transparent heuristic, not a calibrated physical model.
 * Every constant is listed in MODEL below and explained in docs/ARCHITECTURE.md.
 */

export const MODEL = {
  version: '1.0.0',
  // Night is evaluated from 18:00 on the evening date to 09:00 next morning.
  nightStartHour: 18,
  nightEndHour: 9,
  // Leaves are always slightly colder than 2 m air at night.
  baseDepressionC: 0.5,
  // Extra cooling under a fully clear sky with still, dry air.
  maxRadiativeDepressionC: 3.5,
  // Wind mixes warmer air down. No radiative effect at or above this speed.
  windNoEffectMs: 3.0,
  // Full radiative effect at or below this speed.
  windFullEffectMs: 0.5,
  // Dry air (large gap between air temp and dew point) radiates more freely.
  dryGapFullC: 8.0,
  dryWeightMin: 0.6,
  // Once a leaf cools below the dew point, dew or frost forms and releases
  // heat, so further cooling is slowed. Only this share of the excess counts.
  belowDewShare: 0.5,
  // Risk bands on margin = min canopy temp minus crop critical temp.
  severeBelowMarginC: 0.0,
  highBelowMarginC: 1.5,
  watchBelowMarginC: 3.5,
  // Hours with canopy temp within this of the critical temp form the window.
  windowBufferC: 1.0,
};

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const round1 = (x) => Math.round(x * 10) / 10;

/** Estimated canopy temperature for one night hour. */
export function estimateCanopyC({ airC, dewC, windMs, cloudPct }) {
  const clear = 1 - clamp(cloudPct, 0, 100) / 100;
  const calm = clamp(
    (MODEL.windNoEffectMs - windMs) / (MODEL.windNoEffectMs - MODEL.windFullEffectMs),
    0,
    1,
  );
  const dryness = clamp((airC - dewC) / MODEL.dryGapFullC, 0, 1);
  const dryWeight = MODEL.dryWeightMin + (1 - MODEL.dryWeightMin) * dryness;
  const depression = MODEL.baseDepressionC + MODEL.maxRadiativeDepressionC * clear * calm * dryWeight;
  let canopy = airC - depression;
  if (canopy < dewC) {
    canopy = dewC - (dewC - canopy) * MODEL.belowDewShare;
  }
  return canopy;
}

export function levelFromMargin(marginC) {
  if (marginC < MODEL.severeBelowMarginC) return 'severe';
  if (marginC < MODEL.highBelowMarginC) return 'high';
  if (marginC < MODEL.watchBelowMarginC) return 'watch';
  return 'none';
}

export function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Split an hourly series into nights.
 * @param {Array<{time:string}>} hours local time strings "YYYY-MM-DDTHH:MM"
 * @param {string} nowLocal local time string of "now"
 * @param {number} maxNights
 */
export function splitNights(hours, nowLocal, maxNights = 3) {
  const byEvening = new Map();
  for (const h of hours) {
    const date = h.time.slice(0, 10);
    const hour = Number(h.time.slice(11, 13));
    let evening = null;
    if (hour >= MODEL.nightStartHour) evening = date;
    else if (hour <= MODEL.nightEndHour) evening = addDays(date, -1);
    if (!evening) continue;
    if (!byEvening.has(evening)) byEvening.set(evening, []);
    byEvening.get(evening).push(h);
  }
  const expected = 24 - MODEL.nightStartHour + MODEL.nightEndHour + 1;
  const nights = [];
  for (const [evening, list] of [...byEvening.entries()].sort()) {
    if (list.length < expected) continue; // incomplete night at the series edge
    const endTime = `${addDays(evening, 1)}T${String(MODEL.nightEndHour).padStart(2, '0')}:00`;
    if (endTime <= nowLocal) continue; // night already over
    list.sort((a, b) => (a.time < b.time ? -1 : 1));
    nights.push({ evening, hours: list });
    if (nights.length >= maxNights) break;
  }
  return nights;
}

/** Assess one night for one critical temperature. */
export function assessNight(night, criticalC, sunsetByDate = {}) {
  const hours = night.hours.map((h) => ({
    time: h.time,
    airC: round1(h.airC),
    dewC: round1(h.dewC),
    windMs: round1(h.windMs),
    cloudPct: Math.round(h.cloudPct),
    canopyC: round1(estimateCanopyC(h)),
  }));

  let min = hours[0];
  for (const h of hours) if (h.canopyC < min.canopyC) min = h;
  const minAirC = Math.min(...hours.map((h) => h.airC));
  const marginC = round1(min.canopyC - criticalC);
  const level = levelFromMargin(marginC);

  const inWindow = hours.filter((h) => h.canopyC <= criticalC + MODEL.windowBufferC);
  const window =
    level === 'none' || inWindow.length === 0
      ? null
      : { start: inWindow[0].time, end: inWindow[inWindow.length - 1].time, hours: inWindow.length };

  // White (hoar) frost: air is moist enough that ice crystals form on the leaf.
  // Black frost: air too dry for visible ice, tissue freezes with no warning.
  let frostType = null;
  if (min.canopyC <= 0 && level !== 'none') frostType = min.dewC >= min.canopyC - 0.5 ? 'hoar' : 'black';

  const avg = (k) => hours.reduce((s, h) => s + h[k], 0) / hours.length;

  return {
    date: night.evening,
    level,
    criticalC,
    minAirC: round1(minAirC),
    minCanopyC: min.canopyC,
    minAt: min.time,
    marginC,
    frostType,
    window,
    sunset: sunsetByDate[night.evening] ?? null,
    drivers: {
      avgCloudPct: Math.round(avg('cloudPct')),
      avgWindMs: round1(avg('windMs')),
      minDewC: Math.min(...hours.map((h) => h.dewC)),
      radiativeGapC: round1(minAirC - min.canopyC),
    },
    hours,
  };
}

/**
 * Full assessment.
 * @param {{hours:Array, nowLocal:string, sunsetByDate?:Object}} forecast
 * @param {number} criticalC
 */
export function assess(forecast, criticalC) {
  const nights = splitNights(forecast.hours, forecast.nowLocal);
  return nights.map((n) => assessNight(n, criticalC, forecast.sunsetByDate));
}
