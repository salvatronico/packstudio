import { useEffect, useRef, useState } from 'react';
import { usePackagingStore } from '../store/usePackagingStore';
import { computeAspectCropRect } from '../utils/studioCaptureBridge';

const PRESENTATION_PANEL_W = 310;
const PRESENTATION_COLLAPSED_W = 44;

/**
 * Subtle camera/Figma photographic aspect-ratio matte overlay inside Presentation Mode.
 * Purely pointer-events-none so the user can freely orbit & compose inside the exact export frame.
 */
export function PresentationFrameOverlay() {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const presentationAspect = usePackagingStore((s) => s.presentationAspect);
  const presentationPanelCollapsed = usePackagingStore(
    (s) => s.presentationPanelCollapsed
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  const rightOffset = presentationPanelCollapsed
    ? PRESENTATION_COLLAPSED_W
    : PRESENTATION_PANEL_W;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      setBox({ w: rect.width, h: rect.height });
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

  const isCropped = presentationAspect !== 'free' && box.w > 0 && box.h > 0;
  const crop = isCropped
    ? computeAspectCropRect(box.w, box.h, presentationAspect, 28)
    : null;

  return (
    <div
      ref={containerRef}
      style={{ right: rightOffset }}
      className="pointer-events-none fixed top-12 bottom-0 left-0 z-20 transition-[right] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
    >
      {crop && (
        <>
          {/* Subtle darkened outer matte bars matching the exact exported PNG crop */}
          <svg
            className="absolute inset-0 h-full w-full"
            width={box.w}
            height={box.h}
          >
            <defs>
              <mask id="presentation-aspect-matte">
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                <rect
                  x={crop.x}
                  y={crop.y}
                  width={crop.width}
                  height={crop.height}
                  rx="2"
                  fill="black"
                />
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill="rgba(10, 10, 14, 0.42)"
              mask="url(#presentation-aspect-matte)"
            />
          </svg>

          {/* Clean hairline frame + minimalist corner viewfinder ticks */}
          <div
            className="absolute border border-white/45 shadow-[0_0_0_1px_rgba(0,0,0,0.22)]"
            style={{
              left: crop.x,
              top: crop.y,
              width: crop.width,
              height: crop.height,
            }}
          >
            <span className="absolute -top-px -left-px h-3 w-3 border-t-2 border-l-2 border-white/90" />
            <span className="absolute -top-px -right-px h-3 w-3 border-t-2 border-r-2 border-white/90" />
            <span className="absolute -bottom-px -left-px h-3 w-3 border-b-2 border-l-2 border-white/90" />
            <span className="absolute -bottom-px -right-px h-3 w-3 border-b-2 border-r-2 border-white/90" />

            <span className="absolute -top-6 right-0 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-white/90 backdrop-blur-sm tabular-nums">
              {presentationAspect}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
