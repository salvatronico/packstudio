import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Save, X } from 'lucide-react';
import { usePackagingStore } from '../store/usePackagingStore';
import { getPackagingFormat } from '../packaging/registry';
import type { DimensionRange } from '../packaging/types';

interface CanvasQuickDimsPopoverProps {
  position: { x: number; y: number } | null;
  onClose: () => void;
}

const POPOVER_W = 228;
const POPOVER_EST_H = 228;
const EDGE_MARGIN = 12;

interface QuickDimRowProps {
  shortKey: 'W' | 'H' | 'D';
  label: string;
  value: number;
  range: DimensionRange;
  onChange: (value: number) => void;
}

function QuickDimRow({
  shortKey,
  label,
  value,
  range,
  onChange,
}: QuickDimRowProps) {
  const { min, max, step } = range;
  const isDecimal = step < 1;
  const [draft, setDraft] = useState(
    isDecimal ? value.toFixed(1) : String(value)
  );
  const [focused, setFocused] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const dragStartRef = useRef<{ x: number; startVal: number } | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const latestRef = useRef({ value, min, max, step, isDecimal, onChange });
  latestRef.current = { value, min, max, step, isDecimal, onChange };

  useEffect(() => {
    if (!focused) {
      setDraft(isDecimal ? value.toFixed(1) : String(value));
    }
  }, [value, focused, isDecimal]);

  // Non-passive wheel listener so rolling the mouse wheel adjusts mm live without zooming the 3D camera
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const { value: cur, min: lo, max: hi, step: st, isDecimal: dec, onChange: cb } =
        latestRef.current;
      const dir = e.deltaY < 0 ? 1 : -1;
      const baseInc = dec ? st : 1;
      const delta = e.shiftKey ? baseInc * 5 : baseInc;
      const next = Math.min(hi, Math.max(lo, Number((cur + dir * delta).toFixed(2))));
      cb(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const commit = (raw: string) => {
    const parsed = parseFloat(raw.replace(',', '.'));
    if (!Number.isNaN(parsed)) {
      onChange(parsed);
    } else {
      setDraft(isDecimal ? value.toFixed(1) : String(value));
    }
  };

  const handleScrubDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, startVal: value };
    setScrubbing(true);
  };

  const handleScrubMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const sens = isDecimal ? 0.05 : 0.75;
    const next = dragStartRef.current.startVal + dx * sens;
    onChange(Math.min(max, Math.max(min, next)));
  };

  const handleScrubUp = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!dragStartRef.current) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    dragStartRef.current = null;
    setScrubbing(false);
  };

  return (
    <div
      ref={rowRef}
      title={`${label}: rueda del mouse ±1 mm (Shift ±5 mm) o arrastra ${shortKey}`}
      className={`brand-focus group flex h-7 items-center gap-1.5 rounded-md border bg-[var(--ui-input)] px-2 transition-colors ${
        scrubbing
          ? 'border-[var(--ui-brand-border)]'
          : 'border-[var(--ui-border)] hover:border-[var(--ui-border-strong)]'
      }`}
    >
      <span
        onPointerDown={handleScrubDown}
        onPointerMove={handleScrubMove}
        onPointerUp={handleScrubUp}
        className={`w-3.5 shrink-0 cursor-ew-resize select-none text-center text-[10.5px] font-bold transition-colors ${
          scrubbing
            ? 'text-[var(--ui-brand-ink)]'
            : 'text-[var(--ui-text-muted)] group-hover:text-[var(--ui-brand-ink)]'
        }`}
      >
        {shortKey}
      </span>

      <span className="w-[54px] shrink-0 text-[10px] text-[var(--ui-text-secondary)]">
        {label}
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
          commit(draft);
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
            commit(draft);
            e.currentTarget.blur();
          }
        }}
        className="w-full min-w-0 bg-transparent text-right text-[11px] font-semibold text-[var(--ui-text)] outline-none tabular-nums"
      />

      <span className="shrink-0 text-[9.5px] font-medium text-[var(--ui-text-muted)]">
        mm
      </span>
    </div>
  );
}

