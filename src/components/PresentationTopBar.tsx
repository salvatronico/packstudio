import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Download,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  usePackagingStore,
  type PresentationAspectRatio,
} from '../store/usePackagingStore';
import {
  capturePresentationPhotoPng,
  captureProductCutout,
} from '../utils/studioCaptureBridge';
import {
  buildPhotoPrompt,
  copyTextToClipboard,
} from '../utils/buildPhotoPrompt';
import { AccountMenu } from './AccountMenu';

const ASPECT_OPTIONS: Array<{ id: PresentationAspectRatio; label: string }> = [
  { id: 'free', label: 'Libre' },
  { id: '16:9', label: '16:9' },
  { id: '4:5', label: '4:5' },
  { id: '1:1', label: '1:1' },
  { id: '9:16', label: '9:16' },
];

type ExportMode = 'full-scene' | 'cutout';
type ExportQuality = 2 | 3;

function buildLivePromptFromStore(): string {
  const s = usePackagingStore.getState();
  return buildPhotoPrompt({
    formatId: s.formatId,
    dimensions: s.dimensions,
    material: s.material,
    finish: s.finish,
    inkMode: s.inkMode,
    hasArtwork: Boolean(s.uploadedTexture),
    hdri: s.presentationHdri,
    surface: s.presentationSurface,
    bokeh: s.presentationBokeh,
    envRotation: s.presentationEnvRotation,
    bgIntensity: s.presentationBgIntensity,
    exposure: s.presentationExposure,
    focalLength: s.presentationFocalLength,
    lighting: s.presentationLighting,
    sunAngle: s.presentationSunAngle,
    lightIntensity: s.presentationLightIntensity,
    envShadows: s.presentationEnvShadows,
    props: s.presentationProps,
    propsLayout: s.presentationPropsLayout,
    propsSpacing: s.presentationPropsSpacing,
    aspect: s.presentationAspect,
    language: s.promptLanguage,
    style: s.promptStyle,
    strictFidelity: s.promptStrictFidelity,
  });
}

