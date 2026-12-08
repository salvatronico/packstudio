import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Box,
  Camera,
  Check,
  Download,
  Image as ImageIcon,
  LayoutPanelTop,
  Upload,
  X,
} from 'lucide-react';
import { usePackagingStore } from '../store/usePackagingStore';
import { downloadDielineSvg } from '../utils/exportDielineSvg';
import {
  captureStudioMockupPng,
  type PngExportBackground,
  type PngExportScale,
} from '../utils/studioCaptureBridge';

const SCALE_OPTIONS: Array<{ value: PngExportScale; label: string; hint: string }> = [
  { value: 1, label: '1x', hint: 'Pantalla' },
  { value: 2, label: '2x', hint: 'HD' },
  { value: 3, label: '3x', hint: 'Ultra HD' },
];

export function TopBar() {
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const viewMode = usePackagingStore((s) => s.viewMode);
  const foldProgress = usePackagingStore((s) => s.foldProgress);
  const uploadedTexture = usePackagingStore((s) => s.uploadedTexture);
  const returnToHome = usePackagingStore((s) => s.returnToHome);
  const animateToViewMode = usePackagingStore((s) => s.animateToViewMode);
  const setFoldProgress = usePackagingStore((s) => s.setFoldProgress);
  const setUploadedTexture = usePackagingStore((s) => s.setUploadedTexture);
  const loadArtworkFile = usePackagingStore((s) => s.loadArtworkFile);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pngPopoverRef = useRef<HTMLDivElement>(null);

  const [svgFeedback, setSvgFeedback] = useState<'idle' | 'downloaded'>('idle');
  const [pngOpen, setPngOpen] = useState(false);
  const [pngScale, setPngScale] = useState<PngExportScale>(2);
  const [pngBg, setPngBg] = useState<PngExportBackground>('studio');
  const [pngStatus, setPngStatus] = useState<'idle' | 'capturing' | 'done'>('idle');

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

  const handleModeChange = (mode: '3d' | 'dieline') => {
    animateToViewMode(mode, 1200);
  };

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

  const foldPercent = Math.round(foldProgress * 100);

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
          <span className="hidden xl:inline-block rounded bg-[#1e1e1e] border border-[#383838] px-1.5 py-0.5 text-[10px] font-medium text-[#8a8a8a]">
            Beta
          </span>
        </div>
      </button>

      {/* Center: Segmented View Control + Subtle Fold Slider */}
      <div className="flex shrink-0 items-center gap-2.5">
        <div
          role="tablist"
          aria-label="Modo de visualización"
          className="flex items-center rounded-md border border-[#383838] bg-[#1e1e1e] p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === '3d'}
            onClick={() => handleModeChange('3d')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-[5px] px-2.5 py-1 text-[11px] font-medium transition-colors ${
              viewMode === '3d'
                ? 'bg-[#333333] text-[#ffffff] shadow-xs'
                : 'text-[#9a9a9a] hover:text-[#e5e5e5]'
            }`}
          >
            <Box className="h-3.5 w-3.5 shrink-0" />
            <span>3D Armado</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'dieline'}
            onClick={() => handleModeChange('dieline')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-[5px] px-2.5 py-1 text-[11px] font-medium transition-colors ${
              viewMode === 'dieline'
                ? 'bg-[#333333] text-[#ffffff] shadow-xs'
                : 'text-[#9a9a9a] hover:text-[#e5e5e5]'
            }`}
          >
            <LayoutPanelTop className="h-3.5 w-3.5 shrink-0" />
            <span>Troquel Plano</span>
          </button>
        </div>

        {/* Subtle Fold Progress Slider (0% - 100%) */}
        <div className="hidden md:flex items-center gap-1.5 rounded-md border border-[#323232] bg-[#1e1e1e]/80 px-2 py-1">
          <span className="hidden lg:inline text-[11px] font-medium text-[#8a8a8a]">
            Plegado
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={foldPercent}
            aria-label="Porcentaje de plegado"
            onChange={(e) => setFoldProgress(Number(e.target.value) / 100)}
            className="figma-slider w-14 lg:w-20 xl:w-24"
          />
          <span className="w-7 text-right text-[11px] font-medium text-[#d4d4d4] tabular-nums">
            {foldPercent}%
          </span>
        </div>
      </div>

      {/* Right: Action Buttons (Export PNG HD + Download SVG Dieline + Upload Artwork) */}
      <div className="flex shrink-0 items-center gap-1.5">
        {/* Export HD Mockup PNG Popover */}
        <div ref={pngPopoverRef} className="relative">
          <button
            type="button"
            onClick={() => setPngOpen((v) => !v)}
            aria-expanded={pngOpen}
            title="Exportar render PNG de alta resolución"
            className={`flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
              pngOpen
                ? 'border-[#0d99ff] bg-[#0d99ff]/15 text-white'
                : 'border-[#383838] bg-[#2c2c2c] text-[#dcdcdc] hover:bg-[#353535] hover:text-white'
            }`}
          >
            <Camera className="h-3.5 w-3.5 shrink-0 text-[#a1a1a1]" />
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
                    ? 'Exporta PNG con canal alfa real sin fondo ni ciclorama.'
                    : 'Incluye el ciclorama de estudio y las sombras actuales.'}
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
            className="flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#0d99ff] px-2.5 text-[11px] font-medium text-white shadow-xs transition-colors hover:bg-[#0088ee] active:bg-[#0077d4]"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            <span>Subir Diseño</span>
          </button>
        )}
      </div>
    </header>
  );
}
