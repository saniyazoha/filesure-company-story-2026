import { useMemo, useState } from 'react';
import {
  formatCompactLakhs,
  formatFYLabel,
  formatLakhs,
  formatPct,
  formatRawAmount,
} from '../utils/format.js';

const CHART_WIDTH = 920;
const CHART_HEIGHT = 340;
const MARGIN = { top: 28, right: 24, bottom: 52, left: 66 };

function computeNiceScale(values, { includeZero = true, tickCount = 5 } = {}) {
  const finiteValues = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (finiteValues.length === 0) {
    return { min: 0, max: 100, ticks: [0, 25, 50, 75, 100] };
  }

  let rawMin = Math.min(...finiteValues);
  let rawMax = Math.max(...finiteValues);
  if (includeZero) {
    rawMin = Math.min(0, rawMin);
    rawMax = Math.max(0, rawMax);
  }
  if (rawMin === rawMax) {
    rawMax = rawMin + (Math.abs(rawMin) || 10);
  }

  const range = rawMax - rawMin;
  const roughStep = range / Math.max(tickCount - 1, 1);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const residual = roughStep / magnitude;
  let niceFactor = 1;
  if (residual > 5) niceFactor = 10;
  else if (residual > 2) niceFactor = 5;
  else if (residual > 1) niceFactor = 2;
  const step = niceFactor * magnitude;

  const min = Math.floor(rawMin / step) * step;
  const max = Math.ceil(rawMax / step) * step;

  const ticks = [];
  for (let t = min; t <= max + step * 0.001; t += step) {
    ticks.push(Math.abs(t) < step * 1e-9 ? 0 : Math.round(t * 1000) / 1000);
  }
  return { min, max, ticks };
}

