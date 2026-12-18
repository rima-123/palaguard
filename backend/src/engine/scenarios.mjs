/**
 * SIMULATED demo scenarios.
 *
 * These generate synthetic hourly weather so the product can be demonstrated
 * on days when no real frost is forecast. They are never mixed with live data
 * and every response built from them is marked source: "simulated".
 */
import { addDays } from './frost.mjs';

export const SCENARIOS = {
  'severe-frost': {
    name: { en: 'Simulated: clear, calm, severe frost night', hi: 'सिमुलेटेड: साफ, शांत, तेज़ पाले वाली रात' },
    // [min air temp, cloud %, wind m/s, dew point] for each of 3 nights
    nights: [
      { minAir: 1.2, cloud: 3, wind: 0.6, dew: -3.5 },
      { minAir: 2.8, cloud: 15, wind: 1.2, dew: -1.0 },
      { minAir: 5.5, cloud: 60, wind: 2.2, dew: 2.0 },
    ],
  },
  'cloudy-mild': {
    name: { en: 'Simulated: cloudy, mild night', hi: 'सिमुलेटेड: बादलों वाली हल्की रात' },
    nights: [
      { minAir: 7.5, cloud: 90, wind: 1.5, dew: 6.0 },
      { minAir: 8.0, cloud: 85, wind: 2.0, dew: 6.5 },
      { minAir: 6.5, cloud: 70, wind: 1.8, dew: 5.0 },
    ],
  },
  'windy-cold': {
    name: { en: 'Simulated: cold but windy night', hi: 'सिमुलेटेड: ठंडी पर हवादार रात' },
    nights: [
      { minAir: 1.5, cloud: 10, wind: 4.5, dew: -4.0 },
      { minAir: 2.0, cloud: 10, wind: 3.8, dew: -3.0 },
      { minAir: 3.0, cloud: 20, wind: 1.0, dew: -2.0 },
    ],
  },
};

export function listScenarios() {
  return Object.entries(SCENARIOS).map(([id, s]) => ({ id, name: s.name }));
}

const pad = (n) => String(n).padStart(2, '0');

/**
 * Build a forecast object in the same shape as weather.mjs returns.
 * @param {string} id scenario id
 * @param {string} today local date "YYYY-MM-DD"
 */
export function buildScenarioForecast(id, today) {
  const sc = SCENARIOS[id];
  if (!sc) return null;
  const hours = [];
  const sunsetByDate = {};
  for (let d = 0; d < 4; d++) {
    const date = addDays(today, d);
    sunsetByDate[date] = `${date}T17:28`;
    for (let h = 0; h < 24; h++) {
      // Hours 0 to 9 belong to the night that started the evening before.
      const nightIdx = h <= 9 ? d - 1 : d;
      const n = sc.nights[Math.min(Math.max(nightIdx, 0), sc.nights.length - 1)];
      const dayMax = n.minAir + 16;
      // Simple diurnal curve: minimum near 06:00, maximum near 14:00.
      let frac;
      if (h >= 6 && h <= 14) frac = (h - 6) / 8;
      else if (h > 14) frac = 1 - (h - 14) / 16;
      else frac = 1 - (h + 10) / 16;
      const airC = n.minAir + (dayMax - n.minAir) * Math.max(0, frac);
      hours.push({
        time: `${date}T${pad(h)}:00`,
        airC: Math.round(airC * 10) / 10,
        dewC: Math.min(n.dew, airC - 0.5),
        windMs: n.wind,
        cloudPct: n.cloud,
      });
    }
  }
  return {
    source: 'simulated',
    scenario: id,
    timezone: 'Asia/Kolkata',
    nowLocal: `${today}T15:00`,
    hours,
    sunsetByDate,
  };
}
