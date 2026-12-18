import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError, API_BASE } from './api';
import { en, hi, type StringKey } from './strings';
import type { Bilingual, Catalog, Health, Lang } from './types';

interface AppState {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: StringKey, vars?: Record<string, string | number>) => string;
  tr: (b: Bilingual) => string;
  scenario: string; // "live" or a simulated scenario id
  setScenario: (s: string) => void;
  catalog: Catalog | null;
  health: Health | null;
  bootError: string | null;
  retryBoot: () => void;
  errorText: (err: unknown) => string;
}

const Ctx = createContext<AppState | null>(null);

const read = (key: string, fallback: string) => {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (read('palaguard.lang', 'en') === 'hi' ? 'hi' : 'en'));
  const [scenario, setScenarioState] = useState<string>(() => sessionStorage.getItem('palaguard.scenario') ?? 'live');
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem('palaguard.lang', l);
  }, []);
  const setScenario = useCallback((s: string) => {
    setScenarioState(s);
    sessionStorage.setItem('palaguard.scenario', s);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = useCallback(
    (key: StringKey, vars?: Record<string, string | number>) => {
      let s = (lang === 'hi' ? hi : en)[key] ?? en[key];
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    [lang],
  );
  const tr = useCallback((b: Bilingual) => b[lang] ?? b.en, [lang]);

  const errorText = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError) {
        if (err.code === 'network') return t('err.network', { base: API_BASE });
        if (err.code === 'weather_unavailable') return t('err.weather');
        if (err.status >= 400 && err.status < 500 && err.message) return err.message;
      }
      return t('err.generic');
    },
    [t],
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.health(), api.catalog()])
      .then(([h, c]) => {
        if (cancelled) return;
        setHealth(h);
        setCatalog(c);
        setBootError(null);
      })
      .catch((e: unknown) => {
        if (!cancelled) setBootError(e instanceof ApiError ? e.code : 'unknown');
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retryBoot = useCallback(() => {
    setBootError(null);
    setAttempt((n) => n + 1);
  }, []);

  const value = useMemo(
    () => ({ lang, setLang, t, tr, scenario, setScenario, catalog, health, bootError, retryBoot, errorText }),
    [lang, setLang, t, tr, scenario, setScenario, catalog, health, bootError, retryBoot, errorText],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}
