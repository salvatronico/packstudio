import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Camera, Check, Download, Sparkles, X } from 'lucide-react';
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
  const returnToHome = usePackagingStore((s) => s.returnToHome);
  const enterPresentation = usePackagingStore((s) => s.enterPresentation);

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

  return (
    <header className="relative z-40 flex h-12 w-full shrink-0 items-center justify-between border-b border-[#34343c] bg-[#222226] px-3.5">
      {/* Left: Brand Identity */}
      <button
        type="button"
        onClick={returnToHome}
        title="Volver a la pantalla de inicio"
        className="group flex shrink-0 cursor-pointer items-center gap-2 rounded-md py-1 pr-1.5 text-left transition-opacity hover:opacity-90"
      >
        <div className="flex h-7 w-7 items-center justify-center rounded-md border border-[#3c3c46] bg-[#2c2c32] text-[#e4e4e7] transition-colors group-hover:border-[#52525e] group-hover:text-white">
          <Box className="h-4 w-4 stroke-[2]" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[13.5px] font-semibold tracking-tight text-[#f0f0f4] group-hover:text-white">
            PackStudio
          </span>
          <span className="hidden lg:inline-block rounded border border-[#34343c] bg-[#1a1a1e] px-1.5 py-0.5 text-[10px] font-medium text-[#8a8a96]">
            Beta
          </span>
        </div>
      </button>

      {/* Center: Clean Minimalist Active Format / Preset Indicator */}
      <div className="pointer-events-none hidden md:flex items-center gap-2 rounded-full border border-[#32323a] bg-[#1a1a1e]/90 px-3 py-1">
        <span className="h-1.5 w-1.5 rounded-full bg-[#a1a1aa]" />
        <span className="max-w-[220px] truncate text-[12px] font-medium text-[#ececef]">
          {activeLabel}
        </span>
        <span className="text-[#4a4a54]">·</span>
        <span className="text-[11.5px] text-[#9a9aa6] tabular-nums">
          {dimensions.width} × {dimensions.height} × {dimensions.depth} mm
        </span>
      </div>

      {/* Right: Render en vivo · Exportar PNG · Account */}
      <div
        data-tour="export-actions"
        className="flex shrink-0 items-center gap-2"
      >
        {/* Dedicated Live Render Mode */}
        <button
          type="button"
          onClick={enterPresentation}
          title="Abrir Render en vivo 3D"
          className="flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3d3d48] bg-[#2b2b32] px-3 text-[12px] font-medium text-[#ececf0] transition-colors hover:border-[#545462] hover:bg-[#34343d] hover:text-white"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#c8c8d4]" />
          <span>Render en vivo</span>
        </button>

        {/* Export HD Mockup PNG Popover */}
        <div ref={pngPopoverRef} className="relative">
          <button
            type="button"
            onClick={() => setPngOpen((v) => !v)}
            aria-expanded={pngOpen}
            title="Exportar render PNG de alta resolución"
            className={`flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[12px] font-semibold transition-colors ${
              pngOpen
                ? 'bg-[#e4e4e7] text-[#141418]'
                : 'bg-[#f4f4f5] text-[#18181b] hover:bg-white'
            }`}
          >
            <Camera className="h-3.5 w-3.5 shrink-0" />
            <span>Exportar PNG</span>
          </button>

          {pngOpen && (
            <div className="absolute right-0 top-10 z-50 w-68 rounded-xl border border-[#3d3d46] bg-[#242429] p-3.5 shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#f0f0f4]">
                  Exportar Mockup PNG
                </span>
                <button
                  type="button"
                  onClick={() => setPngOpen(false)}
                  className="cursor-pointer rounded p-0.5 text-[#7a7a86] hover:bg-[#33333c] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Resolution selector */}
              <div className="mb-3">
                <span className="mb-1.5 block text-[11px] font-medium text-[#92929e]">
                  Resolución
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#36363e] bg-[#1a1a1e] p-0.5">
                  {SCALE_OPTIONS.map((opt) => {
                    const selected = pngScale === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPngScale(opt.value)}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-md py-1.5 transition-colors ${
                          selected
                            ? 'bg-[#35353e] text-white'
                            : 'text-[#8e8e98] hover:text-[#dcdce2]'
                        }`}
                      >
                        <span className="text-[11.5px] font-semibold leading-tight">
                          {opt.label}
                        </span>
                        <span className="text-[9.5px] text-[#8a8a94]">
                          {opt.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Background selector */}
              <div className="mb-3.5">
                <span className="mb-1.5 block text-[11px] font-medium text-[#92929e]">
                  Fondo
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#36363e] bg-[#1a1a1e] p-0.5">
                  <button
                    type="button"
                    onClick={() => setPngBg('studio')}
                    className={`h-8 cursor-pointer rounded-md text-[11px] font-medium transition-colors ${
                      pngBg === 'studio'
                        ? 'bg-[#35353e] text-white'
                        : 'text-[#8e8e98] hover:text-[#dcdce2]'
                    }`}
                  >
                    Estudio actual
                  </button>
                  <button
                    type="button"
                    onClick={() => setPngBg('transparent')}
                    className={`h-8 cursor-pointer rounded-md text-[11px] font-medium transition-colors ${
                      pngBg === 'transparent'
                        ? 'bg-[#35353e] text-white'
                        : 'text-[#8e8e98] hover:text-[#dcdce2]'
                    }`}
                  >
                    Transparente
                  </button>
                </div>
                <p className="mt-1.5 text-[10.5px] text-[#7c7c88]">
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
                    : 'bg-[#f4f4f5] text-[#18181b] hover:bg-white'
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

        <div className="mx-0.5 h-4 w-px bg-[#36363e]" />
        <AccountMenu variant="studio" />
      </div>
    </header>
  );
}
