import { useMemo, useState } from 'react';
import {
  formatCompactLakhs,
  formatFYLabel,
  formatLakhs,
  formatPct,
} from '../utils/format.js';

const CHART_WIDTH = 920;
const CHART_HEIGHT = 270;
const MARGIN = { top: 28, right: 28, bottom: 48, left: 66 };

function computeScale(values, tickCount = 5) {
  const finite = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (finite.length === 0) return { min: 0, max: 100, ticks: [0, 50, 100] };

  let minVal = Math.min(0, ...finite);
  let maxVal = Math.max(0, ...finite);
  if (minVal === maxVal) maxVal = minVal + (Math.abs(minVal) || 10);

  const roughStep = (maxVal - minVal) / Math.max(tickCount - 1, 1);
  const mag = 10 ** Math.floor(Math.log10(roughStep));
  const res = roughStep / mag;
  const factor = res > 5 ? 10 : res > 2 ? 5 : res > 1 ? 2 : 1;
  const step = factor * mag;

  const min = Math.floor(minVal / step) * step;
  const max = Math.ceil(maxVal / step) * step;
  const ticks = [];
  for (let t = min; t <= max + step * 0.001; t += step) {
    ticks.push(Math.abs(t) < step * 1e-9 ? 0 : Math.round(t * 1000) / 1000);
  }
  return { min, max, ticks };
}

/**
 * Split a line series into disconnected SVG polyline segments whenever a
 * financial year is missing or the value is null — never bridges missing years.
 */
function buildLineSegments(entries, accessor, toX, toY) {
  const segments = [];
  let current = [];

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const value = entry.isMissing ? null : accessor(entry);
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      if (current.length > 0) {
        segments.push(current);
        current = [];
      }
      continue;
    }
    current.push({ x: toX(i), y: toY(value), entry, value, index: i });
  }
  if (current.length > 0) segments.push(current);
  return segments;
}

