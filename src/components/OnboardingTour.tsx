import { useEffect, useState, type CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { usePackagingStore } from '../store/usePackagingStore';

interface TourStep {
  id: string;
  target: string | null;
  requiresPanel?: 'left' | 'right';
  placement: 'center' | 'right' | 'left' | 'top' | 'bottom';
  title: string;
  description: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    target: null,
    placement: 'center',
    title: 'Bienvenida al Estudio',
    description:
      'Arrastra para rotar el mockup en 360°, usa la rueda del mouse para hacer zoom y manipula tu packaging en tiempo real con iluminación de estudio.',
  },
  {
    id: 'left-panel',
    target: 'left-panel',
    requiresPanel: 'left',
    placement: 'right',
    title: 'Presets y Crear Propio',
    description:
      'Explora troqueles listos por categoría o cambia a «Crear propio» para configurar tus medidas en mm y guardar tus propios presets en tu biblioteca.',
  },
  {
    id: 'fold-controls',
    target: 'fold-controls',
    placement: 'top',
    title: 'Plegado 3D ↔ Troquel Plano',
    description:
      'Alterna entre el packaging armado y el pliego desplegado, o desliza el control inferior para revisar cada solapa y hendido paso a paso.',
  },
  {
    id: 'dieline-dock',
    target: 'dieline-dock',
    placement: 'top',
    title: 'Descargar SVG y Subir Diseño',
    description:
      'Directo sobre el lienzo: descarga el troquel vectorial 1:1 en mm listo para Illustrator o Figma y sube tu diseño PNG, JPG o SVG al instante.',
  },
  {
    id: 'right-inspector',
    target: 'right-inspector',
    requiresPanel: 'right',
    placement: 'left',
    title: 'Inspector de Propiedades',
    description:
      'Ajusta dimensiones en milímetros (incluso arrastrando las letras W, H o D), activa la guía 3D de artwork, cambia el acabado y personaliza el fondo.',
  },
  {
    id: 'export-actions',
    target: 'export-actions',
    placement: 'bottom',
    title: 'Render en vivo y Exportar PNG',
    description:
      'Entra a «Render en vivo» para fotografiar tu packaging en escenarios 360° con luz y objetos reales, o exporta PNG HD hasta 3x con fondo o transparente.',
  },
  {
    id: 'camera-bar',
    target: 'camera-bar',
    placement: 'left',
    title: 'Perspectivas, Rejilla y Cotas',
    description:
      'Cambia rápido de cámara, activa o desactiva la rejilla de referencia y las cotas en el suelo (mm), o consulta atajos clave (Espacio, G, R, 1–5 y \\).',
  },
];

interface SpotlightRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const CARD_W = 312;
const CARD_EST_H = 196;
const MARGIN = 16;
const PAD = 6;

