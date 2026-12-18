import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateCanopyC, levelFromMargin, splitNights, assess, addDays, MODEL } from '../src/engine/frost.mjs';
import { buildScenarioForecast } from '../src/engine/scenarios.mjs';
import { buildActions } from '../src/engine/advice.mjs';
import { getCritical, listCrops } from '../src/engine/crops.mjs';

test('clear calm dry night makes the canopy much colder than the air', () => {
  const c = estimateCanopyC({ airC: 2, dewC: -6, windMs: 0.3, cloudPct: 0 });
  assert.ok(c < -1.5 && c > -2.5, `got ${c}`);
});

test('overcast sky removes almost all radiative cooling', () => {
  const c = estimateCanopyC({ airC: 2, dewC: -6, windMs: 0.3, cloudPct: 100 });
  assert.equal(c, 2 - MODEL.baseDepressionC);
});

test('wind above the threshold removes radiative cooling', () => {
  const c = estimateCanopyC({ airC: 2, dewC: -6, windMs: 4, cloudPct: 0 });
  assert.equal(c, 2 - MODEL.baseDepressionC);
});

test('cooling below the dew point is damped', () => {
  const dry = estimateCanopyC({ airC: 2, dewC: -10, windMs: 0.3, cloudPct: 0 });
  const moist = estimateCanopyC({ airC: 2, dewC: 1.5, windMs: 0.3, cloudPct: 0 });
  assert.ok(moist > dry);
  assert.ok(moist < 1.5);
});

test('canopy estimate is never warmer than the air', () => {
  for (const cloudPct of [0, 50, 100])
    for (const windMs of [0, 1, 2, 5])
      for (const dewC of [-10, 0, 4]) {
        const c = estimateCanopyC({ airC: 5, dewC: Math.min(dewC, 5), windMs, cloudPct });
        assert.ok(c <= 5);
      }
});

test('risk bands', () => {
  assert.equal(levelFromMargin(-0.1), 'severe');
  assert.equal(levelFromMargin(0), 'high');
  assert.equal(levelFromMargin(1.4), 'high');
  assert.equal(levelFromMargin(1.5), 'watch');
  assert.equal(levelFromMargin(3.4), 'watch');
  assert.equal(levelFromMargin(3.5), 'none');
});

test('addDays crosses month and year ends', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
});

test('splitNights returns three complete nights of 16 hours', () => {
  const f = buildScenarioForecast('severe-frost', '2026-12-18');
  const nights = splitNights(f.hours, f.nowLocal);
  assert.equal(nights.length, 3);
  assert.deepEqual(nights.map((n) => n.evening), ['2026-12-18', '2026-12-19', '2026-12-20']);
  for (const n of nights) {
    assert.equal(n.hours.length, 16);
    assert.equal(n.hours[0].time.slice(11), '18:00');
    assert.equal(n.hours.at(-1).time.slice(11), '09:00');
  }
});

test('a night that is still in progress after midnight is kept, a finished one is dropped', () => {
  const f = buildScenarioForecast('severe-frost', '2026-12-18');
  const during = splitNights(f.hours, '2026-12-19T02:00');
  assert.equal(during[0].evening, '2026-12-18');
  const after = splitNights(f.hours, '2026-12-19T10:00');
  assert.equal(after[0].evening, '2026-12-19');
});

test('severe scenario: potato is severe tonight although air stays above zero', () => {
  const f = buildScenarioForecast('severe-frost', '2026-12-18');
  const [n1, n2, n3] = assess(f, getCritical('potato', 'vegetative'));
  assert.equal(n1.level, 'severe');
  assert.ok(n1.minAirC > 0, 'air forecast alone would not show frost');
  assert.ok(n1.minCanopyC < -1);
  assert.equal(n1.frostType, 'black');
  assert.ok(n1.window && n1.window.hours >= 1);
  assert.equal(n1.sunset, '2026-12-18T17:28');
  assert.equal(n2.level, 'watch');
  assert.equal(n3.level, 'none');
  assert.equal(n3.window, null);
});

test('same cold air, but wind keeps the crop out of the severe band', () => {
  const f = buildScenarioForecast('windy-cold', '2026-12-18');
  const [n1] = assess(f, getCritical('potato', 'vegetative'));
  assert.notEqual(n1.level, 'severe');
  assert.ok(n1.drivers.radiativeGapC <= 0.6);
});

test('hardy stage is safe on the same night that kills a tender one', () => {
  const f = buildScenarioForecast('severe-frost', '2026-12-18');
  assert.equal(assess(f, getCritical('wheat', 'tillering'))[0].level, 'none');
  assert.equal(assess(f, getCritical('wheat', 'heading_flowering'))[0].level, 'severe');
});

test('cloudy scenario needs no action', () => {
  const f = buildScenarioForecast('cloudy-mild', '2026-12-18');
  const nights = assess(f, getCritical('tomato', 'vegetative'));
  assert.ok(nights.every((n) => n.level === 'none'));
  assert.equal(buildActions(nights[0], 'tomato')[0].id, 'all_clear');
});

test('severe plan leads with irrigation before sunset and has both languages', () => {
  const f = buildScenarioForecast('severe-frost', '2026-12-18');
  const [n1] = assess(f, getCritical('tomato', 'flowering_fruiting'));
  const actions = buildActions(n1, 'tomato');
  assert.equal(actions[0].id, 'irrigate');
  assert.equal(actions[0].by, '17:28');
  const ids = actions.map((a) => a.id);
  for (const id of ['cover', 'harvest', 'black_frost', 'morning_check']) assert.ok(ids.includes(id), id);
  for (const a of actions) {
    assert.ok(a.text.en.length > 10);
    assert.ok(a.text.hi.length > 10);
  }
});

test('catalogue is well formed', () => {
  for (const c of listCrops()) {
    assert.ok(c.name.en && c.name.hi);
    assert.ok(c.stages.length >= 1);
    for (const s of c.stages) assert.equal(typeof s.criticalC, 'number');
  }
  assert.equal(getCritical('nope', 'x'), null);
  assert.equal(getCritical('potato', 'nope'), null);
});
