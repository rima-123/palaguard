import { useId, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { useApp } from '../lib/app-context';
import { temp } from '../lib/format';
import type { Place } from '../lib/types';
import { Button, Field, inputClass } from './ui';

/** Well-known winter frost belt towns, offered as shortcuts. Coordinates are approximate town centres. */
const EXAMPLES: Place[] = [
  { name: 'Agra', region: 'Uttar Pradesh, India', lat: 27.18, lon: 78.01 },
  { name: 'Hisar', region: 'Haryana, India', lat: 29.15, lon: 75.72 },
  { name: 'Ludhiana', region: 'Punjab, India', lat: 30.9, lon: 75.85 },
  { name: 'Churu', region: 'Rajasthan, India', lat: 28.3, lon: 74.97 },
];

export function LocationPicker({ value, onChange }: { value: Place | null; onChange: (p: Place | null) => void }) {
  const { t, errorText } = useApp();
  const id = useId();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [results, setResults] = useState<Place[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function search(e?: FormEvent) {
    e?.preventDefault();
    e?.stopPropagation();
    const query = q.trim();
    if (query.length < 2) return;
    setBusy(true);
    setError(null);
    try {
      setResults((await api.geocode(query)).results);
    } catch (err) {
      setResults(null);
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setError(t('form.geoDenied'));
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = Math.round(pos.coords.latitude * 1000) / 1000;
        const lon = Math.round(pos.coords.longitude * 1000) / 1000;
        onChange({ name: `${lat.toFixed(3)}, ${lon.toFixed(3)}`, region: '', lat, lon });
      },
      () => {
        setLocating(false);
        setError(t('form.geoDenied'));
      },
      { timeout: 10000, maximumAge: 600000 },
    );
  }

  if (value) {
    return (
      <div>
        <p className="mb-1 text-sm font-semibold">{t('form.location')}</p>
        <div className="flex items-center justify-between gap-3 rounded-lg border border-frost/40 bg-frost-soft px-3 py-2">
          <div className="min-w-0">
            <p className="truncate font-semibold">{value.name}</p>
            <p className="num truncate text-xs text-ink-soft">
              {value.region ? `${value.region} \u00b7 ` : ''}
              {value.lat.toFixed(2)}, {value.lon.toFixed(2)}
            </p>
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              onChange(null);
              setResults(null);
            }}
          >
            {t('form.change')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {t('form.location')}
      </label>
      {/* A div with Enter handling, not a nested form, so it can live inside a parent form. */}
      <div className="flex gap-2">
        <input
          id={id}
          className={inputClass}
          value={q}
          maxLength={60}
          placeholder={t('form.search')}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void search();
            }
          }}
          autoComplete="off"
        />
        <Button variant="secondary" onClick={() => void search()} disabled={busy || q.trim().length < 2}>
          {busy ? '\u2026' : t('form.searchBtn')}
        </Button>
      </div>

      {results && results.length === 0 && <p className="mt-2 text-sm text-muted">{t('form.noResults')}</p>}
      {results && results.length > 0 && (
        <ul className="mt-2 divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">
          {results.map((r) => (
            <li key={`${r.lat},${r.lon}`}>
              <button
                type="button"
                className="block min-h-11 w-full px-3 py-2 text-left hover:bg-frost-soft"
                onClick={() => onChange(r)}
              >
                <span className="font-medium">{r.name}</span>
                <span className="ml-2 text-sm text-muted">{r.region}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-severe">
          {error}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <Button variant="secondary" onClick={locateMe} disabled={locating}>
          {locating ? t('form.locating') : t('form.useMine')}
        </Button>
        <span className="text-muted">{t('form.examples')}</span>
        {EXAMPLES.map((p) => (
          <button
            key={p.name}
            type="button"
            className="min-h-9 rounded-full border border-line bg-white px-3 py-1 hover:border-frost"
            onClick={() => onChange(p)}
          >
            {p.name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CropStageSelect({
  crop,
  stage,
  onChange,
}: {
  crop: string;
  stage: string;
  onChange: (crop: string, stage: string) => void;
}) {
  const { t, tr, catalog } = useApp();
  const cropId = useId();
  const stageId = useId();
  const crops = catalog?.crops ?? [];
  const current = crops.find((c) => c.id === crop) ?? crops[0];
  const currentStage = current?.stages.find((s) => s.id === stage) ?? current?.stages[0];

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={t('form.crop')} htmlFor={cropId}>
        <select
          id={cropId}
          className={inputClass}
          value={current?.id ?? ''}
          onChange={(e) => {
            const next = crops.find((c) => c.id === e.target.value);
            if (next) onChange(next.id, next.stages[0].id);
          }}
        >
          {crops.map((c) => (
            <option key={c.id} value={c.id}>
              {tr(c.name)}
            </option>
          ))}
        </select>
      </Field>
      <Field
        label={t('form.stage')}
        htmlFor={stageId}
        hint={currentStage ? `${t('form.critical')} ${temp(currentStage.criticalC)}` : undefined}
      >
        <select
          id={stageId}
          className={inputClass}
          value={currentStage?.id ?? ''}
          onChange={(e) => current && onChange(current.id, e.target.value)}
        >
          {current?.stages.map((s) => (
            <option key={s.id} value={s.id}>
              {tr(s.name)}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}

/** Switch between the live forecast and clearly labelled simulated scenarios. */
export function SourceSelect() {
  const { t, tr, catalog, scenario, setScenario } = useApp();
  const id = useId();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor={id} className="text-sm font-semibold">
        {t('source.label')}
      </label>
      <select
        id={id}
        className={`${inputClass} w-auto max-w-full text-sm`}
        value={scenario}
        onChange={(e) => setScenario(e.target.value)}
      >
        <option value="live">{t('source.live')}</option>
        {catalog?.scenarios.map((s) => (
          <option key={s.id} value={s.id}>
            {tr(s.name)}
          </option>
        ))}
      </select>
    </div>
  );
}