export function CanvasQuickDimsPopover({
  position,
  onClose,
}: CanvasQuickDimsPopoverProps) {
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const setDimension = usePackagingStore((s) => s.setDimension);
  const saveCustomPreset = usePackagingStore((s) => s.saveCustomPreset);

  const [presetName, setPresetName] = useState('');
  const [savedOk, setSavedOk] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeFormat = useMemo(() => getPackagingFormat(formatId), [formatId]);

  // Reset mini preset input whenever popover opens
  useEffect(() => {
    if (position) {
      setPresetName('');
      setSavedOk(false);
    }
  }, [position]);

  // Prevent wheel anywhere on popover from zooming 3D camera behind it
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !position) return;
    const stopWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    el.addEventListener('wheel', stopWheel, { passive: false });
    return () => el.removeEventListener('wheel', stopWheel);
  }, [position]);

  // Close on Escape or outside pointerdown
  useEffect(() => {
    if (!position) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [position, onClose]);

  if (!position) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const left = Math.max(
    EDGE_MARGIN,
    Math.min(vw - POPOVER_W - EDGE_MARGIN, position.x)
  );
  const top = Math.max(
    56,
    Math.min(vh - POPOVER_EST_H - EDGE_MARGIN, position.y)
  );

  const handleSave = () => {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    saveCustomPreset(trimmed);
    setPresetName('');
    setSavedOk(true);
    window.setTimeout(() => setSavedOk(false), 1600);
  };

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-label="Medidas rápidas"
      onContextMenu={(e) => e.preventDefault()}
      style={{ left, top, width: POPOVER_W }}
      className="pointer-events-auto fixed z-[65] rounded-xl border border-[var(--ui-border)] bg-[var(--ui-popover)] p-2.5 text-[var(--ui-text)] shadow-[0_18px_42px_rgba(0,0,0,0.45)] backdrop-blur-md"
    >
      {/* Mini Header */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ui-brand-ink)]" />
          <span className="truncate text-[11px] font-semibold text-[var(--ui-text)]">
            {activeFormat.shortName}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar menú rápido"
          className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
        >
          <X className="h-3 w-3" />
        </button>
      </div>

      {/* Live Millimeter Inputs (W / H / D) with wheel & scrub support */}
      <div className="flex flex-col gap-1.5">
        <QuickDimRow
          shortKey="W"
          label="Ancho"
          value={dimensions.width}
          range={activeFormat.dimensionLimits.width}
          onChange={(v) => setDimension('width', v)}
        />
        <QuickDimRow
          shortKey="H"
          label="Alto"
          value={dimensions.height}
          range={activeFormat.dimensionLimits.height}
          onChange={(v) => setDimension('height', v)}
        />
        <QuickDimRow
          shortKey="D"
          label="Prof."
          value={dimensions.depth}
          range={activeFormat.dimensionLimits.depth}
          onChange={(v) => setDimension('depth', v)}
        />
      </div>

      <p className="mt-1.5 text-[9.5px] text-[var(--ui-text-muted)]">
        Rueda sobre campo: ±1 mm · Shift: ±5 mm
      </p>

      {/* Ultra-Compact Save Preset Footer */}
      <div className="mt-2 flex items-center gap-1.5 border-t border-[var(--ui-border)] pt-2">
        <input
          type="text"
          maxLength={40}
          value={presetName}
          onChange={(e) => setPresetName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSave();
          }}
          placeholder="Nombre del preset..."
          className="brand-focus h-6 min-w-0 flex-1 rounded border border-[var(--ui-border)] bg-[var(--ui-input)] px-1.5 text-[10.5px] text-[var(--ui-text)] placeholder:text-[var(--ui-text-muted)] outline-none"
        />
        <button
          type="button"
          onClick={handleSave}
          disabled={!presetName.trim() && !savedOk}
          className={`flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded px-2 text-[10.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
            savedOk
              ? 'bg-emerald-600 text-white'
              : 'bg-[#00229E] text-white hover:bg-[#1236B8]'
          }`}
        >
          {savedOk ? (
            <>
              <Check className="h-3 w-3" />
              <span>Listo</span>
            </>
          ) : (
            <>
              <Save className="h-3 w-3" />
              <span>Guardar</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
