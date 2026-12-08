import { useState } from 'react';
import { ArrowLeft, Camera, Check, Loader2 } from 'lucide-react';
import {
  usePackagingStore,
  type PresentationAspectRatio,
} from '../store/usePackagingStore';
import { capturePresentationPhotoPng } from '../utils/studioCaptureBridge';
import { usePresentationAiStore } from '../store/usePresentationAiStore';
import { AccountMenu } from './AccountMenu';

const ASPECT_OPTIONS: Array<{ id: PresentationAspectRatio; label: string }> = [
  { id: 'free', label: 'Libre' },
  { id: '16:9', label: '16:9' },
  { id: '4:5', label: '4:5' },
  { id: '1:1', label: '1:1' },
  { id: '9:16', label: '9:16' },
];

export function PresentationTopBar() {
  const formatId = usePackagingStore((s) => s.formatId);
  const presentationScene = usePackagingStore((s) => s.presentationScene);
  const presentationAspect = usePackagingStore((s) => s.presentationAspect);
  const exitPresentation = usePackagingStore((s) => s.exitPresentation);
  const setPresentationAspect = usePackagingStore(
    (s) => s.setPresentationAspect
  );

  const [exportStatus, setExportStatus] = useState<'idle' | 'capturing' | 'done'>(
    'idle'
  );

  const handleExportPhoto = async () => {
    if (exportStatus === 'capturing') return;

    // If the user is currently viewing a generated AI photo, download that exact AI photo
    const aiState = usePresentationAiStore.getState();
    const activeAiPhoto =
      aiState.viewMode === 'ai'
        ? aiState.history.find((h) => h.id === aiState.activePhotoId) ??
          aiState.history[0]
        : null;

    if (activeAiPhoto) {
      const link = document.createElement('a');
      link.href = activeAiPhoto.imageDataUrl;
      link.download = `packstudio-presentacion-ia-${formatId}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setExportStatus('done');
      window.setTimeout(() => setExportStatus('idle'), 1400);
      return;
    }

    setExportStatus('capturing');
    try {
      await capturePresentationPhotoPng({
        scale: 2,
        aspect: presentationAspect,
        filename: `packstudio-presentacion-${formatId}-${presentationScene}.png`,
      });
      setExportStatus('done');
      window.setTimeout(() => setExportStatus('idle'), 1600);
    } catch {
      setExportStatus('idle');
    }
  };

  return (
    <header className="relative z-40 flex h-12 w-full shrink-0 items-center justify-between border-b border-[#383838] bg-[#222226]/95 px-3 backdrop-blur-md">
      {/* Left: Return cleanly to Studio Editor */}
      <button
        type="button"
        onClick={exitPresentation}
        className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-[#3a3a42] bg-[#2a2a30] px-2.5 text-[11.5px] font-medium text-[#e4e4e7] transition-colors hover:border-[#4c4c56] hover:bg-[#34343c] hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Volver al editor</span>
      </button>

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
              className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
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

      {/* Right: Export HD Photo PNG + Account Menu */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={handleExportPhoto}
          disabled={exportStatus === 'capturing'}
          className={`flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-[11.5px] font-semibold transition-colors disabled:opacity-65 ${
            exportStatus === 'done'
              ? 'bg-emerald-600 text-white'
              : 'bg-[#0d99ff] text-white hover:bg-[#0088ee]'
          }`}
        >
          {exportStatus === 'capturing' ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Exportando...</span>
            </>
          ) : exportStatus === 'done' ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>Foto descargada</span>
            </>
          ) : (
            <>
              <Camera className="h-3.5 w-3.5" />
              <span>Exportar Foto PNG</span>
            </>
          )}
        </button>

        <div className="h-4 w-px bg-[#383840]" />
        <AccountMenu variant="studio" />
      </div>
    </header>
  );
}
