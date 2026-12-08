import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  Moon,
  Redo2,
  Sparkles,
  Sun,
  Undo2,
  X,
} from 'lucide-react';
import {
  PACKAGING_PRESETS,
  usePackagingStore,
} from '../store/usePackagingStore';
import { getPackagingFormat } from '../packaging/registry';
import {
  captureStudioMockupPng,
  type PngExportBackground,
  type PngExportScale,
} from '../utils/studioCaptureBridge';
import { AccountMenu } from './AccountMenu';

const SCALE_OPTIONS: Array<{ value: PngExportScale; label: string; hint: string }> = [
  { value: 1, label: '1x', hint: 'Pantalla' },
  { value: 2, label: '2x', hint: 'HD' },
  { value: 3, label: '3x', hint: 'Ultra HD' },
];

export function TopBar() {
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const activePresetId = usePackagingStore((s) => s.activePresetId);
  const customPresets = usePackagingStore((s) => s.customPresets);
  const uiTheme = usePackagingStore((s) => s.uiTheme);
  const canUndo = usePackagingStore((s) => s.historyPast.length > 0);
  const canRedo = usePackagingStore((s) => s.historyFuture.length > 0);

  const returnToHome = usePackagingStore((s) => s.returnToHome);
  const enterPresentation = usePackagingStore((s) => s.enterPresentation);
  const toggleUiTheme = usePackagingStore((s) => s.toggleUiTheme);
  const undo = usePackagingStore((s) => s.undo);
  const redo = usePackagingStore((s) => s.redo);

  const pngPopoverRef = useRef<HTMLDivElement>(null);

  const [pngOpen, setPngOpen] = useState(false);
  const [pngScale, setPngScale] = useState<PngExportScale>(2);
  const [pngBg, setPngBg] = useState<PngExportBackground>('studio');
  const [pngStatus, setPngStatus] = useState<'idle' | 'capturing' | 'done'>('idle');

  const activeFormat = useMemo(() => getPackagingFormat(formatId), [formatId]);
  const activeLabel = useMemo(() => {
    if (!activePresetId) return activeFormat.name;
    const builtIn = PACKAGING_PRESETS.find((p) => p.id === activePresetId);
    if (builtIn) return builtIn.name;
    const custom = customPresets.find((p) => p.id === activePresetId);
    if (custom) return custom.name;
    return activeFormat.name;
  }, [activePresetId, customPresets, activeFormat.name]);

  // Close PNG export popover on outside click or Escape
  useEffect(() => {
    if (!pngOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        pngPopoverRef.current &&
        !pngPopoverRef.current.contains(e.target as Node)
      ) {
        setPngOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPngOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [pngOpen]);

  const handleExportPng = async () => {
    if (pngStatus === 'capturing') return;
    setPngStatus('capturing');
    try {
      await captureStudioMockupPng({
        scale: pngScale,
        background: pngBg,
        filename: `packstudio-mockup-${formatId}.png`,
      });
      setPngStatus('done');
      window.setTimeout(() => {
        setPngStatus('idle');
        setPngOpen(false);
      }, 1100);
    } catch {
      setPngStatus('idle');
    }
  };

  const brandLogoSrc = `${import.meta.env.BASE_URL}brand/logo-full-${
    uiTheme === 'dark' ? 'white' : 'black'
  }.png`;

  return (
    <header className="relative z-40 flex h-12 w-full shrink-0 items-center justify-between border-b border-[var(--ui-border)] bg-[var(--ui-topbar)] px-3.5 transition-colors duration-200">
      {/* Left: Official PackStudio Brand Logo + Compact Undo / Redo */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={returnToHome}
          title="Volver a la pantalla de inicio"
          className="flex shrink-0 cursor-pointer items-center rounded-md py-1 pr-1 transition-opacity hover:opacity-85"
        >
          <img
            src={brandLogoSrc}
            alt="PackStudio"
            draggable={false}
            className="h-[22px] w-auto select-none object-contain"
          />
        </button>

        <div className="mx-0.5 h-4 w-px bg-[var(--ui-border)]" />

        {/* Discreet Undo / Redo History Controls */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title="Deshacer (Ctrl+Z)"
            aria-label="Deshacer"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[var(--ui-text-secondary)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title="Rehacer (Ctrl+Shift+Z)"
            aria-label="Rehacer"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[var(--ui-text-secondary)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Center: Clean Minimalist Active Format / Preset Indicator */}
      <div className="pointer-events-none hidden md:flex items-center gap-2 rounded-full border border-[var(--ui-border)] bg-[var(--ui-card)] px-3 py-1">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--ui-brand-ink)]" />
        <span className="max-w-[220px] truncate text-[12px] font-medium text-[var(--ui-text)]">
          {activeLabel}
        </span>
        <span className="text-[var(--ui-border-strong)]">·</span>
        <span className="text-[11.5px] text-[var(--ui-text-secondary)] tabular-nums">
          {dimensions.width} × {dimensions.height} × {dimensions.depth} mm
        </span>
      </div>

      {/* Right: Render en vivo (#00229E) · Exportar PNG · Theme Toggle · Account */}
      <div
        data-tour="export-actions"
        className="flex shrink-0 items-center gap-2"
      >
        {/* Primary Brand Action: Render en vivo */}
        <button
          type="button"
          onClick={enterPresentation}
          title="Abrir Render en vivo 3D"
          className="flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#00229E] px-3 text-[12px] font-medium text-white shadow-[0_2px_12px_rgba(0,34,158,0.28)] transition-all hover:bg-[#1236B8] hover:shadow-[0_4px_16px_rgba(0,34,158,0.38)]"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-white/90" />
          <span>Render en vivo</span>
        </button>

        {/* Export HD Mockup PNG Popover */}
        <div ref={pngPopoverRef} className="relative">
          <button
            type="button"
            onClick={() => setPngOpen((v) => !v)}
            aria-expanded={pngOpen}
            title="Exportar render PNG de alta resolución"
            className={`flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-[12px] font-medium transition-colors ${
              pngOpen
                ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-surface)] text-[var(--ui-text)]'
                : 'border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)] hover:border-[var(--ui-border-strong)] hover:bg-[var(--ui-surface-hover)]'
            }`}
          >
            <Camera className="h-3.5 w-3.5 shrink-0 text-[var(--ui-text-secondary)]" />
            <span>Exportar PNG</span>
          </button>

          {pngOpen && (
            <div className="absolute right-0 top-10 z-50 w-68 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-popover)] p-3.5 text-[var(--ui-text)] shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[var(--ui-text)]">
                  Exportar Mockup PNG
                </span>
                <button
                  type="button"
                  onClick={() => setPngOpen(false)}
                  className="cursor-pointer rounded p-0.5 text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Resolution selector */}
              <div className="mb-3">
                <span className="mb-1.5 block text-[11px] font-medium text-[var(--ui-text-secondary)]">
                  Resolución
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] p-0.5">
                  {SCALE_OPTIONS.map((opt) => {
                    const selected = pngScale === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPngScale(opt.value)}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-md py-1.5 transition-colors ${
                          selected
                            ? 'bg-[var(--ui-surface-hover)] text-[var(--ui-text)] shadow-xs'
                            : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                        }`}
                      >
                        <span className="text-[11.5px] font-semibold leading-tight">
                          {opt.label}
                        </span>
                        <span className="text-[9.5px] text-[var(--ui-text-muted)]">
                          {opt.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Background selector */}
              <div className="mb-3.5">
                <span className="mb-1.5 block text-[11px] font-medium text-[var(--ui-text-secondary)]">
                  Fondo
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setPngBg('studio')}
                    className={`h-8 cursor-pointer rounded-md text-[11px] font-medium transition-colors ${
                      pngBg === 'studio'
                        ? 'bg-[var(--ui-surface-hover)] text-[var(--ui-text)] shadow-xs'
                        : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                    }`}
                  >
                    Estudio actual
                  </button>
                  <button
                    type="button"
                    onClick={() => setPngBg('transparent')}
                    className={`h-8 cursor-pointer rounded-md text-[11px] font-medium transition-colors ${
                      pngBg === 'transparent'
                        ? 'bg-[var(--ui-surface-hover)] text-[var(--ui-text)] shadow-xs'
                        : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                    }`}
                  >
                    Transparente
                  </button>
                </div>
                <p className="mt-1.5 text-[10.5px] text-[var(--ui-text-muted)]">
                  {pngBg === 'transparent'
                    ? 'Exporta PNG con canal alfa real sin fondo, rejilla ni cotas.'
                    : 'Incluye el ciclorama de estudio y las sombras limpias sin cotas.'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleExportPng}
                disabled={pngStatus === 'capturing'}
                className={`flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg text-[12px] font-semibold transition-colors ${
                  pngStatus === 'done'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#00229E] text-white hover:bg-[#1236B8]'
                }`}
              >
                {pngStatus === 'done' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Mockup descargado</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {pngStatus === 'capturing'
                        ? 'Renderizando...'
                        : 'Descargar Mockup PNG'}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        <div className="mx-0.5 h-4 w-px bg-[var(--ui-border)]" />

        {/* Minimalist Dark / Light Theme Toggle */}
        <button
          type="button"
          onClick={toggleUiTheme}
          title={
            uiTheme === 'dark'
              ? 'Cambiar a Modo Claro'
              : 'Cambiar a Modo Oscuro'
          }
          aria-label={
            uiTheme === 'dark'
              ? 'Cambiar a Modo Claro'
              : 'Cambiar a Modo Oscuro'
          }
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-secondary)] transition-colors hover:border-[var(--ui-border-strong)] hover:bg-[var(--ui-surface-hover)] hover:text-[var(--ui-text)]"
        >
          {uiTheme === 'dark' ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          )}
        </button>

        <AccountMenu variant="studio" />
      </div>
    </header>
  );
}
