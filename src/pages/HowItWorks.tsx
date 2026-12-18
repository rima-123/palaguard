import { useApp } from '../lib/app-context';
import { temp } from '../lib/format';
import type { Level } from '../lib/types';
import { Card, RiskBadge } from '../components/ui';

export function HowItWorks() {
  const { t, tr, catalog } = useApp();
  const m = catalog?.model ?? {};
  const vars = {
    base: String(m.baseDepressionC),
    max: String(m.maxRadiativeDepressionC),
    wfull: String(m.windFullEffectMs),
    wnone: String(m.windNoEffectMs),
    high: String(m.highBelowMarginC),
    watch: String(m.watchBelowMarginC),
  };
  const bands: [Level, 'how.b.severe' | 'how.b.high' | 'how.b.watch' | 'how.b.none'][] = [
    ['severe', 'how.b.severe'],
    ['high', 'how.b.high'],
    ['watch', 'how.b.watch'],
    ['none', 'how.b.none'],
  ];
  const steps = ['how.m.1', 'how.m.2', 'how.m.3', 'how.m.4', 'how.m.5'] as const;
  const limits = ['how.l.1', 'how.l.2', 'how.l.3', 'how.l.4'] as const;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold">{t('how.title')}</h1>
        <p className="mt-1 text-ink-soft">{t('how.lead')}</p>
      </div>

      <Card className="p-5">
        <h2 className="text-xl font-bold">{t('how.m.t')}</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-ink-soft">
          {steps.map((k) => (
            <li key={k}>{t(k, vars)}</li>
          ))}
        </ol>
      </Card>

      <Card className="p-5">
        <h2 className="text-xl font-bold">{t('how.b.t')}</h2>
        <ul className="mt-3 space-y-2">
          {bands.map(([level, key]) => (
            <li key={level} className="flex flex-wrap items-center gap-3 text-[15px]">
              <span className="w-40 shrink-0">
                <RiskBadge level={level} size="sm" />
              </span>
              <span className="text-ink-soft">{t(key, vars)}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-5">
        <h2 className="text-xl font-bold">{t('how.c.t')}</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[360px] text-left text-[15px]">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{t('how.c.crop')}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{t('how.c.stage')}</th>
                <th scope="col" className="py-2 font-medium">{t('how.c.temp')}</th>
              </tr>
            </thead>
            <tbody>
              {catalog?.crops.flatMap((c) =>
                c.stages.map((s, i) => (
                  <tr key={`${c.id}-${s.id}`} className="border-b border-line/60">
                    <td className="py-2 pr-3 font-medium">{i === 0 ? tr(c.name) : ''}</td>
                    <td className="py-2 pr-3 text-ink-soft">{tr(s.name)}</td>
                    <td className="num py-2 font-semibold">{temp(s.criticalC)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="border-watch/40 bg-watch-soft/40 p-5">
        <h2 className="text-xl font-bold">{t('how.l.t')}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink-soft">
          {limits.map((k) => (
            <li key={k}>{t(k)}</li>
          ))}
        </ul>
      </Card>

      <Card className="p-5">
        <h2 className="text-xl font-bold">{t('how.d.t')}</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{t('how.d.1')}</p>
      </Card>
    </div>
  );
}