export function PresentationTopBar() {
  const formatId = usePackagingStore((s) => s.formatId);
  const presentationHdri = usePackagingStore((s) => s.presentationHdri);
  const presentationSurface = usePackagingStore((s) => s.presentationSurface);
  const presentationAspect = usePackagingStore((s) => s.presentationAspect);
  const exitPresentation = usePackagingStore((s) => s.exitPresentation);
  const setPresentationAspect = usePackagingStore(
    (s) => s.setPresentationAspect
  );

  const [popoverOpen, setPopoverOpen] = useState(false);
  const [quality, setQuality] = useState<ExportQuality>(2);
  const [mode, setMode] = useState<ExportMode>('full-scene');
  const [exportStatus, setExportStatus] = useState<'idle' | 'capturing' | 'done'>(
    'idle'
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastMsg(null);
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!popoverOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [popoverOpen]);

  const executeExport = async (alsoCopyPrompt: boolean) => {
    if (exportStatus === 'capturing') return;
    setExportStatus('capturing');
    try {
      let promptCopied = false;
      if (alsoCopyPrompt) {
        const promptText = buildLivePromptFromStore();
        promptCopied = await copyTextToClipboard(promptText);
      }

      if (mode === 'cutout') {
        const res = await captureProductCutout({
          scale: quality,
          aspect: presentationAspect,
        });
        if (res) {
          const link = document.createElement('a');
          link.href = res.dataUrl;
          link.download = `packstudio-recorte-${formatId}-${quality}x.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      } else {
        await capturePresentationPhotoPng({
          scale: quality,
          aspect: presentationAspect,
          filename: `packstudio-render-en-vivo-${formatId}-${presentationHdri}-${presentationSurface}.png`,
        });
      }

      setExportStatus('done');
      if (alsoCopyPrompt) {
        showToast(
          promptCopied
            ? 'PNG descargado y Prompt IA copiado al portapapeles'
            : 'PNG descargado (copia el prompt desde la pestaña Prompt IA)'
        );
      }
      window.setTimeout(() => {
        setExportStatus('idle');
        setPopoverOpen(false);
      }, 1000);
    } catch {
      setExportStatus('idle');
    }
  };

  return (
    <>
      <header className="relative z-40 flex h-12 w-full shrink-0 items-center justify-between border-b border-[#34343c] bg-[#1f1f24]/95 px-3.5 backdrop-blur-md">
        {/* Left: Return cleanly to Studio Editor + Mode Title */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={exitPresentation}
            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#3a3a44] bg-[#2a2a31] px-3 text-[12px] font-medium text-[#e4e4e7] transition-colors hover:border-[#4e4e5a] hover:bg-[#34343e] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver al editor</span>
          </button>

          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-[#34343e] bg-[#26262c] px-2.5 py-1 text-[11.5px] font-medium text-[#d4d4dc]">
            <Sparkles className="h-3 w-3 text-[#a1a1aa]" />
            <span>Render en vivo</span>
          </span>
        </div>

        {/* Center: Compact Photographic Aspect Ratio Selector */}
        <div
          role="radiogroup"
          aria-label="Proporción de encuadre fotográfico"
          className="flex items-center gap-0.5 rounded-full border border-[#36363e] bg-[#18181c] p-0.5"
        >
          {ASPECT_OPTIONS.map((opt) => {
            const active = presentationAspect === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPresentationAspect(opt.id)}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                  active
                    ? 'bg-[#35353e] text-white shadow-xs'
                    : 'text-[#8e8e98] hover:text-[#e4e4e7]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Right: 1-Click PNG + Prompt IA · Export Foto PNG Popover · Account */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Ultra-fast 1-Click Workflow: Download PNG + Copy Live AI Prompt */}
          <button
            type="button"
            onClick={() => void executeExport(true)}
            disabled={exportStatus === 'capturing'}
            title="Descarga el PNG HD en el encuadre actual y copia el Prompt IA profesional al portapapeles"
            className="hidden md:flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3f3f4a] bg-[#2a2a32] px-3 text-[12px] font-medium text-[#e4e4e7] transition-colors hover:border-[#52525b] hover:bg-[#34343e] hover:text-white disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#a1a1aa]" />
            <span>PNG + Prompt IA</span>
          </button>

          {/* Export Foto PNG Popover */}
          <div ref={popoverRef} className="relative">
            <button
              type="button"
              onClick={() => setPopoverOpen((v) => !v)}
              aria-expanded={popoverOpen}
              className={`flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-[12px] font-semibold transition-colors ${
                popoverOpen
                  ? 'bg-[#0088ee] text-white'
                  : 'bg-[#0d99ff] text-white hover:bg-[#0088ee]'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Exportar Foto PNG</span>
            </button>

            {popoverOpen && (
              <div className="absolute right-0 top-9 z-50 w-76 rounded-xl border border-[#3e3e46] bg-[#242429]/98 p-3.5 text-[#ececef] shadow-[0_20px_50px_rgba(0,0,0,0.55)] backdrop-blur-md">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold text-white">
                    Exportar Fotografía PNG
                  </span>
                  <button
                    type="button"
                    onClick={() => setPopoverOpen(false)}
                    className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[#848490] hover:bg-[#32323a] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Quality Selector: 2x HD vs 3x Ultra HD */}
                <div className="mb-3">
                  <span className="mb-1.5 block text-[10px] font-medium text-[#90909a]">
                    Calidad de render
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-md border border-[#36363e] bg-[#19191d] p-0.5">
                    <button
                      type="button"
                      onClick={() => setQuality(2)}
                      className={`flex cursor-pointer flex-col items-center rounded-[4px] py-1.5 transition-colors ${
                        quality === 2
                          ? 'bg-[#35353e] text-white shadow-xs'
                          : 'text-[#8e8e98] hover:text-[#dcdce2]'
                      }`}
                    >
                      <span className="text-[11px] font-semibold leading-tight">
                        2x HD
                      </span>
                      <span className="text-[9.5px] text-[#8a8a94]">
                        Rápido · Web / Redes
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuality(3)}
                      className={`flex cursor-pointer flex-col items-center rounded-[4px] py-1.5 transition-colors ${
                        quality === 3
                          ? 'bg-[#35353e] text-white shadow-xs'
                          : 'text-[#8e8e98] hover:text-[#dcdce2]'
                      }`}
                    >
                      <span className="text-[11px] font-semibold leading-tight">
                        3x Ultra HD
                      </span>
                      <span className="text-[9.5px] text-[#8a8a94]">
                        Máxima nitidez
                      </span>
                    </button>
                  </div>
                </div>

                {/* Mode Selector: Full Scene vs Transparent Pre-Lit Packaging Cutout */}
                <div className="mb-3">
                  <span className="mb-1.5 block text-[10px] font-medium text-[#90909a]">
                    Modo de exportación
                  </span>
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMode('full-scene')}
                      className={`flex cursor-pointer flex-col rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        mode === 'full-scene'
                          ? 'border-[#0d99ff]/80 bg-[#0d99ff]/12 text-white'
                          : 'border-[#35353e] bg-[#1a1a1f] text-[#c8c8d2] hover:border-[#4c4c58]'
                      }`}
                    >
                      <span className="text-[11px] font-semibold">
                        Escena completa (Render fotográfico)
                      </span>
                      <span className="mt-0.5 text-[9.5px] text-[#8a8a96]">
                        Incluye fondo 360°, mesa PBR, objetos 3D y sombras.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMode('cutout')}
                      className={`flex cursor-pointer flex-col rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        mode === 'cutout'
                          ? 'border-[#0d99ff]/80 bg-[#0d99ff]/12 text-white'
                          : 'border-[#35353e] bg-[#1a1a1f] text-[#c8c8d2] hover:border-[#4c4c58]'
                      }`}
                    >
                      <span className="text-[11px] font-semibold">
                        Solo packaging recortado (PNG transparente)
                      </span>
                      <span className="mt-0.5 text-[9.5px] text-[#8a8a96]">
                        Pre-iluminado con esta luz, listo para Photoshop o IA externa.
                      </span>
                    </button>
                  </div>
                </div>

                <div className="mb-3 flex items-center justify-between rounded-md bg-[#18181c] px-2.5 py-1.5 text-[10px] text-[#8a8a96]">
                  <span>Encuadre activo</span>
                  <span className="font-semibold text-[#dcdce2]">
                    {presentationAspect === 'free' ? 'Libre' : presentationAspect}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => void executeExport(true)}
                    disabled={exportStatus === 'capturing'}
                    className={`flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-65 ${
                      exportStatus === 'done'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#0d99ff] text-white hover:bg-[#0088ee]'
                    }`}
                  >
                    {exportStatus === 'capturing' ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Renderizando {quality}x...</span>
                      </>
                    ) : exportStatus === 'done' ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>¡Listo!</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Descargar PNG + Copiar Prompt IA</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void executeExport(false)}
                    disabled={exportStatus === 'capturing'}
                    className="flex h-7 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#3a3a44] bg-[#2a2a31] text-[11px] font-medium text-[#dcdce2] transition-colors hover:bg-[#34343e] hover:text-white disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Solo descargar PNG {quality}x</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mx-0.5 h-4 w-px bg-[#383840]" />
          <AccountMenu variant="studio" />
        </div>
      </header>

      {/* Subtle Toast Confirmation when PNG + Prompt IA succeeds */}
      {toastMsg && (
        <div
          role="status"
          className="pointer-events-none fixed top-15 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-2 rounded-full border border-emerald-500/40 bg-[#18241e]/95 px-4 py-2 text-[11.5px] font-medium text-emerald-200 shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-md"
        >
          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}
    </>
  );
}
