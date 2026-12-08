import { useEffect, useRef, useState } from 'react';
import type { DimensionRange } from '../packaging/types';

interface ScrubNumberInputProps {
  label: string;
  shortKey: string;
  value: number;
  range: DimensionRange;
  isDecimal?: boolean;
  onChange: (value: number) => void;
}

/**
 * Compact Figma-style numeric input with `mm` unit suffix and horizontal drag-scrubbing
 * on its short key letter (W / H / D / T). Supports exact keyboard entry and live scrubbing.
 */
export function ScrubNumberInput({
  label,
  shortKey,
  value,
  range,
  isDecimal = false,
  onChange,
}: ScrubNumberInputProps) {
  const { min, max, step } = range;
  const [draft, setDraft] = useState(
    isDecimal ? value.toFixed(2) : String(value)
  );
  const [focused, setFocused] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const dragStartRef = useRef<{ x: number; startVal: number } | null>(null);

  useEffect(() => {
    if (!focused) {
      setDraft(isDecimal ? value.toFixed(2) : String(value));
    }
  }, [value, focused, isDecimal]);

  const commitValue = (raw: string) => {
    const parsed = parseFloat(raw.replace(',', '.'));
    if (!Number.isNaN(parsed)) {
      onChange(parsed);
    } else {
      setDraft(isDecimal ? value.toFixed(2) : String(value));
    }
  };

  const handleLabelPointerDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, startVal: value };
    setScrubbing(true);
  };

  const handleLabelPointerMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const sensitivity = isDecimal ? 0.015 : 0.8;
    const next = dragStartRef.current.startVal + dx * sensitivity;
    const clamped = Math.min(max, Math.max(min, next));
    onChange(clamped);
  };

  const handleLabelPointerUp = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!dragStartRef.current) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    dragStartRef.current = null;
    setScrubbing(false);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-medium text-[var(--ui-text-secondary)]">{label}</span>
      <div
        className={`brand-focus group flex h-9 items-center rounded-lg border bg-[var(--ui-input)] px-2.5 transition-all ${
          scrubbing
            ? 'brand-active-card border-[var(--ui-brand-border)]'
            : 'border-[var(--ui-border)] hover:border-[var(--ui-border-strong)]'
        }`}
      >
        <span
          onPointerDown={handleLabelPointerDown}
          onPointerMove={handleLabelPointerMove}
          onPointerUp={handleLabelPointerUp}
          title={`Arrastra horizontalmente para ajustar ${label.toLowerCase()}`}
          className={`mr-2 w-4 cursor-ew-resize select-none text-center text-[11px] font-semibold transition-colors ${
            scrubbing
              ? 'text-[var(--ui-brand-ink)]'
              : 'text-[var(--ui-text-muted)] group-hover:text-[var(--ui-text)]'
          }`}
        >
          {shortKey}
        </span>

        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={draft}
          onFocus={(e) => {
            setFocused(true);
            e.currentTarget.select();
          }}
          onBlur={() => {
            setFocused(false);
            commitValue(draft);
          }}
          onChange={(e) => {
            setDraft(e.target.value);
            const parsed = parseFloat(e.target.value);
            if (!Number.isNaN(parsed) && parsed >= min && parsed <= max) {
              onChange(parsed);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commitValue(draft);
              e.currentTarget.blur();
            }
          }}
          className="w-full min-w-0 bg-transparent text-[13px] font-medium text-[var(--ui-text)] outline-none tabular-nums"
        />

        <span className="ml-1.5 shrink-0 text-[11px] font-medium text-[var(--ui-text-muted)]">
          mm
        </span>
      </div>
    </div>
  );
}
