import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useApp } from '../lib/app-context';
import type { Assessment, Place } from '../lib/types';
import { AssessmentView } from '../components/AssessmentView';
import { CropStageSelect, LocationPicker, SourceSelect } from '../components/forms';
import { Button, ButtonLink, Card, EmptyState, ErrorBox, Field, Spinner, inputClass } from '../components/ui';

const DEMO_PLACE: Place = { name: 'Agra', region: 'Uttar Pradesh, India', lat: 27.18, lon: 78.01 };

export function Check() {
  const { t, scenario, errorText } = useApp();
  const [params, setParams] = useSearchParams();
  const nameId = useId();
  const [place, setPlace] = useState<Place | null>(params.get('demo') ? DEMO_PLACE : null);
  const [crop, setCrop] = useState('potato');
  const [stage, setStage] = useState('vegetative');
  const [result, setResult] = useState<Assessment | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const reqSeq = useRef(0);

  const run = useCallback(
    async (p: Place, c: string, s: string, sc: string) => {
      const seq = ++reqSeq.current;
      setLoading(true);
      setError(null);
      setSaved(false);
      try {
        const a = await api.assess({ lat: p.lat, lon: p.lon, crop: c, stage: s, scenario: sc });
        if (seq !== reqSeq.current) return;
        setResult(a);
        requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      } catch (err) {
        if (seq !== reqSeq.current) return;
        setResult(null);
        setError(errorText(err));
      } finally {
        if (seq === reqSeq.current) setLoading(false);
      }
    },
    [errorText],
  );

  // "See a simulated severe night" on the landing page arrives with ?demo=1.
  useEffect(() => {
    if (params.get('demo')) {
      setParams({}, { replace: true });
      void run(DEMO_PLACE, 'potato', 'vegetative', scenario);
    }
  }, [params, setParams, run, scenario]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!place) {
      setFormError(t('form.needLocation'));
      return;
    }
    setFormError(null);
    void run(place, crop, stage, scenario);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!place) return;
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 40) {
      setSaveError(t('form.nameRequired'));
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await api.createField({ name: trimmed, place: place.name, lat: place.lat, lon: place.lon, crop, stage });
      setSaved(true);
      setName('');
    } catch (err) {
      setSaveError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t('check.title')}</h1>
        <p className="mt-1 text-ink-soft">{t('check.lead')}</p>
      </div>

      <Card className="p-4 sm:p-6">
        <form onSubmit={submit} className="space-y-5" noValidate>
          <LocationPicker
            value={place}
            onChange={(p) => {
              setPlace(p);
              setFormError(null);
            }}
          />
          <CropStageSelect
            crop={crop}
            stage={stage}
            onChange={(c, s) => {
              setCrop(c);
              setStage(s);
            }}
          />
          <div className="flex flex-col gap-4 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <SourceSelect />
            <Button type="submit" disabled={loading} className="px-6 text-base">
              {loading ? t('loading') : t('form.submit')}
            </Button>
          </div>
          {formError && (
            <p role="alert" className="text-sm font-medium text-severe">
              {formError}
            </p>
          )}
        </form>
      </Card>

      <div ref={resultRef} className="scroll-mt-4">
        {loading && <Spinner />}
        {error && !loading && <ErrorBox message={error} onRetry={place ? () => void run(place, crop, stage, scenario) : undefined} />}
        {!loading && !error && !result && <EmptyState title={t('check.empty.t')} body={t('check.empty.d')} />}
        {!loading && result && (
          <div className="space-y-6">
            <AssessmentView assessment={result} />
            <Card className="p-4 sm:p-6">
              <h2 className="text-xl font-bold">{t('check.saveTitle')}</h2>
              <p className="mt-1 text-sm text-ink-soft">{t('check.saveLead')}</p>
              {saved ? (
                <ButtonLink to="/dashboard" className="mt-4">
                  {t('check.saved')} {'\u2192'}
                </ButtonLink>
              ) : (
                <form onSubmit={save} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end" noValidate>
                  <div className="flex-1">
                    <Field label={t('form.fieldName')} htmlFor={nameId}>
                      <input
                        id={nameId}
                        className={inputClass}
                        value={name}
                        maxLength={40}
                        placeholder={t('form.fieldNamePh')}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </Field>
                  </div>
                  <Button type="submit" disabled={saving}>
                    {saving ? t('form.saving') : t('form.save')}
                  </Button>
                </form>
              )}
              {saveError && (
                <p role="alert" className="mt-2 text-sm font-medium text-severe">
                  {saveError}
                </p>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
