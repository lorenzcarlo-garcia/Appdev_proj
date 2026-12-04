import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// value = { start: 'YYYY-MM', end: 'YYYY-MM' } | null
// onChange receives { start, end }
// max = 'YYYY-MM' (usually current month)

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MAX_MONTHS = 11; // max span inclusive

const toYM    = (y, m) => `${y}-${String(m + 1).padStart(2, '0')}`;
const ymYear  = ym => Number(ym.slice(0, 4));
const ymMonth = ym => Number(ym.slice(5, 7)) - 1; // 0-indexed
const ymDiff  = (a, b) => (ymYear(b) - ymYear(a)) * 12 + (ymMonth(b) - ymMonth(a));

// Confirmed colours.
const SEL_CIRCLE = '#0f5c55';
const SEL_BG     = '#d7eae7';
const SEL_MID    = '#0d4a44';
// Preview (hover) colours.
const PRV_CIRCLE = '#1f7268';
const PRV_BG     = '#e6f2ef';
const PRV_MID    = '#1a5e57';

export default function MonthPicker({ value, onChange, max }) {
  const [year, setYear]            = useState(() => ymYear(value?.start || max || new Date().toISOString().slice(0,7)));
  const [pending, setPending]      = useState(null); // 'YYYY-MM' first click
  const [hovered, setHovered]      = useState(null);

  useEffect(() => { if (value?.start) setYear(ymYear(value.start)); }, [value?.start]);
  useEffect(() => { setPending(null); }, [value]);

  const isPickingEnd = pending !== null;

  // Decide what range to draw.
  let drawStart = null, drawEnd = null, isPreview = false;
  if (isPickingEnd) {
    isPreview  = true;
    drawStart  = pending;
    const validEnd = hovered && hovered >= pending && ymDiff(pending, hovered) < MAX_MONTHS;
    drawEnd    = validEnd ? hovered : pending;
  } else if (value?.start && value?.end) {
    drawStart = value.start;
    drawEnd   = value.end;
  }

  const circleColor = isPreview ? PRV_CIRCLE : SEL_CIRCLE;
  const bgColor     = isPreview ? PRV_BG     : SEL_BG;
  const midColor    = isPreview ? PRV_MID    : SEL_MID;

  const handleClick = ym => {
    if (max && ym > max) return;
    if (!isPickingEnd) {
      setPending(ym);
    } else {
      if (ym < pending) {
        setPending(ym);
      } else if (ymDiff(pending, ym) >= MAX_MONTHS) {
        setPending(ym); // too far — restart
      } else {
        onChange({ start: pending, end: ym });
        setPending(null);
      }
    }
  };

  const hint = isPickingEnd
    ? `Start: ${pending} — click end month (max ${MAX_MONTHS} months)`
    : value?.start
    ? 'Click a month to start a new range'
    : 'Click to set the start month';

  const maxYear = max ? ymYear(max) : 9999;

  return (
    <div
      className="inline-block select-none rounded-control border border-rule bg-surface"
      onMouseLeave={() => setHovered(null)}
    >
      {/* ── Year navigation ───────────────────────────────────────── */}
      <div className="flex items-center gap-1 px-3 pt-3 pb-2">
        <button type="button" onClick={() => setYear(y => y - 1)}
          className="flex h-8 w-8 items-center justify-center rounded-control text-muted hover:bg-canvas"
          aria-label="Previous year">
          <ChevronLeft size={15} />
        </button>
        <span className="flex-1 text-center text-sm font-semibold">{year}</span>
        <button type="button" onClick={() => setYear(y => y + 1)}
          disabled={year >= maxYear}
          className="flex h-8 w-8 items-center justify-center rounded-control text-muted hover:bg-canvas disabled:opacity-30"
          aria-label="Next year">
          <ChevronRight size={15} />
        </button>
      </div>

      {/* ── 4×3 month grid ────────────────────────────────────────── */}
      <div className="grid grid-cols-4 gap-y-1 px-3 pb-3">
        {MONTHS.map((name, mi) => {
          const ym       = toYM(year, mi);
          const disabled = !!(max && ym > max);
          const inRange  = drawStart && drawEnd && ym >= drawStart && ym <= drawEnd;
          const isStart  = drawStart && ym === drawStart;
          const isEnd    = drawEnd   && ym === drawEnd;
          const isMid    = inRange && !isStart && !isEnd;
          const tooFar   = isPickingEnd && ym > pending && ymDiff(pending, ym) >= MAX_MONTHS;
          const before   = isPickingEnd && ym < pending;
          const isSingle = drawStart && drawEnd && drawStart === drawEnd;

          // Grid column of this month (0-indexed).
          const col = mi % 4;
          const isFirstCol = col === 0;
          const isLastCol  = col === 3;

          return (
            <div key={ym} className="relative flex h-10 items-center justify-center">
              {/* Range background */}
              {inRange && !isSingle && (
                <span aria-hidden="true" style={{
                  position: 'absolute',
                  insetBlock: '3px',
                  left:  isStart ? '50%' : (isFirstCol ? '-4px' : 0),
                  right: isEnd   ? '50%' : (isLastCol  ? '-4px' : 0),
                  background: bgColor,
                  pointerEvents: 'none',
                }} />
              )}

              {/* Circle on start and end (isSingle means both isStart and isEnd are true for that cell) */}
              {(isStart || isEnd) && (
                <span aria-hidden="true" style={{
                  position: 'absolute',
                  width: 44, height: 34,
                  borderRadius: '0.5rem',
                  background: circleColor,
                  pointerEvents: 'none',
                }} />
              )}

              {/* Hover ring in phase 1 */}
              {!isPickingEnd && !inRange && hovered === ym && !disabled && (
                <span aria-hidden="true" style={{
                  position: 'absolute',
                  width: 44, height: 34,
                  borderRadius: '0.5rem',
                  border: `2px solid ${SEL_CIRCLE}`,
                  pointerEvents: 'none',
                }} />
              )}

              <button
                type="button"
                disabled={disabled}
                onMouseEnter={() => !disabled && setHovered(ym)}
                onClick={() => handleClick(ym)}
                aria-label={ym}
                aria-pressed={!!(value?.start && ym >= value.start && ym <= value.end)}
                style={{
                  position: 'relative',
                  zIndex: 1,
                  color: (isStart || isEnd || isSingle) ? '#ffffff'
                    : isMid ? midColor : undefined,
                  fontWeight: (isStart || isEnd || isSingle) ? 600 : undefined,
                  opacity: (disabled || tooFar) ? 0.3 : 1,
                  cursor: (disabled || tooFar) ? 'not-allowed' : 'pointer',
                }}
                className={`flex h-10 w-full items-center justify-center rounded-lg text-sm transition-colors ${(isStart||isEnd)?'':'text-ink hover:bg-canvas'}`}
              >
                {name}
              </button>
            </div>
          );
        })}
      </div>

      {/* ── Phase hint ────────────────────────────────────────────── */}
      <p className="border-t border-line px-3 py-2 text-[11px] text-muted">{hint}</p>
    </div>
  );
}
