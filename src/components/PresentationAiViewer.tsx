import { useEffect, useRef, useState } from 'react';
import { Box, Download, Loader2, Sparkles } from 'lucide-react';
import { usePackagingStore } from '../store/usePackagingStore';
import { usePresentationAiStore } from '../store/usePresentationAiStore';
import { computeAspectCropRect } from '../utils/studioCaptureBridge';

const PRESENTATION_PANEL_W = 290;
const PRESENTATION_COLLAPSED_W = 44;

/**
 * Central AI Photoshoot Result Viewer & Session History Strip inside Presentation Mode.
 * - Renders a sleek loading veil while Gemini generates the photorealistic scene.
 * - Displays the generated AI photo large inside the active aspect frame with instant
 *   Foto IA <-> Escena 3D switching, HD PNG download, and clickable session history thumbnails.
 */
export function PresentationAiViewer() {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const formatId = usePackagingStore((s) => s.formatId);
  const presentationAspect = usePackagingStore((s) => s.presentationAspect);
  const presentationPanelCollapsed = usePackagingStore(
    (s) => s.presentationPanelCollapsed
  );

  const viewMode = usePresentationAiStore((s) => s.viewMode);
  const isGenerating = usePresentationAiStore((s) => s.isGenerating);
  const history = usePresentationAiStore((s) => s.history);
  const activePhotoId = usePresentationAiStore((s) => s.activePhotoId);
  const setViewMode = usePresentationAiStore((s) => s.setViewMode);
  const selectPhoto = usePresentationAiStore((s) => s.selectPhoto);

  const containerRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  const rightOffset = presentationPanelCollapsed
    ? PRESENTATION_COLLAPSED_W
    : PRESENTATION_PANEL_W;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      setBox({ w: r.width, h: r.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [appScreen, rightOffset]);

  if (appScreen !== 'presentation') return null;

  const activePhoto =
    history.find((h) => h.id === activePhotoId) ?? history[0] ?? null;
  const showingAiPhoto = viewMode === 'ai' && Boolean(activePhoto);

  const crop =
    box.w > 0 && box.h > 0
      ? computeAspectCropRect(
          box.w,
          box.h,
          presentationAspect,
          presentationAspect === 'free' ? 0 : 28
        )
      : null;

  const handleDownloadAiPhoto = () => {
    if (!activePhoto) return;
    const link = document.createElement('a');
    link.href = activePhoto.imageDataUrl;
    link.download = `packstudio-ia-${formatId}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      ref={containerRef}
      style={{ right: rightOffset }}
      className="pointer-events-none fixed top-12 bottom-0 left-0 z-25 transition-[right] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
    >
      {/* Large AI Result Canvas respecting active photographic aspect framing */}
      {showingAiPhoto && activePhoto && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#141418]/92 backdrop-blur-sm">
          <div
            className="relative flex items-center justify-center overflow-hidden rounded-lg shadow-[0_24px_60px_rgba(0,0,0,0.6)] ring-1 ring-white/12"
            style={
              crop && presentationAspect !== 'free'
                ? {
                    width: crop.width,
                    height: crop.height,
                  }
                : {
                    maxWidth: 'calc(100% - 48px)',
                    maxHeight: 'calc(100% - 136px)',
                  }
            }
          >
            <img
              src={activePhoto.imageDataUrl}
              alt="Escenario fotográfico generado con IA"
              className="h-full w-full object-contain bg-[#101014]"
            />
            <span className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-md">
              <Sparkles className="h-3 w-3 text-[#38bdf8]" />
              <span>
                Foto IA ·{' '}
                {activePhoto.mode === 'byok' ? 'Tu API Key' : 'PackStudio'}
              </span>
            </span>
          </div>
        </div>
      )}

      {/* Modern Fluid Loading Overlay during AI Generation */}
      {isGenerating && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-[4px]">
          <div className="flex max-w-xs flex-col items-center rounded-2xl border border-[#3e3e48] bg-[#202026]/96 px-6 py-5 text-center shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-[#0d99ff]/40 bg-[#0d99ff]/15 text-[#38bdf8]">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
            <p className="text-[13px] font-semibold tracking-tight text-white">
              Renderizando escenario fotográfico con IA...
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#a1a1aa]">
              Preservando la geometría, logos y colores de tu packaging con iluminación realista.
            </p>
          </div>
        </div>
      )}

      {/* Bottom Floating Comparison Bar + Session History Strip (appears once >= 1 AI photo exists) */}
      {history.length > 0 && !isGenerating && (
        <div className="pointer-events-auto absolute bottom-3.5 left-1/2 z-30 flex max-w-[calc(100%-24px)] -translate-x-1/2 flex-col items-center gap-2">
          {/* Mini Session History Thumbnails */}
          {history.length > 1 && showingAiPhoto && (
            <div className="flex items-center gap-1.5 rounded-xl border border-[#3c3c44]/90 bg-[#1e1e23]/90 p-1.5 backdrop-blur-md shadow-xl">
              {history.map((item, idx) => {
                const selected = item.id === activePhoto?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectPhoto(item.id)}
                    title={`Variante ${history.length - idx}`}
                    className={`relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-md border transition-all ${
                      selected
                        ? 'border-[#0d99ff] ring-2 ring-[#0d99ff]/45'
                        : 'border-white/15 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={item.imageDataUrl}
                      alt={`Variante IA ${history.length - idx}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}

          {/* Clean Toggle Pill: Foto IA <-> Escena 3D + Download AI Photo */}
          <div className="flex items-center gap-2 rounded-full border border-[#3c3c44]/90 bg-[#202026]/92 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-md">
            <div className="flex items-center rounded-full border border-[#32323a] bg-[#16161a] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('ai')}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                  showingAiPhoto
                    ? 'bg-[#0d99ff] text-white shadow-xs'
                    : 'text-[#9a9aa4] hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Foto IA</span>
                {history.length > 1 && (
                  <span className="rounded-full bg-black/25 px-1.5 text-[9.5px] tabular-nums">
                    {history.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                  !showingAiPhoto
                    ? 'bg-[#35353e] text-white shadow-xs'
                    : 'text-[#9a9aa4] hover:text-white'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                <span>Escena 3D</span>
              </button>
            </div>

            {showingAiPhoto && activePhoto && (
              <>
                <div className="h-4 w-px bg-[#3c3c44]" />
                <button
                  type="button"
                  onClick={handleDownloadAiPhoto}
                  className="flex h-7 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-[11px] font-semibold text-[#18181b] transition-colors hover:bg-[#f4f4f5]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Descargar Foto IA</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
