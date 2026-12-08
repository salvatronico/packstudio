import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Box,
  Camera,
  Check,
  Download,
  Image as ImageIcon,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  PACKAGING_PRESETS,
  usePackagingStore,
} from '../store/usePackagingStore';
import { getPackagingFormat } from '../packaging/registry';
import { downloadDielineSvg } from '../utils/exportDielineSvg';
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
  const uploadedTexture = usePackagingStore((s) => s.uploadedTexture);
  const returnToHome = usePackagingStore((s) => s.returnToHome);
  const enterPresentation = usePackagingStore((s) => s.enterPresentation);
  const setUploadedTexture = usePackagingStore((s) => s.setUploadedTexture);
  const loadArtworkFile = usePackagingStore((s) => s.loadArtworkFile);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pngPopoverRef = useRef<HTMLDivElement>(null);

  const [svgFeedback, setSvgFeedback] = useState<'idle' | 'downloaded'>('idle');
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

  const handleDownloadSvg = () => {
    downloadDielineSvg(formatId, dimensions);
    setSvgFeedback('downloaded');
    window.setTimeout(() => setSvgFeedback('idle'), 2200);
  };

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

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void loadArtworkFile(file);
    e.target.value = '';
  };

  return (
    <header className="relative z-40 flex h-12 w-full shrink-0 items-center justify-between border-b border-[#383838] bg-[#252525] px-3">
      {/* Left: Brand Identity (click to return smoothly to Home without losing project state) */}
      <button
        type="button"
        onClick={returnToHome}
        title="Volver a la pantalla de inicio"
        className="group flex shrink-0 cursor-pointer items-center gap-2 rounded-md py-1 pr-1.5 text-left transition-opacity hover:opacity-90"
      >
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0d99ff]/15 border border-[#0d99ff]/30 text-[#0d99ff] transition-colors group-hover:border-[#0d99ff]/60 group-hover:bg-[#0d99ff]/25">
          <Box className="h-4 w-4 stroke-[2]" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[13px] font-semibold tracking-tight text-[#ececec] group-hover:text-white">
            PackStudio
          </span>
          <span className="hidden lg:inline-block rounded bg-[#1e1e1e] border border-[#383838] px-1.5 py-0.5 text-[10px] font-medium text-[#8a8a8a]">
            Beta
          </span>
        </div>
      </button>

      {/* Center: Clean Minimalist Active Format / Preset Indicator */}
      <div className="pointer-events-none hidden md:flex items-center gap-2 rounded-md border border-[#323232] bg-[#1e1e1e]/85 px-2.5 py-1">
        <span className="h-1.5 w-1.5 rounded-full bg-[#0d99ff]" />
        <span className="max-w-[200px] truncate text-[11px] font-medium text-[#e4e4e7]">
          {activeLabel}
        </span>
        <span className="text-[#4a4a4f]">·</span>
        <span className="text-[11px] text-[#9a9a9a] tabular-nums">
          {dimensions.width} × {dimensions.height} × {dimensions.depth} mm
        </span>
      </div>

      {/* Right: Action Buttons (Descargar Troquel SVG · Subir Diseño · Exportar PNG) */}
      <div
        data-tour="export-actions"
        className="flex shrink-0 items-center gap-1.5"
      >
        {/* Download 1:1 mm SVG Dieline */}
        <button
          type="button"
          onClick={handleDownloadSvg}
          title="Descargar troquel vectorial 1:1 en milímetros (Figma / Illustrator)"
          className={`flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
            svgFeedback === 'downloaded'
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : 'border-[#383838] bg-[#2c2c2c] text-[#dcdcdc] hover:bg-[#353535] hover:text-white'
          }`}
        >
          {svgFeedback === 'downloaded' ? (
            <>
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>SVG descargado</span>
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5 shrink-0 text-[#a1a1a1]" />
              <span>
                <span className="hidden xl:inline">Descargar </span>Troquel SVG
              </span>
            </>
          )}
        </button>

        {/* Upload Artwork */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.svg,.webp,image/png,image/jpeg,image/svg+xml,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        {uploadedTexture ? (
          <div className="flex h-7 items-center gap-1.5 rounded-md border border-[#0d99ff]/40 bg-[#0d99ff]/15 pl-2 pr-1 text-[11px] font-medium text-[#6ec4ff]">
            <ImageIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="max-w-[96px] truncate" title={uploadedTexture.name}>
              {uploadedTexture.name}
            </span>
            <button
              type="button"
              onClick={() => setUploadedTexture(null)}
              title="Quitar diseño"
              className="flex h-5 w-5 items-center justify-center rounded hover:bg-[#0d99ff]/25 text-[#9bd6ff]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Subir imagen PNG, JPG o SVG del troquel"
            className="flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#383838] bg-[#2c2c2c] px-2.5 text-[11px] font-medium text-[#dcdcdc] transition-colors hover:bg-[#353535] hover:text-white"
          >
            <Upload className="h-3.5 w-3.5 shrink-0 text-[#a1a1a1]" />
            <span>Subir Diseño</span>
          </button>
        )}

        {/* Export HD Mockup PNG Popover */}
        <div ref={pngPopoverRef} className="relative">
          <button
            type="button"
            onClick={() => setPngOpen((v) => !v)}
            aria-expanded={pngOpen}
            title="Exportar render PNG de alta resolución"
            className={`flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
              pngOpen
                ? 'bg-[#0088ee] text-white'
                : 'bg-[#0d99ff] text-white hover:bg-[#0088ee]'
            }`}
          >
            <Camera className="h-3.5 w-3.5 shrink-0" />
            <span>Exportar PNG</span>
          </button>

          {pngOpen && (
            <div className="absolute right-0 top-9 z-50 w-64 rounded-lg border border-[#3d3d3d] bg-[#252525] p-3 shadow-2xl">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#ececec]">
                  Exportar Mockup PNG
                </span>
                <button
                  type="button"
                  onClick={() => setPngOpen(false)}
                  className="rounded p-0.5 text-[#7a7a7a] hover:bg-[#333333] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Resolution selector */}
              <div className="mb-3">
                <span className="mb-1.5 block text-[10px] font-medium text-[#8e8e8e]">
                  Resolución
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-md border border-[#363636] bg-[#1e1e1e] p-0.5">
                  {SCALE_OPTIONS.map((opt) => {
                    const selected = pngScale === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPngScale(opt.value)}
                        className={`flex flex-col items-center justify-center rounded-[4px] py-1 transition-colors ${
                          selected
                            ? 'bg-[#353535] text-white'
                            : 'text-[#8e8e8e] hover:text-[#dcdcdc]'
                        }`}
                      >
                        <span className="text-[11px] font-semibold leading-tight">
                          {opt.label}
                        </span>
                        <span className="text-[9px] text-[#8a8a8a]">
                          {opt.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Background selector */}
              <div className="mb-3">
                <span className="mb-1.5 block text-[10px] font-medium text-[#8e8e8e]">
                  Fondo
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-md border border-[#363636] bg-[#1e1e1e] p-0.5">
                  <button
                    type="button"
                    onClick={() => setPngBg('studio')}
                    className={`h-7 rounded-[4px] text-[10px] font-medium transition-colors ${
                      pngBg === 'studio'
                        ? 'bg-[#353535] text-white'
                        : 'text-[#8e8e8e] hover:text-[#dcdcdc]'
                    }`}
                  >
                    Estudio actual
                  </button>
                  <button
                    type="button"
                    onClick={() => setPngBg('transparent')}
                    className={`h-7 rounded-[4px] text-[10px] font-medium transition-colors ${
                      pngBg === 'transparent'
                        ? 'bg-[#353535] text-white'
                        : 'text-[#8e8e8e] hover:text-[#dcdcdc]'
                    }`}
                  >
                    Transparente
                  </button>
                </div>
                <p className="mt-1.5 text-[10px] text-[#787878]">
                  {pngBg === 'transparent'
                    ? 'Exporta PNG con canal alfa real sin fondo, rejilla ni cotas.'
                    : 'Incluye el ciclorama de estudio y las sombras limpias sin cotas.'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleExportPng}
                disabled={pngStatus === 'capturing'}
                className={`flex h-8 w-full items-center justify-center gap-1.5 rounded-md text-[11px] font-semibold transition-colors ${
                  pngStatus === 'done'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#0d99ff] text-white hover:bg-[#0088ee]'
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

        {/* Dedicated Photoshoot Presentation Mode */}
        <button
          type="button"
          onClick={enterPresentation}
          title="Abrir Modo Presentación fotográfica 3D e IA"
          className="flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-[#0d99ff]/45 bg-[#0d99ff]/14 px-2.5 text-[11px] font-semibold text-[#7cc8ff] transition-colors hover:border-[#0d99ff]/80 hover:bg-[#0d99ff]/24 hover:text-white"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#38bdf8]" />
          <span>Presentación</span>
        </button>

        {/* Account / Cloud Sync Menu */}
        <div className="mx-0.5 h-4 w-px bg-[#383838]" />
        <AccountMenu variant="studio" />
      </div>
    </header>
  );
}
