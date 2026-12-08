import { ArrowRight } from 'lucide-react';
import { usePackagingStore } from '../store/usePackagingStore';

/**
 * Editorial Dieter Rams / Figma minimalist Home overlay floating above the live 3D gallery.
 * Zero visual clutter: centered brand mark at top, open breathing canvas in center,
 * and a single tactile "Comenzar ->" pill button at bottom center.
 */
export function HomeOverlay() {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const transitionDirection = usePackagingStore((s) => s.transitionDirection);
  const enterStudio = usePackagingStore((s) => s.enterStudio);

  if (appScreen === 'studio') return null;

  const isVisible =
    appScreen === 'home' ||
    (appScreen === 'transitioning' && transitionDirection === 'to-home');

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between px-6 py-10 sm:py-12 transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Top Center: Clean Editorial Brand Wordmark */}
      <div
        className={`flex items-center gap-2.5 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-7 opacity-0'
        }`}
      >
        <svg
          viewBox="0 0 28 28"
          className="h-5 w-5 text-[#111111]"
          fill="none"
          aria-hidden="true"
        >
          <polygon
            points="14,3.5 23.5,8.7 14,13.9 4.5,8.7"
            fill="currentColor"
            fillOpacity="0.08"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <polygon
            points="4.5,8.7 14,13.9 14,24.5 4.5,19.3"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <polygon
            points="23.5,8.7 14,13.9 14,24.5 23.5,19.3"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
        <span className="text-[20px] font-medium tracking-[-0.03em] text-[#111111]">
          PackStudio
        </span>
      </div>

      {/* Center: Intentionally empty space so the 3D white sculptural collection breathes */}
      <div className="flex-1" />

      {/* Bottom Center: Single Minimalist Tactile CTA Pill */}
      <div
        className={`transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isVisible
            ? 'translate-y-0 opacity-100'
            : 'translate-y-7 opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={enterStudio}
          className={`group flex h-11 items-center gap-2.5 rounded-full bg-[#18181B] px-7 text-[13px] font-medium tracking-[-0.01em] text-white shadow-[0_10px_30px_rgba(0,0,0,0.14)] ring-1 ring-black/5 transition-all duration-300 hover:bg-[#27272A] hover:shadow-[0_14px_36px_rgba(0,0,0,0.18)] active:scale-[0.98] ${
            isVisible ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
          }`}
        >
          <span>Comenzar</span>
          <ArrowRight className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5" />
        </button>
      </div>
    </div>
  );
}
