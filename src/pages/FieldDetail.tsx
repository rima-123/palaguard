import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import { useApp } from '../lib/app-context';
import type { Assessment, Field } from '../lib/types';
import { AssessmentView } from '../components/AssessmentView';
import { SourceSelect } from '../components/forms';
import { ErrorBox, Spinner } from '../components/ui';

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; field: Field; assessment: Assessment };

export function FieldDetail() {
  const { id = '' } = useParams();
  const { t, tr, catalog, scenario, errorText } = useApp();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    api
      .fieldAssessment(id, scenario)
      .then((r) => !cancelled && setState({ status: 'ok', ...r }))
      .catch((err: unknown) => {
        if (cancelled) return;
        const notFound = err instanceof ApiError && (err.status === 404 || err.status === 400);
        setState({ status: 'error', message: notFound ? t('detail.notFound') : errorText(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [id, scenario, attempt, t, errorText]);

  const field = state.status === 'ok' ? state.field : null;
  const crop = catalog?.crops.find((c) => c.id === field?.crop);
  const stage = crop?.stages.find((s) => s.id === field?.stage);

  return (
    <div className="space-y-6">
      <Link to="/dashboard" className="inline-flex min-h-11 items-center text-sm font-semibold text-frost hover:underline">
        {'\u2190'} {t('detail.back')}
      </Link>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-bold">{field?.name ?? '\u00a0'}</h1>
          {field && (
            <p className="num mt-1 text-ink-soft">
              {field.place ? `${field.place} \u00b7 ` : ''}
              {crop ? tr(crop.name) : field.crop}
              {stage ? `, ${tr(stage.name)}` : ''} {'\u00b7'} {field.lat.toFixed(2)}, {field.lon.toFixed(2)}
            </p>
          )}
        </div>
        <SourceSelect />
      </div>
      {state.status === 'loading' && <Spinner />}
      {state.status === 'error' && <ErrorBox message={state.message} onRetry={() => setAttempt((n) => n + 1)} />}
      {state.status === 'ok' && <AssessmentView assessment={state.assessment} />}
    </div>
  );
}
