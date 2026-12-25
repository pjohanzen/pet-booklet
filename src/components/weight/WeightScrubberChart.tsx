import { useState } from 'react';
import { diffDays, formatShortDate } from '../../lib/dates';
import {
  formatWeight,
  formatWeightDelta,
  kgToLb,
  type WeightUnit,
} from '../../lib/weight';
import type { WeightLog } from '../../types/models';
import './WeightScrubberChart.css';

export interface WeightScrubberChartProps {
  /** One pet's entries, oldest first. */
  logs: WeightLog[];
  unit: WeightUnit;
}

const SVG_WIDTH = 600;
const SVG_HEIGHT = 220;
const PAD_LEFT = 54;
const PAD_RIGHT = 20;
const PAD_TOP = 18;
const PAD_BOTTOM = 34;

const PLOT_WIDTH = SVG_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;
const DENSE_NODE_THRESHOLD = 40;
// SVG user units: enough room that 15px mobile date ticks never collide.
const MIN_X_TICK_GAP = 150;

export function WeightScrubberChart({ logs, unit }: WeightScrubberChartProps) {
  // A pick only holds for the entries it was made on: after an add or delete
  // the newest one shows again.
  const [picked, setPicked] = useState<{
    ids: string;
    index: number;
  } | null>(null);

  if (logs.length === 0) {
    return (
      <div className="weight-chart-empty sheet-card">
        <p className="weight-chart-empty__title">No weigh-ins recorded yet</p>
        <p className="weight-chart-empty__copy">
          Log a baseline weight below to start tracking trend lines and changes.
        </p>
      </div>
    );
  }

  if (logs.length === 1) {
    return (
      <div className="weight-chart-empty sheet-card">
        <p className="weight-chart-empty__title">
          {formatWeight(logs[0].weight_kg, unit)} on{' '}
          {formatShortDate(logs[0].recorded_at)}
        </p>
        <p className="weight-chart-empty__copy">
          A second weigh-in draws the trend line.
        </p>
      </div>
    );
  }

  const last = logs.length - 1;
  const ids = logs.map((l) => l.id).join();
  const index = picked?.ids === ids ? picked.index : last;
  const select = (next: number) =>
    setPicked({ ids, index: Math.min(last, Math.max(0, next)) });

  const values = logs.map((l) =>
    unit === 'lb' ? kgToLb(l.weight_kg) : l.weight_kg
  );
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = rawMax - rawMin;
  // A flat line gets equal room above and below, never reaching under zero.
  const pad =
    span > 0.001
      ? span * 0.18
      : Math.min(Math.max(0.5, rawMax * 0.12), rawMax);
  const minVal = Math.max(0, rawMin - pad);
  const range = Math.max(0.01, rawMax + pad - minVal);

  const firstDate = logs[0].recorded_at;
  const totalSpanDays = diffDays(firstDate, logs[last].recorded_at);
  // Same-day entries have no time span to scale by, so they fall back to
  // even spacing across the plot instead of collapsing onto one x.
  const useEvenSpacing =
    !Number.isFinite(totalSpanDays) || totalSpanDays <= 0;
  const xRatioFor = (log: WeightLog, idx: number) => {
    if (useEvenSpacing) return idx / last;
    const elapsed = diffDays(firstDate, log.recorded_at);
    if (!Number.isFinite(elapsed)) return idx / last;
    return Math.min(1, Math.max(0, elapsed / totalSpanDays));
  };

  const points = logs.map((log, idx) => ({
    log,
    x: PAD_LEFT + xRatioFor(log, idx) * PLOT_WIDTH,
    y: PAD_TOP + (1 - (values[idx] - minVal) / range) * PLOT_HEIGHT,
  }));

  // Enough decimals to tell the labels apart when a tiny pet gains a few grams.
  const tickDecimals = Math.max(
    unit === 'lb' ? 1 : 2,
    Math.ceil(-Math.log10(range / 3))
  );
  const yTicks = [0, 1 / 3, 2 / 3, 1].map((ratio) => ({
    y: PAD_TOP + ratio * PLOT_HEIGHT,
    label: (minVal + (1 - ratio) * range).toFixed(tickDecimals),
  }));

  // Middle tick: the point closest to the middle of the date span when dates
  // are scaled, or the middle point on the even-spacing fallback.
  const middleTickIndex = (() => {
    if (useEvenSpacing) return Math.floor(last / 2);
    let best = 1;
    let bestDistance = Infinity;
    for (let i = 1; i < last; i += 1) {
      const elapsed = diffDays(firstDate, logs[i].recorded_at);
      if (!Number.isFinite(elapsed)) continue;
      const distance = Math.abs(elapsed - totalSpanDays / 2);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    return best;
  })();

  const xTicks: Array<{
    index: number;
    label: string;
    anchor: 'start' | 'middle' | 'end';
  }> = [];
  {
    const seenIndexes = new Set<number>();
    const seenLabels = new Set<string>();
    for (const i of [0, middleTickIndex, last]) {
      if (seenIndexes.has(i)) continue;
      seenIndexes.add(i);
      const label = formatShortDate(logs[i].recorded_at);
      // A second tick with the same date adds noise, not information.
      if (seenLabels.has(label)) continue;
      const isFirst = i === 0;
      const isLast = i === last;
      if (!isFirst && !isLast) {
        const leftGap = points[i].x - points[0].x;
        const rightGap = points[last].x - points[i].x;
        if (leftGap < MIN_X_TICK_GAP || rightGap < MIN_X_TICK_GAP) continue;
      }
      seenLabels.add(label);
      xTicks.push({
        index: i,
        label,
        anchor: isFirst ? 'start' : isLast ? 'end' : 'middle',
      });
    }
  }

  const activePoint = points[index];
  const activeLog = activePoint.log;
  const prevLog = index > 0 ? logs[index - 1] : null;
  const isDense = logs.length > DENSE_NODE_THRESHOLD;

  const deltaText = prevLog
    ? `${formatWeightDelta(prevLog.weight_kg, activeLog.weight_kg, unit)} since ${formatShortDate(prevLog.recorded_at)}`
    : 'Baseline weigh-in';

  const snapToPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * SVG_WIDTH;
    // Snap to the nearest drawn point, not an evenly spaced index: dates and
    // multiple same-day weigh-ins do not sit at equal intervals.
    let closest = 0;
    let closestDistance = Infinity;
    for (let i = 0; i < points.length; i += 1) {
      const distance = Math.abs(points[i].x - svgX);
      if (distance < closestDistance) {
        closestDistance = distance;
        closest = i;
      }
    }
    select(closest);
  };

  // The browser releases the capture on pointerup and pointercancel, so there
  // is no drag state of our own that could get stuck.
  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    snapToPointer(e);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (
      e.pointerType === 'mouse' ||
      e.currentTarget.hasPointerCapture(e.pointerId)
    ) {
      snapToPointer(e);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const targets: Record<string, number> = {
      ArrowLeft: index - 1,
      ArrowDown: index - 1,
      ArrowRight: index + 1,
      ArrowUp: index + 1,
      Home: 0,
      End: last,
    };
    if (!(e.key in targets)) return;
    e.preventDefault();
    select(targets[e.key]);
  };

  return (
    <div className="weight-scrubber sheet-card">
      <div className="weight-readout">
        <div className="weight-readout__primary">
          <span className="weight-readout__value mono">
            {formatWeight(activeLog.weight_kg, unit)}
          </span>
          <span className="weight-readout__date mono">
            {formatShortDate(activeLog.recorded_at)}
          </span>
        </div>

        <div className="weight-readout__secondary">
          <span className="weight-readout__delta mono">{deltaText}</span>
          {activeLog.note && (
            <span className="weight-readout__note">· {activeLog.note}</span>
          )}
        </div>
      </div>

      <div
        className="weight-scrubber__plot"
        tabIndex={0}
        role="slider"
        aria-label="Weigh-in shown on the weight chart"
        aria-valuemin={1}
        aria-valuemax={logs.length}
        aria-valuenow={index + 1}
        aria-valuetext={`${formatShortDate(activeLog.recorded_at)}, ${formatWeight(activeLog.weight_kg, unit)}`}
        onKeyDown={handleKeyDown}
      >
        <svg
          className="weight-svg"
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
        >
          {/* Horizontal graph-paper gridlines + Y ticks */}
          {yTicks.map((tick) => (
            <g key={tick.y}>
              <line
                x1={PAD_LEFT}
                y1={tick.y}
                x2={SVG_WIDTH - PAD_RIGHT}
                y2={tick.y}
                stroke="var(--ink)"
                strokeOpacity="0.1"
              />
              <text
                x={PAD_LEFT - 8}
                y={tick.y + 3.5}
                textAnchor="end"
                className="weight-svg__tick weight-svg__tick--y"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {/* Vertical graph-paper gridlines */}
          {Array.from({ length: 5 }, (_, i) => {
            const x = PAD_LEFT + (i / 4) * PLOT_WIDTH;
            return (
              <line
                key={i}
                x1={x}
                y1={PAD_TOP}
                x2={x}
                y2={SVG_HEIGHT - PAD_BOTTOM}
                stroke="var(--ink)"
                strokeOpacity="0.1"
              />
            );
          })}

          {/* Plot baseline border */}
          <line
            x1={PAD_LEFT}
            y1={SVG_HEIGHT - PAD_BOTTOM}
            x2={SVG_WIDTH - PAD_RIGHT}
            y2={SVG_HEIGHT - PAD_BOTTOM}
            stroke="var(--ink)"
            strokeOpacity="0.35"
          />

          {/* X-axis date ticks */}
          {xTicks.map((tick) => (
            <text
              key={tick.index}
              x={points[tick.index].x}
              y={SVG_HEIGHT - 12}
              textAnchor={tick.anchor}
              className="weight-svg__tick weight-svg__tick--x"
            >
              {tick.label}
            </text>
          ))}

          {/* Weight trend polyline */}
          <polyline
            className="weight-svg__trend"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={points
              .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
              .join(' ')}
          />

          {/* Active vertical hairline */}
          <line
            className="weight-svg__hairline"
            x1={activePoint.x}
            y1={PAD_TOP}
            x2={activePoint.x}
            y2={SVG_HEIGHT - PAD_BOTTOM}
            stroke="var(--ink)"
            strokeDasharray="3 3"
          />

          {/* Inactive nodes: small, quiet dots once the history gets long. */}
          {points.map((pt, idx) =>
            idx === index ? null : (
              <circle
                key={pt.log.id}
                className="weight-svg__node"
                data-dense={isDense ? 'true' : undefined}
                cx={pt.x}
                cy={pt.y}
                r={isDense ? 2 : 4}
                fill={isDense ? 'var(--ink-muted)' : 'var(--surface)'}
                fillOpacity={isDense ? 0.7 : 1}
                stroke="var(--ink)"
                strokeOpacity={isDense ? 0.55 : 1}
                strokeWidth={isDense ? 0.85 : 1.75}
              />
            )
          )}

          {/* Snapped active node */}
          <circle
            className="weight-svg__active-halo"
            cx={activePoint.x}
            cy={activePoint.y}
            r={9.5}
            fill="var(--amber)"
            fillOpacity="0.28"
            stroke="var(--amber)"
            strokeWidth="1.75"
          />
          <circle
            className="weight-svg__active-dot"
            cx={activePoint.x}
            cy={activePoint.y}
            r={5.5}
            fill="var(--ink-deep)"
          />
        </svg>
      </div>
    </div>
  );
}
