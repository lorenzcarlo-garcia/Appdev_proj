import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const toUTC  = t => new Date(t + 'T00:00:00Z');
const toISO  = d => d.toISOString().slice(0, 10);
const shift  = (t, n) => toISO(new Date(toUTC(t).getTime() + n * 86400000));
const toMon  = t => shift(t, -((toUTC(t).getUTCDay() + 6) % 7));

const MONTH_FMT = new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const DAY_HDR   = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

// SEL = firm selection; HOV = hover preview (lighter)
const SEL_CIRCLE = '#0f5c55';
const SEL_RANGE  = '#d7eae7';
const HOV_CIRCLE = '#1f7268';
const HOV_RANGE  = '#e6f2ef';

export default function WeekPicker({ value, onChange, max }) {
  const [view, setView]       = useState(() => (value || max || toISO(new Date())).slice(0, 7));
  const [hovered, setHovered] = useState(null);

  // Keep the displayed month in sync when a quick-pick changes value externally.
  useEffect(() => { if (value) setView(value.slice(0, 7)); }, [value]);

  const selMon = value  ? toMon(value)  : null;
  const hovMon = hovered ? toMon(hovered) : null;
  const actMon = hovMon ?? selMon;
  const isHov  = hovMon !== null;

  const circleColor = isHov ? HOV_CIRCLE : SEL_CIRCLE;
  const rangeBg     = isHov ? HOV_RANGE  : SEL_RANGE;

  // Build 6×7 grid starting from the Monday of the week containing the 1st.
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

  return (
    <div
      className="inline-block select-none rounded-control border border-rule bg-surface"
      onMouseLeave={() => setHovered(null)}
    >
      {/* ── Month navigation ───────────────────────────────────── */}
      <div className="flex items-center gap-1 px-3 pt-3 pb-1">
        <button
          type="button"
          onClick={() => goMonth(-1)}
          className="flex h-8 w-8 items-center justify-center rounded-control text-muted hover:bg-canvas"
          aria-label="Previous month"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="flex-1 text-center text-sm font-semibold">
          {MONTH_FMT.format(toUTC(`${view}-01`))}
        </span>
        <button
          type="button"
          onClick={() => goMonth(1)}
          disabled={!!(max && view >= max.slice(0, 7))}
          className="flex h-8 w-8 items-center justify-center rounded-control text-muted hover:bg-canvas disabled:opacity-30"
          aria-label="Next month"
        >
          <ChevronRight size={15} />
        </button>
      </div>

      {/* ── Day-of-week headers ────────────────────────────────── */}
      <div className="grid grid-cols-7 px-2">
        {DAY_HDR.map(h => (
          <div key={h} className="flex h-7 items-center justify-center text-[11px] font-semibold text-muted">
            {h}
          </div>
        ))}
      </div>

      {/* ── Calendar rows ──────────────────────────────────────── */}
      <div className="px-2 pb-3">
        {rows.map((row, ri) => {
          // row[0] is always Monday because the grid is Mon-first.
          const rowMon = row[0];
          const active = actMon === rowMon;

          return (
            <div key={ri} className="grid grid-cols-7">
              {row.map((day, di) => {
                const isStart  = di === 0; // Monday
                const isEnd    = di === 6; // Sunday
                const disabled = !!(max && day > max);
                const inView   = day.slice(0, 7) === view;

                return (
                  <div key={day} className="relative flex h-9 items-center justify-center">
                    {/* Range tint — rectangle spanning middle days, half-width caps on Mon/Sun */}
                    {active && (
                      <span
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          insetBlock: '4px',
                          left:  isStart ? '50%' : 0,
                          right: isEnd   ? '50%' : 0,
                          background: rangeBg,
                          pointerEvents: 'none',
                        }}
                      />
                    )}

                    {/* Filled circle on Monday and Sunday */}
                    {active && (isStart || isEnd) && (
                      <span
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          width: 32,
                          height: 32,
                          borderRadius: '50%',
                          background: circleColor,
                          pointerEvents: 'none',
                        }}
                      />
                    )}

                    <button
                      type="button"
                      disabled={disabled}
                      onMouseEnter={() => !disabled && setHovered(day)}
                      onClick={() => { if (!disabled) onChange(day); }}
                      aria-label={day}
                      aria-pressed={!!(selMon && rowMon === selMon)}
                      style={{
                        position: 'relative',
                        zIndex: 1,
                        color: active && (isStart || isEnd)
                          ? '#ffffff'
                          : active
                          ? '#0d4a44'
                          : undefined,
                        fontWeight: active && (isStart || isEnd) ? 600 : undefined,
                      }}
                      className={[
                        'flex h-9 w-9 items-center justify-center rounded-full text-sm transition-colors',
                        disabled ? 'cursor-not-allowed opacity-30' : 'cursor-pointer',
                        !active && inView  ? 'text-ink hover:bg-canvas'  : '',
                        !active && !inView ? 'text-muted/40' : '',
                      ].join(' ')}
                    >
                      {Number(day.slice(8))}
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
