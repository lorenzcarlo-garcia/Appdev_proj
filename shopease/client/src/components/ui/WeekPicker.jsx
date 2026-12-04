import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const toUTC  = t => new Date(t + 'T00:00:00Z');
const toISO  = d => d.toISOString().slice(0, 10);
const shift  = (t, n) => toISO(new Date(toUTC(t).getTime() + n * 86400000));
const dayDiff = (a, b) => Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86400000);

const MONTH_FMT = new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const DAY_HDR   = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

// Confirmed selection colours (saturated).
const SEL_CIRCLE = '#0f5c55';
const SEL_RANGE  = '#d7eae7';
const SEL_MID    = '#0d4a44';
// In-progress / hover colours (lighter).
const PRV_CIRCLE = '#1f7268';
const PRV_RANGE  = '#e6f2ef';
const PRV_MID    = '#1a5e57';

// Max consecutive days selectable.
const MAX_DAYS = 7;

export default function WeekPicker({ value, onChange, max }) {
  // value = { start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' } | null
  const [view, setView]             = useState(() => (value?.start || max || toISO(new Date())).slice(0, 7));
  const [pendingStart, setPending]  = useState(null); // first click landed, waiting for end
  const [hovered, setHovered]       = useState(null);

  // Sync calendar view when parent pushes a new confirmed value (e.g. quick-pick buttons).
  useEffect(() => { if (value?.start) setView(value.start.slice(0, 7)); }, [value?.start]);
  // Reset pending selection when parent changes value externally.
  useEffect(() => { setPending(null); }, [value]);

  const isPickingEnd = pendingStart !== null;

  // ── Decide what range to draw ────────────────────────────────────
  // Phase 1 (no pending): show confirmed value.
  // Phase 2 (pending start set): show pendingStart → hovered preview; ignore confirmed value.
  let drawStart = null, drawEnd = null, isPreview = false;
  if (isPickingEnd) {
    isPreview = true;
    drawStart = pendingStart;
    // Show preview range only when hovered is a valid end candidate.
    if (hovered && hovered >= pendingStart && dayDiff(pendingStart, hovered) < MAX_DAYS) {
      drawEnd = hovered;
    } else {
      drawEnd = pendingStart; // just the start dot until a valid end is hovered
    }
  } else if (value?.start && value?.end) {
    drawStart = value.start;
    drawEnd   = value.end;
  }

  const circleColor = isPreview ? PRV_CIRCLE : SEL_CIRCLE;
  const rangeBg     = isPreview ? PRV_RANGE  : SEL_RANGE;
  const midColor    = isPreview ? PRV_MID    : SEL_MID;

  // ── Build 6×7 Mon-first grid ─────────────────────────────────────
  const first     = toUTC(`${view}-01`);
  const gridStart = shift(toISO(first), -((first.getUTCDay() + 6) % 7));
  const rows = Array.from({ length: 6 }, (_, r) =>
    Array.from({ length: 7 }, (_, c) => shift(gridStart, r * 7 + c))
  );

  const goMonth = dir => {
    const d = toUTC(`${view}-01`);
    d.setUTCMonth(d.getUTCMonth() + dir);
    setView(toISO(d).slice(0, 7));
  };

  const handleClick = day => {
    if (max && day > max) return;
    if (!isPickingEnd) {
      // Phase 1 → set start.
      setPending(day);
      setView(day.slice(0, 7));
    } else {
      if (day < pendingStart) {
        // Clicked before start → restart.
        setPending(day);
        setView(day.slice(0, 7));
      } else if (dayDiff(pendingStart, day) >= MAX_DAYS) {
        // Too far out → restart from this day.
        setPending(day);
        setView(day.slice(0, 7));
      } else {
        // Confirm range.
        onChange({ start: pendingStart, end: day });
        setPending(null);
      }
    }
  };

  const handleHover = day => {
    if (max && day > max) return;
    setHovered(day);
  };

  // Phase indicator text shown below the calendar.
  const hint = isPickingEnd
    ? `Start: ${pendingStart} — now click the end day (max ${MAX_DAYS} days)`
    : value?.start
    ? 'Click a day to start a new range'
    : 'Click to set the start day';

  return (
    <div
      className="inline-block select-none rounded-control border border-rule bg-surface"
      onMouseLeave={() => setHovered(null)}
    >
      {/* ── Month navigation ──────────────────────────────────────── */}
      <div className="flex items-center gap-1 px-3 pt-3 pb-1">
        <button type="button" onClick={() => goMonth(-1)}
          className="flex h-8 w-8 items-center justify-center rounded-control text-muted hover:bg-canvas"
          aria-label="Previous month">
          <ChevronLeft size={15} />
        </button>
        <span className="flex-1 text-center text-sm font-semibold">
          {MONTH_FMT.format(toUTC(`${view}-01`))}
        </span>
        <button type="button" onClick={() => goMonth(1)}
          disabled={!!(max && view >= max.slice(0, 7))}
          className="flex h-8 w-8 items-center justify-center rounded-control text-muted hover:bg-canvas disabled:opacity-30"
          aria-label="Next month">
          <ChevronRight size={15} />
        </button>
      </div>

      {/* ── Day-of-week headers ───────────────────────────────────── */}
      <div className="grid grid-cols-7 px-2">
        {DAY_HDR.map(h => (
          <div key={h} className="flex h-7 items-center justify-center text-[11px] font-semibold text-muted">
            {h}
          </div>
        ))}
      </div>

      {/* ── Calendar rows ─────────────────────────────────────────── */}
      <div className="px-2">
        {rows.map((row, ri) => (
          <div key={ri} className="grid grid-cols-7">
            {row.map((day, di) => {
              const disabled   = !!(max && day > max);
              const inView     = day.slice(0, 7) === view;
              const inRange    = drawStart && drawEnd && day >= drawStart && day <= drawEnd;
              const isStart    = drawStart && day === drawStart;
              const isEnd      = drawEnd   && day === drawEnd;
              const isMid      = inRange && !isStart && !isEnd;
              // Out-of-reach in phase 2: past MAX_DAYS from pendingStart.
              const tooFar     = isPickingEnd && day > pendingStart && dayDiff(pendingStart, day) >= MAX_DAYS;
              // Before pendingStart in phase 2 (would restart).
              const beforeStart = isPickingEnd && day < pendingStart;

              return (
                <div key={day} className="relative flex h-9 items-center justify-center">
                  {/* Range tint — half-cap on start, half-cap on end, full on mid */}
                  {inRange && drawStart !== drawEnd && (
                    <span aria-hidden="true" style={{
                      position: 'absolute',
                      insetBlock: '4px',
                      left:  isStart ? '50%' : 0,
                      right: isEnd   ? '50%' : 0,
                      background: rangeBg,
                      pointerEvents: 'none',
                    }} />
                  )}

                  {/* Filled circle on start and end */}
                  {(isStart || isEnd) && (
                    <span aria-hidden="true" style={{
                      position: 'absolute',
                      width: 32, height: 32,
                      borderRadius: '50%',
                      background: circleColor,
                      pointerEvents: 'none',
                    }} />
                  )}

                  {/* Hover ring in phase 1 (shows what would become the start) */}
                  {!isPickingEnd && !inRange && hovered === day && !disabled && (
                    <span aria-hidden="true" style={{
                      position: 'absolute',
                      width: 32, height: 32,
                      borderRadius: '50%',
                      border: `2px solid ${SEL_CIRCLE}`,
                      pointerEvents: 'none',
                    }} />
                  )}

                  <button
                    type="button"
                    disabled={disabled}
                    onMouseEnter={() => handleHover(day)}
                    onClick={() => handleClick(day)}
                    aria-label={day}
                    aria-pressed={!!(value?.start && day >= value.start && day <= value.end)}
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      color: (isStart || isEnd) ? '#ffffff'
                        : isMid                 ? midColor
                        : undefined,
                      fontWeight: (isStart || isEnd) ? 600 : undefined,
                      opacity: (disabled || tooFar) ? 0.3 : 1,
                      cursor: disabled ? 'not-allowed' : tooFar ? 'not-allowed' : 'pointer',
                    }}
                    className={[
                      'flex h-9 w-9 items-center justify-center rounded-full text-sm transition-colors',
                      !inRange && !tooFar && inView  ? 'text-ink hover:bg-canvas'   : '',
                      !inRange && !inView            ? 'text-muted/40'              : '',
                      beforeStart && hovered === day ? 'ring-1 ring-inset ring-muted/50 rounded-full' : '',
                    ].join(' ')}
                  >
                    {Number(day.slice(8))}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* ── Phase hint ────────────────────────────────────────────── */}
      <p className="border-t border-line px-3 py-2 text-[11px] text-muted">{hint}</p>
    </div>
  );
}