export function OnboardingTour() {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const onboardingActive = usePackagingStore((s) => s.onboardingActive);
  const onboardingStep = usePackagingStore((s) => s.onboardingStep);
  const leftPanelCollapsed = usePackagingStore((s) => s.leftPanelCollapsed);
  const rightPanelCollapsed = usePackagingStore((s) => s.rightPanelCollapsed);

  const setLeftPanelCollapsed = usePackagingStore(
    (s) => s.setLeftPanelCollapsed
  );
  const setRightPanelCollapsed = usePackagingStore(
    (s) => s.setRightPanelCollapsed
  );
  const setOnboardingStep = usePackagingStore((s) => s.setOnboardingStep);
  const completeOnboarding = usePackagingStore((s) => s.completeOnboarding);

  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  const isActive = appScreen === 'studio' && onboardingActive;
  const step = TOUR_STEPS[onboardingStep] ?? TOUR_STEPS[0];

  // Auto-expand collapsed sidebars when the active step targets them
  useEffect(() => {
    if (!isActive) return;
    if (step.requiresPanel === 'left' && leftPanelCollapsed) {
      setLeftPanelCollapsed(false);
    }
    if (step.requiresPanel === 'right' && rightPanelCollapsed) {
      setRightPanelCollapsed(false);
    }
  }, [
    isActive,
    step.requiresPanel,
    leftPanelCollapsed,
    rightPanelCollapsed,
    setLeftPanelCollapsed,
    setRightPanelCollapsed,
  ]);

  // Measure target element rect cleanly (re-measuring after sidebar transitions settle)
  useEffect(() => {
    if (!isActive) {
      setSpotlight(null);
      return;
    }

    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (!step.target) {
        setSpotlight(null);
        return;
      }
      const el = document.querySelector<HTMLElement>(
        `[data-tour="${step.target}"]`
      );
      if (!el) {
        setSpotlight(null);
        return;
      }
      if (step.target === 'artwork-section') {
        el.scrollIntoView({ behavior: 'instant', block: 'nearest' });
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) {
        setSpotlight(null);
        return;
      }
      setSpotlight({
        left: Math.max(4, rect.left - PAD),
        top: Math.max(4, rect.top - PAD),
        width: Math.min(window.innerWidth - 8, rect.width + PAD * 2),
        height: Math.min(window.innerHeight - 8, rect.height + PAD * 2),
      });
    };

    measure();
    const t1 = window.setTimeout(measure, 140);
    const t2 = window.setTimeout(measure, 360);
    const t3 = window.setTimeout(measure, 740);

    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.removeEventListener('resize', measure);
    };
  }, [isActive, step.target, leftPanelCollapsed, rightPanelCollapsed]);

  // Keyboard navigation while tour is active
  useEffect(() => {
    if (!isActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        completeOnboarding();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (onboardingStep >= TOUR_STEPS.length - 1) {
          completeOnboarding();
        } else {
          setOnboardingStep(onboardingStep + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (onboardingStep > 0) {
          setOnboardingStep(onboardingStep - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, onboardingStep, setOnboardingStep, completeOnboarding]);

  if (!isActive) return null;

  const isFirst = onboardingStep === 0;
  const isLast = onboardingStep === TOUR_STEPS.length - 1;

  // Compute safe popover card position adjacent to spotlight
  const cardStyle: CSSProperties = (() => {
    if (!spotlight || step.placement === 'center') {
      return {
        left: Math.max(MARGIN, (viewport.w - CARD_W) * 0.5),
        top: Math.max(MARGIN, (viewport.h - CARD_EST_H) * 0.5),
      };
    }

    const gap = 16;
    let left = (viewport.w - CARD_W) * 0.5;
    let top = (viewport.h - CARD_EST_H) * 0.5;

    if (step.placement === 'right') {
      left = spotlight.left + spotlight.width + gap;
      top = spotlight.top + Math.min(48, spotlight.height * 0.15);
    } else if (step.placement === 'left') {
      left = spotlight.left - CARD_W - gap;
      top = spotlight.top + Math.min(48, spotlight.height * 0.18);
    } else if (step.placement === 'top') {
      left = spotlight.left + spotlight.width * 0.5 - CARD_W * 0.5;
      top = spotlight.top - CARD_EST_H - gap;
    } else if (step.placement === 'bottom') {
      left = spotlight.left + spotlight.width - CARD_W;
      top = spotlight.top + spotlight.height + gap;
    }

    left = Math.max(MARGIN, Math.min(viewport.w - CARD_W - MARGIN, left));
    top = Math.max(MARGIN, Math.min(viewport.h - CARD_EST_H - MARGIN, top));

    return { left, top };
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tutorial interactivo de PackStudio"
      className="fixed inset-0 z-[70]"
    >
      {/* Dimmed Backdrop with Clean SVG Cutout Spotlight */}
      <svg
        className="pointer-events-auto fixed inset-0 h-full w-full"
        width={viewport.w}
        height={viewport.h}
      >
        <defs>
          <mask id="packstudio-tour-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {spotlight && (
              <rect
                x={spotlight.left}
                y={spotlight.top}
                width={spotlight.width}
                height={spotlight.height}
                rx="10"
                ry="10"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(10, 10, 14, 0.58)"
          mask="url(#packstudio-tour-mask)"
        />
      </svg>

      {/* Luminous Brand Accent Halo Around Highlighted Element */}
      {spotlight && (
        <div
          className="pointer-events-none fixed rounded-[10px] ring-2 ring-[var(--ui-brand-ink)] shadow-[0_0_0_5px_rgba(0,34,158,0.24)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            left: spotlight.left,
            top: spotlight.top,
            width: spotlight.width,
            height: spotlight.height,
          }}
        />
      )}

      {/* Floating Minimalist Figma-Style Tour Card */}
      <div
        className="pointer-events-auto fixed w-[312px] rounded-xl border border-[var(--ui-border)] bg-[var(--ui-popover)] p-4 text-[var(--ui-text)] shadow-[0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={cardStyle}
      >
        {/* Header: Step Counter + Close */}
        <div className="mb-2.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ui-brand-ink)] tabular-nums">
            <Sparkles className="h-3 w-3" />
            <span>
              {onboardingStep + 1} de {TOUR_STEPS.length}
            </span>
          </span>

          <button
            type="button"
            onClick={completeOnboarding}
            title="Cerrar tutorial"
            aria-label="Cerrar tutorial"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Title & Copy */}
        <h3 className="text-[13px] font-semibold tracking-tight text-[var(--ui-text)]">
          {step.title}
        </h3>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-[var(--ui-text-secondary)]">
          {step.description}
        </p>

        {/* Subtle Progress Dots */}
        <div className="mt-3.5 flex items-center gap-1">
          {TOUR_STEPS.map((s, idx) => (
            <span
              key={s.id}
              className={`h-1 rounded-full transition-all duration-300 ${
                idx === onboardingStep
                  ? 'w-5 bg-[var(--ui-brand-ink)]'
                  : idx < onboardingStep
                    ? 'w-2 bg-[var(--ui-brand-border)]'
                    : 'w-2 bg-[var(--ui-border-strong)]'
              }`}
            />
          ))}
        </div>

        {/* Actions: Omitir tutorial | Anterior | Siguiente / Finalizar */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--ui-border)] pt-3">
          <button
            type="button"
            onClick={completeOnboarding}
            className="cursor-pointer text-[11px] font-medium text-[var(--ui-text-muted)] transition-colors hover:text-[var(--ui-text)]"
          >
            Omitir tutorial
          </button>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setOnboardingStep(onboardingStep - 1)}
                className="flex h-7 cursor-pointer items-center gap-0.5 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2 text-[11px] font-medium text-[var(--ui-text)] transition-colors hover:bg-[var(--ui-surface-hover)]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Anterior</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  completeOnboarding();
                } else {
                  setOnboardingStep(onboardingStep + 1);
                }
              }}
              className="flex h-7 cursor-pointer items-center gap-1 rounded-md bg-[#00229E] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#1236B8]"
            >
              <span>{isLast ? 'Finalizar' : 'Siguiente'}</span>
              {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
