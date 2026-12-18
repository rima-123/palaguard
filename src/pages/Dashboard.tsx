import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { useApp } from '../lib/app-context';
import { dayLabel, hhmm, temp } from '../lib/format';
import type { Alert, Assessment, Field as FieldT, Place } from '../lib/types';
import { CropStageSelect, LocationPicker, SourceSelect } from '../components/forms';
import { Button, ButtonLink, Card, EmptyState, ErrorBox, Field, LEVEL_STYLE, RiskBadge, Spinner, inputClass } from '../components/ui';

type Outlook = { status: 'loading' } | { status: 'error' } | { status: 'ok'; assessment: Assessment };

function AddFieldForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { t, errorText } = useApp();
  const nameId = useId();
  const [name, setName] = useState('');
  const [place, setPlace] = useState<Place | null>(null);
  const [crop, setCrop] = useState('potato');
  const [stage, setStage] = useState('vegetative');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 40) return setError(t('form.nameRequired'));
    if (!place) return setError(t('form.needLocation'));
    setBusy(true);
    setError(null);
    try {
      await api.createField({ name: trimmed, place: place.name, lat: place.lat, lon: place.lon, crop, stage });
      onDone();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-xl font-bold">{t('dash.addTitle')}</h2>
      <form onSubmit={submit} className="mt-4 space-y-5" noValidate>
        <Field label={t('form.fieldName')} htmlFor={nameId}>
          <input id={nameId} className={inputClass} value={name} maxLength={40} placeholder={t('form.fieldNamePh')} onChange={(e) => setName(e.target.value)} />
        </Field>
        <LocationPicker value={place} onChange={setPlace} />
        <CropStageSelect
          crop={crop}
          stage={stage}
          onChange={(c, s) => {
            setCrop(c);
            setStage(s);
          }}
        />
        {error && (
          <p role="alert" className="text-sm font-medium text-severe">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <Button type="submit" disabled={busy}>
            {busy ? t('form.saving') : t('form.save')}
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            {t('form.cancel')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function FieldCard({ field, outlook, onDelete }: { field: FieldT; outlook: Outlook | undefined; onDelete: () => Promise<void> }) {
  const { t, tr, lang, catalog } = useApp();
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const crop = catalog?.crops.find((c) => c.id === field.crop);
  const stage = crop?.stages.find((s) => s.id === field.stage);
  const nights = outlook?.status === 'ok' ? outlook.assessment.nights : [];
  const tonight = nights[0];

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className={`h-1.5 ${tonight ? LEVEL_STYLE[tonight.level].bar : 'bg-line'}`} aria-hidden="true" />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-semibold">{field.name}</h3>
            <p className="truncate text-sm text-muted">
              {field.place ? `${field.place} \u00b7 ` : ''}
              {crop ? tr(crop.name) : field.crop}
              {stage ? `, ${tr(stage.name)}` : ''}
            </p>
          </div>
          {tonight && <RiskBadge level={tonight.level} size="sm" />}
        </div>

        <div className="mt-4 flex-1">
          {(!outlook || outlook.status === 'loading') && <div className="h-16 animate-pulse rounded-lg bg-line/50" aria-label={t('loading')} role="status" />}
          {outlook?.status === 'error' && <p className="text-sm text-muted">{t('dash.unavailable')}</p>}
          {outlook?.status === 'ok' && nights.length > 0 && (
            <>
              <p className="text-xs text-muted">{t('dash.outlook')}</p>
              <ul className="mt-1.5 grid grid-cols-3 gap-1.5">
                {nights.map((n) => (
                  <li key={n.date} className={`rounded-lg border px-2 py-1.5 ${LEVEL_STYLE[n.level].chip}`} title={t(`lvl.${n.level}`)}>
                    <span className="block text-[11px] opacity-80">{dayLabel(n.date, lang)}</span>
                    <span className="num block text-base font-bold">{temp(n.minCanopyC)}</span>
                    <span className="sr-only">{t(`lvl.${n.level}`)}</span>
                  </li>
                ))}
              </ul>
              {tonight?.window && (
                <p className="num mt-2 text-sm text-ink-soft">
                  {t('night.window')}: {hhmm(tonight.window.start)}
                  {'\u2013'}
                  {hhmm(tonight.window.end)}
                </p>
              )}
            </>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
          {confirm ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">{t('dash.confirm')}</span>
              <span className="flex gap-2">
                <Button
                  variant="danger"
                  disabled={deleting}
                  onClick={async () => {
                    setDeleting(true);
                    await onDelete();
                  }}
                >
                  {t('dash.yes')}
                </Button>
                <Button variant="secondary" onClick={() => setConfirm(false)}>
                  {t('dash.no')}
                </Button>
              </span>
            </div>
          ) : (
            <>
              <ButtonLink to={`/fields/${field.id}`} variant="secondary">
                {t('dash.open')} {'\u2192'}
              </ButtonLink>
              <Button variant="ghost" onClick={() => setConfirm(true)} aria-label={`${t('dash.delete')}: ${field.name}`}>
                {t('dash.delete')}
              </Button>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

function AlertRow({ alert }: { alert: Alert }) {
  const { t, tr, lang } = useApp();
  return (
    <li className="flex gap-3 py-3">
      <span className={`mt-1 h-10 w-1.5 shrink-0 rounded-full ${LEVEL_STYLE[alert.level].bar}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold">{alert.fieldName}</span>
          <RiskBadge level={alert.level} size="sm" />
          {alert.simulated && <span className="sim-stripes rounded px-1.5 py-0.5 text-[11px] font-bold">{t('dash.alert.sim')}</span>}
        </div>
        <p className="num mt-0.5 text-sm text-ink-soft">
          {dayLabel(alert.date, lang)} {'\u00b7'} {t('dash.alert.line', { leaf: temp(alert.minCanopyC), crit: temp(alert.criticalC) })}
          {alert.window ? ` \u00b7 ${hhmm(alert.window.start)}\u2013${hhmm(alert.window.end)}` : ''}
        </p>
        {alert.topAction && <p className="mt-1 text-sm">{tr(alert.topAction)}</p>}
        <p className="mt-1 text-xs text-muted">{alert.trigger === 'schedule' ? t('dash.alert.schedule') : t('dash.alert.manual')}</p>
      </div>
    </li>
  );
}

export function Dashboard() {
  const { t, scenario, errorText } = useApp();
  const [fields, setFields] = useState<FieldT[] | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [outlooks, setOutlooks] = useState<Record<string, Outlook>>({});
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    Promise.all([api.listFields(), api.listAlerts()])
      .then(([f, a]) => {
        if (cancelled) return;
        setFields(f.fields);
        setAlerts(a.alerts);
        setOutlooks(Object.fromEntries(f.fields.map((x) => [x.id, { status: 'loading' } as Outlook])));
        for (const field of f.fields) {
          api
            .fieldAssessment(field.id, scenario)
            .then((r) => !cancelled && setOutlooks((o) => ({ ...o, [field.id]: { status: 'ok', assessment: r.assessment } })))
            .catch(() => !cancelled && setOutlooks((o) => ({ ...o, [field.id]: { status: 'error' } })));
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [version, scenario, errorText]);

  async function runNow() {
    setRunning(true);
    setNotice(null);
    try {
      const s = await api.runCheck(scenario);
      setNotice(t('dash.ran', { checked: s.checked, alerts: s.alerts }) + (s.failed ? ` ${t('dash.ranFailed', { failed: s.failed })}` : ''));
      setAlerts((await api.listAlerts()).alerts);
    } catch (err) {
      setNotice(errorText(err));
    } finally {
      setRunning(false);
    }
  }

  const atRisk = Object.values(outlooks).filter((o) => o.status === 'ok' && o.assessment.nights[0] && o.assessment.nights[0].level !== 'none').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">{t('dash.title')}</h1>
          <p className="mt-1 text-ink-soft">{t('dash.lead')}</p>
        </div>
        <SourceSelect />
      </div>

      {scenario !== 'live' && <p className="sim-stripes rounded-lg border border-watch/40 px-3 py-2 text-sm font-semibold">{t('sim.banner')}</p>}

      {error && <ErrorBox message={error} onRetry={reload} />}
      {!error && fields === null && <Spinner />}

      {!error && fields !== null && (
        <>
          <dl className="grid grid-cols-3 gap-2 sm:gap-4">
            {[
              [t('dash.stat.fields'), fields.length],
              [t('dash.stat.risk'), atRisk],
              [t('dash.stat.alerts'), alerts.length],
            ].map(([label, value]) => (
              <Card key={label} className="p-3 sm:p-4">
                <dt className="text-xs text-muted sm:text-sm">{label}</dt>
                <dd className="num mt-1 text-2xl font-bold sm:text-3xl">{value}</dd>
              </Card>
            ))}
          </dl>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button onClick={() => setAdding(true)} disabled={adding}>
              + {t('dash.add')}
            </Button>
            <Button variant="secondary" onClick={runNow} disabled={running || fields.length === 0}>
              {running ? t('dash.running') : t('dash.run')}
            </Button>
          </div>
          {notice && (
            <p role="status" className="rounded-lg border border-frost/30 bg-frost-soft px-3 py-2 text-sm font-medium">
              {notice}
            </p>
          )}

          {adding && (
            <AddFieldForm
              onCancel={() => setAdding(false)}
              onDone={() => {
                setAdding(false);
                reload();
              }}
            />
          )}

          {fields.length === 0 && !adding ? (
            <EmptyState title={t('dash.empty.t')} body={t('dash.empty.d')} action={<Button onClick={() => setAdding(true)}>+ {t('dash.add')}</Button>} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {fields.map((f) => (
                <FieldCard
                  key={f.id}
                  field={f}
                  outlook={outlooks[f.id]}
                  onDelete={async () => {
                    try {
                      await api.deleteField(f.id);
                    } catch (err) {
                      setNotice(errorText(err));
                    }
                    reload();
                  }}
                />
              ))}
            </div>
          )}

          <section aria-labelledby="alerts-h">
            <h2 id="alerts-h" className="text-xl font-bold">
              {t('dash.alerts')}
            </h2>
            {alerts.length === 0 ? (
              <p className="mt-2 rounded-xl border border-dashed border-line px-4 py-6 text-sm text-muted">{t('dash.alertsEmpty')}</p>
            ) : (
              <Card className="mt-2 px-4">
                <ul className="divide-y divide-line">
                  {alerts.map((a) => (
                    <AlertRow key={`${a.date}-${a.fieldId}`} alert={a} />
                  ))}
                </ul>
              </Card>
            )}
          </section>
        </>
      )}
    </div>
  );
}
