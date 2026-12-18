import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import type { Level } from '../lib/types';

export const LEVEL_STYLE: Record<Level, { chip: string; bar: string; text: string; fill: string }> = {
  none: { chip: 'bg-safe-soft text-safe border-safe/30', bar: 'bg-safe', text: 'text-safe', fill: '#2f6f47' },
  watch: { chip: 'bg-watch-soft text-watch border-watch/30', bar: 'bg-watch', text: 'text-watch', fill: '#8a6400' },
  high: { chip: 'bg-high-soft text-high border-high/30', bar: 'bg-high', text: 'text-high', fill: '#b24a10' },
  severe: { chip: 'bg-severe-soft text-severe border-severe/30', bar: 'bg-severe', text: 'text-severe', fill: '#96202a' },
};

/** Risk level chip. A shape marker backs up the colour for colour-blind users. */
export function RiskBadge({ level, size = 'md' }: { level: Level; size?: 'sm' | 'md' }) {
  const { t } = useApp();
  const mark = { none: '\u25cb', watch: '\u25d0', high: '\u25cf', severe: '\u25b2' }[level];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border font-semibold ${LEVEL_STYLE[level].chip} ${
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'
      }`}
    >
      <span aria-hidden="true">{mark}</span>
      {t(`lvl.${level}`)}
    </span>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant };

const BTN_BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const BTN_VARIANT: Record<Variant, string> = {
  primary: 'bg-ink text-paper hover:bg-ink-soft',
  secondary: 'bg-card text-ink border border-line hover:border-ink-soft',
  ghost: 'text-frost hover:bg-frost-soft',
  danger: 'bg-severe text-white hover:opacity-90',
};

export function Button({ variant = 'primary', className = '', ...rest }: BtnProps) {
  return <button type="button" {...rest} className={`${BTN_BASE} ${BTN_VARIANT[variant]} ${className}`} />;
}

/** A router link that looks like a button. */
export function ButtonLink({ to, variant = 'primary', className = '', children }: { to: string; variant?: Variant; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={`${BTN_BASE} ${BTN_VARIANT[variant]} ${className}`}>
      {children}
    </Link>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-card ${className}`}>{children}</div>;
}

export function Spinner({ label }: { label?: string }) {
  const { t } = useApp();
  return (
    <div role="status" className="flex items-center gap-3 py-6 text-muted">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-frost" aria-hidden="true" />
      <span>{label ?? t('loading')}</span>
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useApp();
  return (
    <div role="alert" className="rounded-xl border border-severe/30 bg-severe-soft p-4 text-sm text-severe">
      <p className="font-medium">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-3" onClick={onRetry}>
          {t('err.retry')}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line px-6 py-10 text-center">
      <svg viewBox="0 0 32 32" className="mx-auto h-10 w-10 text-muted" aria-hidden="true">
        <path d="M16 5v22M6.5 10.5l19 11M25.5 10.5l-19 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </svg>
      <h3 className="mt-3 text-lg font-semibold">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export const inputClass =
  'block min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-ink placeholder:text-muted focus:border-frost';