export default function TrendLineChart({ yearlyStory }) {
  const [series, setSeries] = useState('both'); // 'both' | 'revenue' | 'profit'
  const [hoverIdx, setHoverIdx] = useState(null);

  const plotWidth = CHART_WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = CHART_HEIGHT - MARGIN.top - MARGIN.bottom;

  const scale = useMemo(() => {
    const values = [];
    for (const entry of yearlyStory) {
      if (entry.isMissing) continue;
      if ((series === 'both' || series === 'revenue') && typeof entry.revenueLakhs === 'number') {
        values.push(entry.revenueLakhs);
      }
      if ((series === 'both' || series === 'profit') && typeof entry.profitLakhs === 'number') {
        values.push(entry.profitLakhs);
      }
    }
    return computeScale(values, 5);
  }, [yearlyStory, series]);

  const toX = (idx) => {
    if (yearlyStory.length <= 1) return MARGIN.left + plotWidth / 2;
    return MARGIN.left + (idx / (yearlyStory.length - 1)) * plotWidth;
  };

  const toY = (val) => {
    const ratio = (val - scale.min) / (scale.max - scale.min || 1);
    return MARGIN.top + plotHeight * (1 - ratio);
  };

  const revenueSegments = useMemo(
    () => (series === 'profit' ? [] : buildLineSegments(yearlyStory, (e) => e.revenueLakhs, toX, toY)),
    [yearlyStory, series, scale]
  );

  const profitSegments = useMemo(
    () => (series === 'revenue' ? [] : buildLineSegments(yearlyStory, (e) => e.profitLakhs, toX, toY)),
    [yearlyStory, series, scale]
  );

  const hovered = hoverIdx !== null ? yearlyStory[hoverIdx] : null;
  const zeroY = toY(0);

  return (
    <section className="section">
      <div className="section__header section__header--row">
        <div>
          <h2 className="section__title">Revenue &amp; Profit Trend Lines</h2>
          <p className="section__subtitle">
            Lines break cleanly across missing financial years; flagged anomalies use amber markers.
          </p>
        </div>

        <div className="segmented-control" role="group" aria-label="Trend line series">
          {[
            { key: 'both', label: 'Both' },
            { key: 'revenue', label: 'Revenue' },
            { key: 'profit', label: 'Profit' },
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              className={`segmented-control__btn ${series === opt.key ? 'is-active' : ''}`}
              onClick={() => setSeries(opt.key)}
              aria-pressed={series === opt.key}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card chart-card">
        <div className="chart-legend">
          {series !== 'profit' && (
            <span className="legend-item">
              <span className="legend-line legend-line--revenue" aria-hidden="true" />
              Revenue (₹ L)
            </span>
          )}
          {series !== 'revenue' && (
            <span className="legend-item">
              <span className="legend-line legend-line--profit" aria-hidden="true" />
              Profit (₹ L)
            </span>
          )}
          <span className="legend-item">
            <span className="legend-swatch legend-swatch--flagged" aria-hidden="true" />
            Flagged anomaly (as reported)
          </span>
        </div>

        <div className="chart-scroll">
          <svg
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            className="financial-chart-svg financial-chart-svg--compact"
            role="img"
            aria-label="Trend line chart showing revenue and profit trajectories across financial years with breaks on missing years"
          >
            {scale.ticks.map((tick) => {
              const y = toY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={MARGIN.left}
                    y1={y}
                    x2={CHART_WIDTH - MARGIN.right}
                    y2={y}
                    stroke={tick === 0 ? '#94a3b8' : '#ede9fe'}
                    strokeWidth={tick === 0 ? 1.5 : 1}
                  />
                  <text
                    x={MARGIN.left - 10}
                    y={y + 4}
                    textAnchor="end"
                    className="chart-axis-label"
                  >
                    {formatCompactLakhs(tick)}
                  </text>
                </g>
              );
            })}

            <text x={MARGIN.left} y={MARGIN.top - 12} className="chart-unit-label">
              INR Lakhs
            </text>

            {/* Missing year vertical dashed guides */}
            {yearlyStory.map((entry, idx) =>
              entry.isMissing ? (
                <line
                  key={`miss-${entry.financialYear}`}
                  x1={toX(idx)}
                  y1={MARGIN.top}
                  x2={toX(idx)}
                  y2={zeroY}
                  stroke="#d8b4fe"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                />
              ) : null
            )}

            {/* Revenue line segments */}
            {revenueSegments.map((seg, segIdx) => (
              <polyline
                key={`rev-seg-${segIdx}`}
                fill="none"
                stroke="#6d28d9"
                strokeWidth="2.6"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={seg.map((pt) => `${pt.x},${pt.y}`).join(' ')}
              />
            ))}

            {/* Profit line segments */}
            {profitSegments.map((seg, segIdx) => (
              <polyline
                key={`prof-seg-${segIdx}`}
                fill="none"
                stroke="#0f766e"
                strokeWidth="2.4"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={seg.map((pt) => `${pt.x},${pt.y}`).join(' ')}
              />
            ))}

            {/* Interactive vertical hit guides and data points */}
            {yearlyStory.map((entry, idx) => {
              const cx = toX(idx);
              const isHovered = hoverIdx === idx;
              return (
                <g
                  key={entry.financialYear}
                  className="chart-slot"
                  tabIndex={0}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                  onFocus={() => setHoverIdx(idx)}
                  onBlur={() => setHoverIdx(null)}
                >
                  <rect
                    x={cx - 24}
                    y={MARGIN.top}
                    width="48"
                    height={plotHeight}
                    fill={isHovered ? 'rgba(109, 40, 217, 0.05)' : 'transparent'}
                  />

                  {!entry.isMissing && series !== 'profit' && typeof entry.revenueLakhs === 'number' && (
                    <circle
                      cx={cx}
                      cy={toY(entry.revenueLakhs)}
                      r={entry.hasAnomaly ? 6 : isHovered ? 5.5 : 4}
                      fill={entry.hasAnomaly ? '#fef3c7' : '#ffffff'}
                      stroke={entry.hasAnomaly ? '#b45309' : '#6d28d9'}
                      strokeWidth={entry.hasAnomaly ? 2.5 : 2.2}
                    />
                  )}

                  {!entry.isMissing && series !== 'revenue' && typeof entry.profitLakhs === 'number' && (
                    <circle
                      cx={cx}
                      cy={toY(entry.profitLakhs)}
                      r={entry.hasAnomaly ? 5.5 : isHovered ? 5.5 : 4}
                      fill={
                        entry.hasAnomaly
                          ? '#fef3c7'
                          : entry.profitLakhs < 0
                            ? '#fff1f2'
                            : '#ffffff'
                      }
                      stroke={
                        entry.hasAnomaly
                          ? '#b45309'
                          : entry.profitLakhs < 0
                            ? '#be123c'
                            : '#0f766e'
                      }
                      strokeWidth="2.2"
                    />
                  )}

                  <text
                    x={cx}
                    y={CHART_HEIGHT - 18}
                    textAnchor="middle"
                    className={`chart-x-label ${entry.isMissing ? 'chart-x-label--muted' : entry.hasAnomaly ? 'chart-x-label--warn' : ''}`}
                  >
                    {entry.financialYear}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="chart-inspector" aria-live="polite">
          {hovered ? (
            hovered.isMissing ? (
              <div className="chart-inspector__content">
                <strong>{formatFYLabel(hovered.financialYear)}</strong>
                <span className="badge badge--neutral">Missing</span>
                <span>Line intentionally breaks here — no Accounts filing reported.</span>
              </div>
            ) : (
              <div className="chart-inspector__content">
                <strong>{formatFYLabel(hovered.financialYear)}</strong>
                <span>Revenue: <strong>{formatLakhs(hovered.revenueLakhs)}</strong></span>
                <span>Profit: <strong>{formatLakhs(hovered.profitLakhs)}</strong></span>
                <span>Margin: <strong>{formatPct(hovered.profitMarginPct)}</strong></span>
                {hovered.hasAnomaly && (
                  <span className="badge badge--warning">Flagged anomaly — not silently adjusted</span>
                )}
              </div>
            )
          ) : (
            <p className="chart-inspector__hint">
              Hover or focus any year to inspect trend values. Missing FYs break the line instead of interpolating.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