export default function FinancialChart({ yearlyStory }) {
  const [viewMode, setViewMode] = useState('both'); // 'both' | 'profit'
  const [activeIndex, setActiveIndex] = useState(null);

  const plotWidth = CHART_WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = CHART_HEIGHT - MARGIN.top - MARGIN.bottom;

  const scale = useMemo(() => {
    const vals = [];
    for (const entry of yearlyStory) {
      if (entry.isMissing) continue;
      if (viewMode === 'both' && typeof entry.revenueLakhs === 'number') {
        vals.push(entry.revenueLakhs);
      }
      if (typeof entry.profitLakhs === 'number') {
        vals.push(entry.profitLakhs);
      }
    }
    return computeNiceScale(vals, { includeZero: true, tickCount: 6 });
  }, [yearlyStory, viewMode]);

  const toY = (val) => {
    const ratio = (val - scale.min) / (scale.max - scale.min || 1);
    return MARGIN.top + plotHeight * (1 - ratio);
  };

  const zeroY = toY(0);
  const slotWidth = yearlyStory.length > 0 ? plotWidth / yearlyStory.length : plotWidth;
  const activeEntry = activeIndex !== null ? yearlyStory[activeIndex] : null;

  const hasMissing = yearlyStory.some((y) => y.isMissing);
  const hasFlagged = yearlyStory.some((y) => y.hasAnomaly);
  const hasRevised = yearlyStory.some((y) => y.isRevised);

  return (
    <section aria-labelledby="performance-heading" className="section">
      <div className="section__header section__header--row">
        <div>
          <h2 id="performance-heading" className="section__title">Financial Performance</h2>
          <p className="section__subtitle">
            Annual revenue and profit in INR lakhs (as-reported values; no silent corrections).
          </p>
        </div>
        <div className="segmented-control" role="group" aria-label="Chart view mode">
          <button
            type="button"
            className={`segmented-control__btn ${viewMode === 'both' ? 'is-active' : ''}`}
            onClick={() => setViewMode('both')}
            aria-pressed={viewMode === 'both'}
          >
            Revenue &amp; Profit
          </button>
          <button
            type="button"
            className={`segmented-control__btn ${viewMode === 'profit' ? 'is-active' : ''}`}
            onClick={() => setViewMode('profit')}
            aria-pressed={viewMode === 'profit'}
          >
            Profit Focus
          </button>
        </div>
      </div>

      <div className="card chart-card">
        <div className="chart-legend" aria-label="Chart legend">
          {viewMode === 'both' && (
            <span className="legend-item">
              <span className="legend-swatch legend-swatch--revenue" aria-hidden="true" />
              Revenue (₹ L)
            </span>
          )}
          <span className="legend-item">
            <span className="legend-swatch legend-swatch--profit" aria-hidden="true" />
            Profit (₹ L)
          </span>
          <span className="legend-item">
            <span className="legend-swatch legend-swatch--loss" aria-hidden="true" />
            Net loss (₹ L)
          </span>
          {hasMissing && (
            <span className="legend-item">
              <span className="legend-swatch legend-swatch--missing" aria-hidden="true" />
              Missing FY (not zero)
            </span>
          )}
          {hasRevised && (
            <span className="legend-item">
              <span className="legend-swatch legend-swatch--revised" aria-hidden="true" />
              Revised filing
            </span>
          )}
          {hasFlagged && (
            <span className="legend-item">
              <span className="legend-swatch legend-swatch--flagged" aria-hidden="true" />
              Flagged anomaly
            </span>
          )}
        </div>

        <figure className="chart-figure">
          <div className="chart-scroll">
            <svg
              viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
              className="financial-chart-svg"
              role="img"
              aria-label="Bar chart showing annual revenue and profit in INR lakhs by financial year"
            >
              <defs>
                <pattern
                  id="missing-hatch"
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#cbd5e1" strokeWidth="2" />
                </pattern>
              </defs>

              {/* Horizontal gridlines and Y-axis tick labels */}
              {scale.ticks.map((tick) => {
                const y = toY(tick);
                const isZero = tick === 0;
                return (
                  <g key={tick}>
                    <line
                      x1={MARGIN.left}
                      y1={y}
                      x2={CHART_WIDTH - MARGIN.right}
                      y2={y}
                      stroke={isZero ? '#64748b' : '#e2e8f0'}
                      strokeWidth={isZero ? 1.5 : 1}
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

              {/* Y-axis unit caption */}
              <text
                x={MARGIN.left}
                y={MARGIN.top - 12}
                textAnchor="start"
                className="chart-unit-label"
              >
                INR Lakhs
              </text>

              {/* Bars / Missing slots per FY */}
              {yearlyStory.map((entry, idx) => {
                const slotX = MARGIN.left + idx * slotWidth;
                const centerX = slotX + slotWidth / 2;
                const isActive = activeIndex === idx;

                if (entry.isMissing) {
                  const boxWidth = Math.max(slotWidth * 0.62, 24);
                  return (
                    <g
                      key={entry.financialYear}
                      className="chart-slot"
                      tabIndex={0}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onMouseLeave={() => setActiveIndex(null)}
                      onFocus={() => setActiveIndex(idx)}
                      onBlur={() => setActiveIndex(null)}
                      aria-label={`FY ${entry.financialYear}: Missing filing, no data reported`}
                    >
                      <rect
                        x={centerX - boxWidth / 2}
                        y={MARGIN.top + 6}
                        width={boxWidth}
                        height={plotHeight - 10}
                        rx="4"
                        fill="url(#missing-hatch)"
                        fillOpacity="0.65"
                        stroke={isActive ? '#475569' : '#cbd5e1'}
                        strokeDasharray="4 3"
                        strokeWidth={isActive ? 1.5 : 1}
                      />
                      <text
                        x={centerX}
                        y={MARGIN.top + plotHeight / 2}
                        textAnchor="middle"
                        className="chart-missing-label"
                      >
                        No data
                      </text>
                      <text
                        x={centerX}
                        y={CHART_HEIGHT - 22}
                        textAnchor="middle"
                        className="chart-x-label chart-x-label--muted"
                      >
                        {entry.financialYear}
                      </text>
                    </g>
                  );
                }

                const barWidth =
                  viewMode === 'both'
                    ? Math.min(slotWidth * 0.34, 30)
                    : Math.min(slotWidth * 0.46, 42);
                const gap = viewMode === 'both' ? 4 : 0;

                const revX = centerX - barWidth - gap / 2;
                const profX = viewMode === 'both' ? centerX + gap / 2 : centerX - barWidth / 2;

                const revVal = entry.revenueLakhs ?? 0;
                const revY = revVal >= 0 ? toY(revVal) : zeroY;
                const revH = Math.max(Math.abs(toY(revVal) - zeroY), revVal !== 0 ? 2.5 : 0);

                const profVal = entry.profitLakhs ?? 0;
                const profY = profVal >= 0 ? toY(profVal) : zeroY;
                const profH = Math.max(Math.abs(toY(profVal) - zeroY), profVal !== 0 ? 2.5 : 0);

                const revFill = entry.hasAnomaly ? '#d97706' : '#164266';
                const profFill = entry.hasAnomaly
                  ? '#f59e0b'
                  : profVal < 0
                    ? '#be123c'
                    : '#0f766e';

                const indicatorY = Math.min(
                  viewMode === 'both' ? revY : profY,
                  profY,
                  zeroY
                ) - 10;

                return (
                  <g
                    key={entry.financialYear}
                    className="chart-slot"
                    tabIndex={0}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseLeave={() => setActiveIndex(null)}
                    onFocus={() => setActiveIndex(idx)}
                    onBlur={() => setActiveIndex(null)}
                    aria-label={`FY ${entry.financialYear}: Revenue ${formatLakhs(entry.revenueLakhs)}, Profit ${formatLakhs(entry.profitLakhs)}${entry.hasAnomaly ? ', flagged anomaly' : ''}${entry.isRevised ? ', revised filing' : ''}`}
                  >
                    {/* Hover highlight band */}
                    <rect
                      x={slotX + 3}
                      y={MARGIN.top}
                      width={Math.max(slotWidth - 6, 10)}
                      height={plotHeight}
                      rx="6"
                      fill={isActive ? 'rgba(22, 66, 102, 0.055)' : 'transparent'}
                    />

                    {/* Revenue bar */}
                    {viewMode === 'both' && entry.revenueLakhs !== null && (
                      <rect
                        x={revX}
                        y={revY}
                        width={barWidth}
                        height={revH}
                        rx="3"
                        fill={revFill}
                        stroke={entry.hasAnomaly ? '#92400e' : 'none'}
                        strokeDasharray={entry.hasAnomaly ? '3 2' : 'none'}
                        strokeWidth={entry.hasAnomaly ? 1.25 : 0}
                      />
                    )}

                    {/* Profit / Loss bar */}
                    {entry.profitLakhs !== null && (
                      <rect
                        x={profX}
                        y={profY}
                        width={barWidth}
                        height={profH}
                        rx="3"
                        fill={profFill}
                        stroke={entry.hasAnomaly ? '#92400e' : 'none'}
                        strokeDasharray={entry.hasAnomaly ? '3 2' : 'none'}
                        strokeWidth={entry.hasAnomaly ? 1.25 : 0}
                      />
                    )}

                    {/* Anomaly flag marker */}
                    {entry.hasAnomaly && (
                      <g transform={`translate(${centerX}, ${Math.max(indicatorY, MARGIN.top + 8)})`}>
                        <path
                          d="M0 -8 L8 6 L-8 6 Z"
                          fill="#fef3c7"
                          stroke="#b45309"
                          strokeWidth="1.5"
                        />
                        <text
                          y="4"
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="700"
                          fill="#92400e"
                        >
                          !
                        </text>
                      </g>
                    )}

                    {/* Revised indicator ring */}
                    {!entry.hasAnomaly && entry.isRevised && (
                      <circle
                        cx={centerX}
                        cy={Math.max(indicatorY, MARGIN.top + 6)}
                        r="4"
                        fill="#e0f2fe"
                        stroke="#0369a1"
                        strokeWidth="1.5"
                      />
                    )}

                    {/* X-axis FY label */}
                    <text
                      x={centerX}
                      y={CHART_HEIGHT - 22}
                      textAnchor="middle"
                      className={`chart-x-label ${entry.hasAnomaly ? 'chart-x-label--warn' : ''}`}
                    >
                      {entry.financialYear}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Interactive detail readout strip (always clean, never clips on mobile) */}
          <div className="chart-inspector" aria-live="polite">
            {activeEntry ? (
              activeEntry.isMissing ? (
                <div className="chart-inspector__content">
                  <strong>{formatFYLabel(activeEntry.financialYear)}</strong>
                  <span className="badge badge--neutral">Missing</span>
                  <span>No Accounts filing exists for this year. Left blank — not plotted as zero.</span>
                </div>
              ) : (
                <div className="chart-inspector__content">
                  <strong>{formatFYLabel(activeEntry.financialYear)}</strong>
                  <span className="chart-inspector__id">{activeEntry.activeFilingId}</span>
                  {activeEntry.isRevised && <span className="badge badge--info">Revised</span>}
                  {activeEntry.hasAnomaly && <span className="badge badge--warning">Anomaly — as reported</span>}
                  <span>
                    Revenue: <strong>{formatLakhs(activeEntry.revenueLakhs)}</strong>{' '}
                    <span className="muted">({formatRawAmount(activeEntry.rawRevenue, activeEntry.rawUnit)})</span>
                  </span>
                  <span>
                    Profit: <strong>{formatLakhs(activeEntry.profitLakhs)}</strong>
                  </span>
                  <span>
                    Margin: <strong>{formatPct(activeEntry.profitMarginPct)}</strong>
                  </span>
                  {activeEntry.revenueYoY?.basis === 'single_year' && (
                    <span>
                      YoY:{' '}
                      <strong className={!activeEntry.revenueYoY.isReliable ? 'text-warn' : ''}>
                        {formatPct(activeEntry.revenueYoY.pct, { showSign: true })}
                        {!activeEntry.revenueYoY.isReliable ? ' *' : ''}
                      </strong>
                    </span>
                  )}
                </div>
              )
            ) : (
              <p className="chart-inspector__hint">
                Hover or focus any year bar to inspect normalized figures, original filing units, and status.
              </p>
            )}
          </div>

          <figcaption className="chart-footnote">
            Values are normalized to INR lakhs using the unit reported in each filing.
            {hasMissing && ' Missing financial years are rendered as hatched gaps, never as zero.'}
            {hasFlagged && ' Years marked with ▲ are flagged data anomalies (displayed as reported, not silently corrected).'}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
