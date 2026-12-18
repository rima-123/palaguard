import { Link, NavLink, Outlet } from 'react-router-dom';
import { API_BASE } from '../lib/api';
import { useApp } from '../lib/app-context';
import { ButtonLink, ErrorBox, Spinner } from './ui';

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 text-paper">
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
        <path d="M16 5v22M6.5 10.5l19 11M25.5 10.5l-19 11" stroke="#9fd0e6" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </svg>
      <span className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight">PalaGuard</span>
    </Link>
  );
}

export function Layout() {
  const { t, lang, setLang, health, catalog, bootError, retryBoot } = useApp();
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 text-sm font-semibold ${isActive ? 'bg-white/15 text-white' : 'text-paper/80 hover:text-white'}`;

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="bg-ink">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
          <Logo />
          <nav aria-label="Main" className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto sm:order-2 sm:mx-0 sm:w-auto">
            <NavLink to="/dashboard" className={link}>{t('nav.dashboard')}</NavLink>
            <NavLink to="/check" className={link}>{t('nav.check')}</NavLink>
            <NavLink to="/how" className={link}>{t('nav.how')}</NavLink>
          </nav>
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            aria-label={t('nav.langAria')}
            className="order-2 min-h-11 rounded-lg border border-white/30 px-3 text-sm font-semibold text-paper hover:bg-white/10 sm:order-3"
          >
            {t('nav.lang')}
          </button>
        </div>
      </header>

      {health && (
        <div className={`border-b text-xs ${health.mode === 'aws' ? 'border-safe/20 bg-safe-soft text-safe' : 'border-watch/30 bg-watch-soft text-watch'}`}>
          <p className="mx-auto max-w-6xl px-4 py-1.5 font-medium">{health.mode === 'aws' ? t('mode.aws') : t('mode.local')}</p>
        </div>
      )}

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-10">
        {bootError ? (
          <ErrorBox message={bootError === 'network' ? t('err.network', { base: API_BASE }) : t('err.generic')} onRetry={retryBoot} />
        ) : !catalog ? (
          <Spinner />
        ) : (
          <Outlet />
        )}
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-5 text-xs text-muted sm:flex-row sm:justify-between">
          <p>
            <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              {t('footer.data')}
            </a>
          </p>
          <p>{t('footer.built')}</p>
        </div>
      </footer>
    </div>
  );
}

export function NotFound() {
  const { t } = useApp();
  return (
    <div className="py-16 text-center">
      <h1 className="text-3xl font-bold">404</h1>
      <ButtonLink to="/check" className="mt-4">
        {t('nav.check')}
      </ButtonLink>
    </div>
  );
}
