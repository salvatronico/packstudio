import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { usePackagingStore } from '../store/usePackagingStore';
import { AccountMenu } from './AccountMenu';

const WELCOME_TAGLINES: string[] = [
  '¿Qué packaging vas a diseñar hoy?',
  'Del troquel plano al objeto real.',
  'Dale forma, volumen y carácter a tu próxima idea.',
  'Cada gran producto merece un gran envase.',
  'Diseña, pliega y visualiza en tiempo real.',
  'Empieza a dar volumen a tu próximo proyecto.',
  'Precisión milimétrica, estética de estudio.',
  'Transforma tus gráficos en packaging tangible.',
  'Tu próximo gran lanzamiento empieza en un pliego.',
  'Crea, ajusta y presenta sin salir del navegador.',
  'Estructura, papel y luz en perfecta armonía.',
  'Imagina el envase. Prototípalo al instante.',
];

function pickRandomTagline(previous?: string): string {
  const candidates = previous
    ? WELCOME_TAGLINES.filter((line) => line !== previous)
    : WELCOME_TAGLINES;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Editorial Dieter Rams / Figma minimalist Home overlay floating above the interactive 3D gallery.
 * Uses pointer-events-none across the container so the user can freely orbit & zoom the 3D showcase.
 */
export function HomeOverlay() {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const transitionDirection = usePackagingStore((s) => s.transitionDirection);
  const enterStudio = usePackagingStore((s) => s.enterStudio);

  const [tagline, setTagline] = useState<string>(() => pickRandomTagline());
  const [entered, setEntered] = useState(false);

  // Trigger subtle mount fade-in and pick a fresh tagline when returning from Studio
  useEffect(() => {
    if (appScreen === 'home') {
      const raf = window.requestAnimationFrame(() => setEntered(true));
      return () => window.cancelAnimationFrame(raf);
    }
    if (appScreen === 'transitioning' && transitionDirection === 'to-home') {
      setTagline((prev) => pickRandomTagline(prev));
      setEntered(false);
    }
  }, [appScreen, transitionDirection]);

  if (appScreen === 'studio') return null;

  const isVisible =
    appScreen === 'home' ||
    (appScreen === 'transitioning' && transitionDirection === 'to-home');

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between px-6 py-9 sm:py-11 transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Top Right: Discreet Account / Login Trigger */}
      <div
        className={`fixed top-5 right-6 z-40 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-4 opacity-0'
        }`}
      >
        <AccountMenu variant="home" />
      </div>

      {/* Top Center: Clean Editorial Brand Wordmark + Dynamic Inspiring Tagline */}
      <div
        className={`flex flex-col items-center text-center transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-7 opacity-0'
        }`}
      >
        <div className="flex items-center gap-2.5">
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

        <p
          className={`mt-2.5 max-w-md text-[14px] sm:text-[15px] font-light tracking-[-0.01em] text-[#5c5c66] transition-all duration-700 delay-100 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            entered && isVisible
              ? 'translate-y-0 opacity-100'
              : 'translate-y-2 opacity-0'
          }`}
        >
          {tagline}
        </p>
      </div>

      {/* Center: Intentionally empty & pointer-transparent so user can orbit & zoom the 3D collection */}
      <div className="flex-1" />

      {/* Bottom Center: Single Minimalist Tactile CTA Pill + Subtle Orbit Hint */}
      <div
        className={`flex flex-col items-center gap-3 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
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

        <span
          className={`text-[11px] font-normal tracking-[-0.005em] text-[#8a8a94] transition-opacity duration-700 delay-200 ${
            entered && isVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          Arrastra para rotar · Scroll para acercar
        </span>
      </div>
    </div>
  );
}
