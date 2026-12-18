import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { temp } from '../lib/format';
import { Button, ButtonLink, Card } from '../components/ui';

/** Two thermometers: same air temperature, different leaf temperature. Values come from the model constants. */
function Comparison() {
  const { t, catalog } = useApp();
  const m = catalog?.model ?? {};
  const air = 2;
  const base = Number(m.baseDepressionC ?? 0.5);
  const max = Number(m.maxRadiativeDepressionC ?? 3.5);
  const clearLeaf = air - base - max;
  const cloudyLeaf = air - base;
  // Number line from -3 to +3 deg C. Air sits above the line, leaf below, so labels never collide.
  const pct = (v: number) => ((v + 3) / 6) * 100;
  const mark = (v: number, text: string, cls: string, dot: string, above: boolean) => (
    <div
      className={`absolute flex items-center gap-1.5 whitespace-nowrap ${above ? 'bottom-[calc(50%+8px)]' : 'top-[calc(50%+8px)]'} ${cls}`}
      style={pct(v) > 50 ? { right: `calc(${100 - pct(v)}% - 6px)`, flexDirection: 'row-reverse' } : { left: `calc(${pct(v)}% - 6px)` }}
    >
      <span className={`h-3 w-3 rounded-full ${dot}`} aria-hidden="true" />
      <span className="num text-sm">{text}</span>
    </div>
  );
  const col = (label: string, leaf: number, danger: boolean) => (
    <div className="flex-1">
      <p className="text-sm font-semibold">{label}</p>
      <div className="relative mt-2 h-24 rounded-lg border border-line bg-white">
        <div className="absolute inset-x-0 top-1/2 border-t border-muted/50" aria-hidden="true" />
        <div className="absolute inset-y-0 border-l border-dashed border-muted/60" style={{ left: `${pct(0)}%` }} aria-hidden="true" />
        <span className="num absolute top-1 ml-1 text-[11px] text-muted" style={{ left: `${pct(0)}%` }} aria-hidden="true">
          0{'\u00b0'}C
        </span>
        {mark(air, `${t('land.why.air')} ${temp(air)}`, 'text-ink-soft', 'bg-muted', true)}
        {mark(leaf, `${t('land.why.leaf')} ${temp(leaf)}`, `font-bold ${danger ? 'text-severe' : 'text-safe'}`, danger ? 'bg-severe' : 'bg-safe', false)}
      </div>
    </div>
  );
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">{t('land.why.same')}</p>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:gap-3">
        {col(t('land.why.clear'), clearLeaf, true)}
        {col(t('land.why.windy'), cloudyLeaf, false)}
      </div>
      <p className="mt-3 text-xs text-muted">{t('land.why.note')}</p>
    </Card>
  );
}

export function Landing() {
  const { t, setScenario } = useApp();
  const navigate = useNavigate();
  const steps = [
    ['land.s1.t', 'land.s1.d'],
    ['land.s2.t', 'land.s2.d'],
    ['land.s3.t', 'land.s3.d'],
  ] as const;

  return (
    <div className="space-y-12 sm:space-y-16">
      <section className="grid items-center gap-8 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-frost">{t('land.kicker')}</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-5xl sm:leading-[1.1]">{t('land.title')}</h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink-soft">{t('land.lead')}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <ButtonLink to="/check" className="px-6 text-base">
              {t('land.cta')}
            </ButtonLink>
            <Button
              variant="secondary"
              className="px-6 text-base"
              onClick={() => {
                setScenario('severe-frost');
                navigate('/check?demo=1');
              }}
            >
              {t('land.demo')}
            </Button>
          </div>
        </div>
        <Comparison />
      </section>

      <section aria-labelledby="steps">
        <h2 id="steps" className="sr-only">
          {t('nav.how')}
        </h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map(([title, body], i) => (
            <li key={title}>
              <Card className="h-full p-5">
                <span className="num font-[family-name:var(--font-display)] text-3xl font-bold text-frost">{i + 1}</span>
                <h3 className="mt-2 text-lg font-semibold">{t(title)}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{t(body)}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl font-bold">{t('land.why.t')}</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{t('land.why.d')}</p>
          <ButtonLink to="/how" variant="ghost" className="-ml-4 mt-2">
            {t('nav.how')} {'\u2192'}
          </ButtonLink>
        </div>
        <div>
          <h2 className="text-2xl font-bold">{t('land.aws.t')}</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{t('land.aws.d')}</p>
          <ul className="mt-4 flex flex-wrap gap-2 text-sm font-medium">
            {['AWS Lambda', 'Amazon API Gateway', 'Amazon DynamoDB', 'Amazon EventBridge Scheduler', 'AWS SAM'].map((s) => (
              <li key={s} className="rounded-full border border-line bg-card px-3 py-1">
                {s}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
