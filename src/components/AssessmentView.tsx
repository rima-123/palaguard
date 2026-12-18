import { useState } from 'react';
import { useApp } from '../lib/app-context';
import { dayLabel, hhmm, temp } from '../lib/format';
import type { Assessment, Night } from '../lib/types';
import { NightChart } from './NightChart';
import { Card, LEVEL_STYLE, RiskBadge } from './ui';

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`num mt-0.5 ${strong ? 'text-2xl font-bold' : 'text-lg font-semibold'}`}>{value}</dd>
    </div>
  );
}

/** A 0 to 100 meter. Used for the three drivers of radiative cooling. */
function Driver({ label, value, pct, good }: { label: string; value: string; pct: number; good: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-ink-soft">{label}</span>
        <span className="num font-semibold">{value}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-line/60" aria-hidden="true">
        <div className={`h-full rounded-full ${good ? 'bg-safe' : 'bg-high'}`} style={{ width: `${Math.max(4, Math.min(100, pct))}%` }} />
      </div>
    </div>
  );
}

function NightDetail({ night }: { night: Night }) {
  const { t, tr } = useApp();
  const s = LEVEL_STYLE[night.level];
  return (
    <div className="grid items-start gap-4 lg:grid-cols-5">
      <Card className="overflow-hidden lg:col-span-3">
        <div className={`h-1.5 ${s.bar}`} aria-hidden="true" />
        <div className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <RiskBadge level={night.level} />
            {night.frostType && <span className={`text-sm font-medium ${s.text}`}>{t(`night.type.${night.frostType}`)}</span>}
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
            {t('night.explain', {
              air: temp(night.minAirC),
              cloud: night.drivers.avgCloudPct,
              wind: night.drivers.avgWindMs,
              leaf: temp(night.minCanopyC),
              at: hhmm(night.minAt),
              crit: temp(night.criticalC),
            })}
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 sm:grid-cols-3">
            <Stat label={t('night.leaf')} value={temp(night.minCanopyC)} strong />
            <Stat label={t('night.air')} value={temp(night.minAirC)} strong />
            <Stat label={t('night.crit')} value={temp(night.criticalC)} strong />
            <Stat
              label={t('night.window')}
              value={night.window ? `${hhmm(night.window.start)}\u2013${hhmm(night.window.end)} (${night.window.hours} ${t('night.hours')})` : t('night.noWindow')}
            />
            <Stat label={t('night.sunset')} value={hhmm(night.sunset) || '\u2014'} />
            <Stat label={t('night.margin')} value={temp(night.marginC)} />
          </dl>
        </div>
      </Card>

      <div className="space-y-4 lg:col-span-2 lg:row-span-2">
        <Card className="p-4 sm:p-5">
          <h3 className="text-base font-semibold">{t('night.plan')}</h3>
          <ol className="mt-3 space-y-3">
            {night.actions.map((a, i) => (
              <li key={a.id} className="flex gap-3">
                <span
                  className={`num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    a.priority === 'high' ? 'bg-ink text-paper' : 'border border-line text-ink-soft'
                  }`}
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <div>
                  {a.by && (
                    <span className="num mb-1 inline-block rounded bg-watch-soft px-1.5 py-0.5 text-xs font-bold text-watch">
                      {a.by} {t('night.by')}
                    </span>
                  )}
                  <p className="text-[15px] leading-relaxed">{tr(a.text)}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="p-4 sm:p-5">
          <h3 className="text-base font-semibold">{t('night.why')}</h3>
          <div className="mt-3 space-y-3">
            <Driver label={t('night.cloud')} value={`${night.drivers.avgCloudPct}%`} pct={night.drivers.avgCloudPct} good={night.drivers.avgCloudPct >= 50} />
            <Driver label={t('night.wind')} value={`${night.drivers.avgWindMs} m/s`} pct={(night.drivers.avgWindMs / 5) * 100} good={night.drivers.avgWindMs >= 3} />
            <div className="flex items-baseline justify-between gap-2 border-t border-line pt-3 text-sm">
              <span className="text-ink-soft">{t('night.dew')}</span>
              <span className="num font-semibold">{temp(night.drivers.minDewC)}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="text-ink-soft">{t('night.gap')}</span>
              <span className="num font-semibold">{temp(night.drivers.radiativeGapC)}</span>
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-4 sm:p-5 lg:col-span-3">
        <h3 className="text-base font-semibold">{t('chart.title')}</h3>
        <div className="mt-2">
          <NightChart night={night} />
        </div>
      </Card>
    </div>
  );
}

export function AssessmentView({ assessment }: { assessment: Assessment }) {
  const { t, lang } = useApp();
  const [selected, setSelected] = useState(0);
  const nights = assessment.nights;
  if (nights.length === 0) return <p className="rounded-xl border border-line bg-card p-5 text-muted">{t('night.noNights')}</p>;
  const idx = Math.min(selected, nights.length - 1);

  return (
    <section aria-live="polite">
      {assessment.simulated && (
        <p className="sim-stripes mb-4 rounded-lg border border-watch/40 px-3 py-2 text-sm font-semibold text-ink">{t('sim.banner')}</p>
      )}

      <div role="tablist" aria-label={t('dash.outlook')} className="grid grid-cols-3 gap-2 sm:gap-3">
        {nights.map((n, i) => {
          const active = i === idx;
          return (
            <button
              key={n.date}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelected(i)}
              className={`rounded-xl border p-2.5 text-left transition-colors sm:p-4 ${
                active ? 'border-ink bg-card shadow-[inset_0_-3px_0_0_var(--color-ink)]' : 'border-line bg-card/60 hover:border-ink-soft'
              }`}
            >
              <span className="block text-xs text-muted">{i === 0 ? t('night.tonight') : t('night.select')}</span>
              <span className="block text-sm font-semibold sm:text-base">{dayLabel(n.date, lang)}</span>
              <span className={`num mt-1 block text-xl font-bold sm:text-2xl ${LEVEL_STYLE[n.level].text}`}>{temp(n.minCanopyC)}</span>
              <span className={`mt-1 block text-[11px] font-semibold leading-tight sm:hidden ${LEVEL_STYLE[n.level].text}`}>{t(`lvl.${n.level}`)}</span>
              <span className="mt-1.5 hidden sm:block">
                <RiskBadge level={n.level} size="sm" />
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4" role="tabpanel">
        <NightDetail night={nights[idx]} />
      </div>

      <p className="mt-4 text-xs leading-relaxed text-muted">
        {t('meta.disclaimer')} {t('meta.source')}: {assessment.simulated ? t('dash.alert.sim') : 'Open-Meteo'} {'\u00b7'} {t('meta.model')} v
        {assessment.modelVersion} {'\u00b7'} {t('meta.at')} {assessment.generatedForLocalTime.replace('T', ' ')} {t('meta.local')} ({assessment.timezone})
      </p>
    </section>
  );
}
