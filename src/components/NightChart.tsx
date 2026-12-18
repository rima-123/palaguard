import { useState, type PointerEvent } from 'react';
import { useApp } from '../lib/app-context';
import { hhmm, scale, temp } from '../lib/format';
import type { Night } from '../lib/types';
import { LEVEL_STYLE } from './ui';

const W = 640;
const H = 340;
const M = { top: 18, right: 30, bottom: 42, left: 52 };

/** Hourly air temperature, estimated leaf temperature and the crop damage threshold for one night. */
export function NightChart({ night }: { night: Night }) {
  const { t } = useApp();
  const [hover, setHover] = useState<number | null>(null);
  const hours = night.hours;
  const n = hours.length;

  const lo = Math.floor(Math.min(night.criticalC, ...hours.map((h) => h.canopyC)) - 1);
  const hi = Math.ceil(Math.max(night.criticalC, ...hours.map((h) => h.airC)) + 1);
  const x = (i: number) => scale(i, 0, n - 1, M.left, W - M.right);
  const y = (v: number) => scale(v, lo, hi, H - M.bottom, M.top);
  const path = (key: 'airC' | 'canopyC') => hours.map((h, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(h[key]).toFixed(1)}`).join(' ');

  const step = hi - lo > 14 ? 4 : 2;
  const ticks: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);

  const wStart = night.window ? hours.findIndex((h) => h.time === night.window!.start) : -1;
  const wEnd = night.window ? hours.findIndex((h) => h.time === night.window!.end) : -1;
  const half = (W - M.left - M.right) / (n - 1) / 2;
  const stroke = LEVEL_STYLE[night.level].fill;

  function onMove(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(scale(px, M.left, W - M.right, 0, n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  }

  const h = hover === null ? null : hours[hover];
  const summary = `${t('chart.air')} ${temp(night.minAirC)}, ${t('chart.leaf')} ${temp(night.minCanopyC)}, ${t('chart.crit')} ${temp(night.criticalC)}`;

  return (
    <figure>
      <div className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" stroke="#6a7680" strokeWidth="2" /></svg>
          {t('chart.air')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" stroke="#2a6a8a" strokeWidth="3.5" /></svg>
          {t('chart.leaf')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" stroke="#96202a" strokeWidth="2" strokeDasharray="5 3" /></svg>
          {t('chart.crit')}
        </span>
        {night.window && (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-4 rounded-sm" style={{ background: stroke, opacity: 0.18 }} aria-hidden="true" />
            {t('chart.window')}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y select-none"
        role="img"
        aria-label={summary}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {wStart >= 0 && (
          <rect
            x={Math.max(M.left, x(wStart) - half)}
            y={M.top}
            width={Math.min(W - M.right, x(wEnd) + half) - Math.max(M.left, x(wStart) - half)}
            height={H - M.top - M.bottom}
            fill={stroke}
            opacity="0.13"
          />
        )}
        {ticks.map((v) => (
          <g key={v}>
            <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke={v === 0 ? '#9aa3aa' : '#e6e1d4'} strokeWidth="1" />
            <text x={M.left - 8} y={y(v) + 5} textAnchor="end" fontSize="16" fill="#6a7680" className="num">
              {v < 0 ? `\u2212${Math.abs(v)}` : v}°
            </text>
          </g>
        ))}
        {hours.map((hr, i) =>
          i % 3 === 0 && (i % 6 === 0 || i === n - 1 || n <= 16) ? (
            <text key={hr.time} x={x(i)} y={H - 14} textAnchor="middle" fontSize="16" fill="#6a7680" className="num">
              {hhmm(hr.time)}
            </text>
          ) : null,
        )}
        <line x1={M.left} x2={W - M.right} y1={y(night.criticalC)} y2={y(night.criticalC)} stroke="#96202a" strokeWidth="2" strokeDasharray="6 4" />
        <path d={path('airC')} fill="none" stroke="#6a7680" strokeWidth="2.5" strokeLinejoin="round" />
        <path d={path('canopyC')} fill="none" stroke="#2a6a8a" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round" />
        {h && hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={H - M.bottom} stroke="#14212b" strokeWidth="1" strokeDasharray="2 3" />
            <circle cx={x(hover)} cy={y(h.airC)} r="4" fill="#fffdf8" stroke="#6a7680" strokeWidth="2" />
            <circle cx={x(hover)} cy={y(h.canopyC)} r="5" fill="#fffdf8" stroke="#2a6a8a" strokeWidth="3" />
          </g>
        )}
      </svg>

      <figcaption className="num mt-1 min-h-6 text-sm text-ink-soft" aria-live="off">
        {h ? (
          <>
            <strong className="text-ink">{hhmm(h.time)}</strong>
            {` \u00b7 ${t('chart.air')} ${temp(h.airC)} \u00b7 ${t('chart.leaf')} ${temp(h.canopyC)} \u00b7 ${t('chart.cloudCol')} ${h.cloudPct} \u00b7 ${t('chart.windCol')} ${h.windMs}`}
          </>
        ) : (
          <span className="text-muted">{t('chart.hint')}</span>
        )}
      </figcaption>

      <details className="mt-2 text-sm">
        <summary className="cursor-pointer py-2 font-medium text-frost">{t('chart.table')}</summary>
        <div className="overflow-x-auto">
          <table className="num w-full min-w-[420px] text-left">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th scope="col" className="py-1.5 pr-3 font-medium">{t('chart.time')}</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">{t('chart.air')}</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">{t('chart.leaf')}</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">{t('chart.dewCol')}</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">{t('chart.cloudCol')}</th>
                <th scope="col" className="py-1.5 font-medium">{t('chart.windCol')}</th>
              </tr>
            </thead>
            <tbody>
              {hours.map((hr) => (
                <tr key={hr.time} className={`border-b border-line/60 ${hr.canopyC <= night.criticalC ? 'bg-severe-soft/60' : ''}`}>
                  <td className="py-1.5 pr-3">{hhmm(hr.time)}</td>
                  <td className="py-1.5 pr-3">{temp(hr.airC)}</td>
                  <td className="py-1.5 pr-3 font-semibold">{temp(hr.canopyC)}</td>
                  <td className="py-1.5 pr-3">{temp(hr.dewC)}</td>
                  <td className="py-1.5 pr-3">{hr.cloudPct}</td>
                  <td className="py-1.5">{hr.windMs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
