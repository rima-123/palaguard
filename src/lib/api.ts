import type { Alert, Assessment, Catalog, Field, Health, Place, RunSummary } from './types';

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8787').replace(/\/+$/, '');

const DEVICE_KEY = 'palaguard.deviceId';

/**
 * Anonymous device id. It scopes saved fields to this browser.
 * It is not authentication. See "Known limitations" in the README.
 */
export function deviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        'x-device-id': deviceId(),
      },
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new ApiError(0, 'network', 'network');
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  if (!res.ok) {
    const d = (data ?? {}) as { error?: string; message?: string };
    throw new ApiError(res.status, d.error ?? 'http_error', d.message ?? `HTTP ${res.status}`);
  }
  return data as T;
}

const scenarioParam = (s: string) => (s === 'live' ? '' : `?scenario=${encodeURIComponent(s)}`);

export const api = {
  health: () => request<Health>('/health'),
  catalog: () => request<Catalog>('/catalog'),
  geocode: (q: string) => request<{ results: Place[] }>(`/geocode?q=${encodeURIComponent(q)}`),
  assess: (body: { lat: number; lon: number; crop: string; stage: string; scenario: string }) =>
    request<Assessment>('/assess', { method: 'POST', body: JSON.stringify(body) }),
  listFields: () => request<{ fields: Field[] }>('/fields'),
  createField: (body: Omit<Field, 'id' | 'createdAt'>) =>
    request<{ field: Field }>('/fields', { method: 'POST', body: JSON.stringify(body) }),
  deleteField: (id: string) => request<{ deleted: boolean }>(`/fields/${id}`, { method: 'DELETE' }),
  fieldAssessment: (id: string, scenario: string) =>
    request<{ field: Field; assessment: Assessment }>(`/fields/${id}/assessment${scenarioParam(scenario)}`),
  listAlerts: () => request<{ alerts: Alert[] }>('/alerts'),
  runCheck: (scenario: string) =>
    request<RunSummary>('/alerts/run', { method: 'POST', body: JSON.stringify({ scenario }) }),
};
