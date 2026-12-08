import { useEffect, useMemo, useState } from 'react';
import {
  Aperture,
  Box,
  Building2,
  Check,
  Coffee,
  Copy,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  Landmark,
  Leaf,
  Moon,
  Mountain,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Shapes,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Trees,
} from 'lucide-react';
import {
  usePackagingStore,
  type PresentationHdriPreset,
  type PresentationLightingId,
  type PresentationPropId,
  type PresentationPropsLayout,
  type PresentationSurfaceId,
  type PromptStyle,
} from '../store/usePackagingStore';
import {
  buildPhotoPrompt,
  copyTextToClipboard,
} from '../utils/buildPhotoPrompt';

const HDRI_CARDS: Array<{
  id: PresentationHdriPreset;
  label: string;
  subtitle: string;
  swatch: string;
  icon: typeof Trees;
}> = [
  {
    id: 'park',
    label: 'Parque',
    subtitle: 'Arbolado soleado',
    swatch: 'linear-gradient(150deg, #8ec5e8 0%, #c6dec4 52%, #5c7f4f 100%)',
    icon: Trees,
  },
  {
    id: 'city',
    label: 'Ciudad',
    subtitle: 'Entorno urbano',
    swatch: 'linear-gradient(150deg, #9fb7cc 0%, #cfd8df 52%, #68737f 100%)',
    icon: Building2,
  },
  {
    id: 'sunset',
    label: 'Atardecer',
    subtitle: 'Cielo dorado 360°',
    swatch: 'linear-gradient(150deg, #6d7ea8 0%, #e59b67 55%, #f4c989 100%)',
    icon: Sunset,
  },
  {
    id: 'lobby',
    label: 'Cafetería',
    subtitle: 'Interior cálido',
    swatch: 'linear-gradient(150deg, #d7bfa2 0%, #8f7053 55%, #463527 100%)',
    icon: Coffee,
  },
  {
    id: 'forest',
    label: 'Bosque',
    subtitle: 'Luz filtrada',
    swatch: 'linear-gradient(150deg, #779c73 0%, #436642 55%, #233824 100%)',
    icon: Leaf,
  },
  {
    id: 'studio',
    label: 'Estudio',
    subtitle: 'Fondo limpio',
    swatch: 'linear-gradient(150deg, #f3f4f6 0%, #dfe2e8 55%, #b8bec9 100%)',
    icon: Sparkles,
  },
];

const SURFACE_CARDS: Array<{
  id: PresentationSurfaceId;
  label: string;
  subtitle: string;
  swatch: string;
}> = [
  {
    id: 'wood-oak',
    label: 'Roble Natural',
    subtitle: 'Madera cálida',
    swatch: 'linear-gradient(135deg, #c69d72 0%, #ab8056 50%, #8c633d 100%)',
  },
  {
    id: 'wood-walnut',
    label: 'Nogal Oscuro',
    subtitle: 'Madera editorial',
    swatch: 'linear-gradient(135deg, #6d4a33 0%, #523524 52%, #3a2417 100%)',
  },
  {
    id: 'concrete-raw',
    label: 'Concreto',
    subtitle: 'Muro urbano',
    swatch: 'linear-gradient(135deg, #b8bcc1 0%, #9b9fa5 52%, #7f848a 100%)',
  },
  {
    id: 'travertine',
    label: 'Travertino',
    subtitle: 'Piedra / Mármol',
    swatch: 'linear-gradient(135deg, #efe8dc 0%, #dfd4c2 52%, #c9b9a3 100%)',
  },
  {
    id: 'terrazzo',
    label: 'Terrazo',
    subtitle: 'Mineral minimal',
    swatch:
      'radial-gradient(circle at 25% 35%, #8f958f 0 8%, transparent 9%), radial-gradient(circle at 72% 65%, #b68468 0 9%, transparent 10%), radial-gradient(circle at 60% 25%, #505358 0 6%, transparent 7%), #ece9e3',
  },
  {
    id: 'studio-matte',
    label: 'Estudio Mate',
    subtitle: 'Pedestal limpio',
    swatch: 'linear-gradient(135deg, #f2f2ef 0%, #e4e4e0 52%, #d4d4cf 100%)',
  },
];

const PROP_ITEMS: Array<{
  id: PresentationPropId;
  label: string;
  desc: string;
  icon: typeof Box;
}> = [
  {
    id: 'duplicate-box',
    label: 'Segunda caja',
    desc: 'Composición doble con tu mismo diseño',
    icon: Copy,
  },
  {
    id: 'arch-blocks',
    label: 'Bloques arquitectónicos',
    desc: 'Pedestal y arco en piedra travertino',
    icon: Landmark,
  },
  {
    id: 'botanical-plant',
    label: 'Planta botánica',
    desc: 'Maceta cerámica y ramas de eucalipto',
    icon: Leaf,
  },
  {
    id: 'coffee-cup',
    label: 'Taza de café + plato',
    desc: 'Cerámica mate a escala real (~80 mm)',
    icon: Coffee,
  },
  {
    id: 'frosted-bottle',
    label: 'Frasco esmerilado',
    desc: 'Vidrio translúcido con tapa mate',
    icon: FlaskConical,
  },
  {
    id: 'natural-stones',
    label: 'Piedras naturales',
    desc: 'Guijarros orgánicos de río en primer plano',
    icon: Mountain,
  },
];

const LAYOUT_OPTIONS: Array<{ id: PresentationPropsLayout; label: string }> = [
  { id: 'classic', label: 'Clásica' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'minimal', label: 'Minimal' },
];

const LIGHTING_CARDS: Array<{
  id: PresentationLightingId;
  label: string;
  hint: string;
  dotColor: string;
  icon: typeof Sun;
}> = [
  {
    id: 'noon',
    label: 'Mediodía',
    hint: 'Sol alto · Nítido',
    dotColor: '#fff7d6',
    icon: Sun,
  },
  {
    id: 'golden-hour',
    label: 'Atardecer',
    hint: 'Dorado · Rasante',
    dotColor: '#ff9e4f',
    icon: Sunset,
  },
  {
    id: 'morning',
    label: 'Mañana Suave',
    hint: 'Difusa · Fresca',
    dotColor: '#dbeafe',
    icon: Sunrise,
  },
  {
    id: 'studio-dramatic',
    label: 'Dramático',
    hint: 'Alto contraste',
    dotColor: '#818cf8',
    icon: Moon,
  },
];

const PROMPT_STYLES: Array<{ id: PromptStyle; label: string }> = [
  { id: 'commercial', label: 'Comercial' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'raw', label: 'Raw Natural' },
];

export function PresentationPanel() {
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const material = usePackagingStore((s) => s.material);
  const finish = usePackagingStore((s) => s.finish);
  const inkMode = usePackagingStore((s) => s.inkMode);
  const uploadedTexture = usePackagingStore((s) => s.uploadedTexture);
  const presentationHdri = usePackagingStore((s) => s.presentationHdri);
  const presentationSurface = usePackagingStore((s) => s.presentationSurface);
  const presentationBokeh = usePackagingStore((s) => s.presentationBokeh);
  const presentationEnvRotation = usePackagingStore(
    (s) => s.presentationEnvRotation
  );
  const presentationBgIntensity = usePackagingStore(
    (s) => s.presentationBgIntensity
  );
  const presentationExposure = usePackagingStore((s) => s.presentationExposure);
  const presentationFocalLength = usePackagingStore(
    (s) => s.presentationFocalLength
  );
  const presentationLighting = usePackagingStore((s) => s.presentationLighting);
  const presentationSunAngle = usePackagingStore((s) => s.presentationSunAngle);
  const presentationLightIntensity = usePackagingStore(
    (s) => s.presentationLightIntensity
  );
  const presentationEnvShadows = usePackagingStore(
    (s) => s.presentationEnvShadows
  );
  const presentationProps = usePackagingStore((s) => s.presentationProps);
  const presentationPropsLayout = usePackagingStore(
    (s) => s.presentationPropsLayout
  );
  const presentationPropsSpacing = usePackagingStore(
    (s) => s.presentationPropsSpacing
  );
  const presentationAspect = usePackagingStore((s) => s.presentationAspect);
  const presentationPanelTab = usePackagingStore((s) => s.presentationPanelTab);
  const presentationPanelCollapsed = usePackagingStore(
    (s) => s.presentationPanelCollapsed
  );
  const promptLanguage = usePackagingStore((s) => s.promptLanguage);
  const promptStyle = usePackagingStore((s) => s.promptStyle);
  const promptStrictFidelity = usePackagingStore((s) => s.promptStrictFidelity);
  const uiTheme = usePackagingStore((s) => s.uiTheme);

  const setPresentationHdri = usePackagingStore((s) => s.setPresentationHdri);
  const setPresentationSurface = usePackagingStore(
    (s) => s.setPresentationSurface
  );
  const setPresentationBokeh = usePackagingStore((s) => s.setPresentationBokeh);
  const setPresentationEnvRotation = usePackagingStore(
    (s) => s.setPresentationEnvRotation
  );
  const setPresentationBgIntensity = usePackagingStore(
    (s) => s.setPresentationBgIntensity
  );
  const setPresentationExposure = usePackagingStore(
    (s) => s.setPresentationExposure
  );
  const setPresentationFocalLength = usePackagingStore(
    (s) => s.setPresentationFocalLength
  );
  const setPresentationLighting = usePackagingStore(
    (s) => s.setPresentationLighting
  );
  const setPresentationSunAngle = usePackagingStore(
    (s) => s.setPresentationSunAngle
  );
  const setPresentationLightIntensity = usePackagingStore(
    (s) => s.setPresentationLightIntensity
  );
  const setPresentationEnvShadows = usePackagingStore(
    (s) => s.setPresentationEnvShadows
  );
  const togglePresentationProp = usePackagingStore(
    (s) => s.togglePresentationProp
  );
  const setPresentationPropsLayout = usePackagingStore(
    (s) => s.setPresentationPropsLayout
  );
  const setPresentationPropsSpacing = usePackagingStore(
    (s) => s.setPresentationPropsSpacing
  );
  const setPresentationPanelTab = usePackagingStore(
    (s) => s.setPresentationPanelTab
  );
  const setPresentationPanelCollapsed = usePackagingStore(
    (s) => s.setPresentationPanelCollapsed
  );
  const setPromptLanguage = usePackagingStore((s) => s.setPromptLanguage);
  const setPromptStyle = usePackagingStore((s) => s.setPromptStyle);
  const setPromptStrictFidelity = usePackagingStore(
    (s) => s.setPromptStrictFidelity
  );

  const liveGeneratedPrompt = useMemo(
    () =>
      buildPhotoPrompt({
        formatId,
        dimensions,
        material,
        finish,
        inkMode,
        hasArtwork: Boolean(uploadedTexture),
        hdri: presentationHdri,
        surface: presentationSurface,
        bokeh: presentationBokeh,
        envRotation: presentationEnvRotation,
        bgIntensity: presentationBgIntensity,
        exposure: presentationExposure,
        focalLength: presentationFocalLength,
        lighting: presentationLighting,
        sunAngle: presentationSunAngle,
        lightIntensity: presentationLightIntensity,
        envShadows: presentationEnvShadows,
        props: presentationProps,
        propsLayout: presentationPropsLayout,
        propsSpacing: presentationPropsSpacing,
        aspect: presentationAspect,
        language: promptLanguage,
        style: promptStyle,
        strictFidelity: promptStrictFidelity,
      }),
    [
      formatId,
      dimensions,
      material,
      finish,
      inkMode,
      uploadedTexture,
      presentationHdri,
      presentationSurface,
      presentationBokeh,
      presentationEnvRotation,
      presentationBgIntensity,
      presentationExposure,
      presentationFocalLength,
      presentationLighting,
      presentationSunAngle,
      presentationLightIntensity,
      presentationEnvShadows,
      presentationProps,
      presentationPropsLayout,
      presentationPropsSpacing,
      presentationAspect,
      promptLanguage,
      promptStyle,
      promptStrictFidelity,
    ]
  );

  const [promptDraft, setPromptDraft] = useState(liveGeneratedPrompt);
  const [isPromptManuallyEdited, setIsPromptManuallyEdited] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  // Auto-sync live prompt whenever any scene, lighting, lens, prop, or prompt setting changes
  useEffect(() => {
    setPromptDraft(liveGeneratedPrompt);
    setIsPromptManuallyEdited(false);
  }, [liveGeneratedPrompt]);

  const handleCopyPrompt = async () => {
    const ok = await copyTextToClipboard(promptDraft);
    if (ok) {
      setCopiedFeedback(true);
      window.setTimeout(() => setCopiedFeedback(false), 2000);
    }
  };

  const activePropsCount = Object.values(presentationProps).filter(Boolean).length;

  return (
    <aside
      className={`flex h-full shrink-0 flex-col overflow-hidden border-l border-[var(--ui-border)] bg-[var(--ui-panel)] transition-[width,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        presentationPanelCollapsed ? 'w-[44px]' : 'w-[310px]'
      }`}
    >
      {presentationPanelCollapsed ? (
        <div className="flex h-full w-[44px] flex-col items-center justify-between py-2.5">
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPresentationPanelCollapsed(false)}
              title="Expandir panel de Render en vivo (\\)"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--ui-text-secondary)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
            >
              <PanelRightOpen className="h-4 w-4" />
            </button>

            <div className="my-0.5 h-px w-5 bg-[var(--ui-border)]" />

            <button
              type="button"
              onClick={() => {
                setPresentationPanelTab('scene');
                setPresentationPanelCollapsed(false);
              }}
              title="Escenario 360° y Superficies"
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                presentationPanelTab === 'scene'
                  ? 'bg-[var(--ui-brand-tint)] text-[var(--ui-brand-ink)]'
                  : 'text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]'
              }`}
            >
              <ImageIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setPresentationPanelTab('props');
                setPresentationPanelCollapsed(false);
              }}
              title="Objetos 3D decorativos"
              className={`relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                presentationPanelTab === 'props'
                  ? 'bg-[var(--ui-brand-tint)] text-[var(--ui-brand-ink)]'
                  : 'text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]'
              }`}
            >
              <Shapes className="h-4 w-4" />
              {activePropsCount > 0 && (
                <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[var(--ui-brand-ink)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setPresentationPanelTab('lighting');
                setPresentationPanelCollapsed(false);
              }}
              title="Luz, Bokeh y Lente DSLR"
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                presentationPanelTab === 'lighting'
                  ? 'bg-[var(--ui-brand-tint)] text-[var(--ui-brand-ink)]'
                  : 'text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]'
              }`}
            >
              <Aperture className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setPresentationPanelTab('prompt');
                setPresentationPanelCollapsed(false);
              }}
              title="Prompt IA de Fotoproducto"
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                presentationPanelTab === 'prompt'
                  ? 'bg-[var(--ui-brand-tint)] text-[var(--ui-brand-ink)]'
                  : 'text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]'
              }`}
            >
              <FileText className="h-4 w-4" />
            </button>
          </div>

          <img
            src={`${import.meta.env.BASE_URL}brand/logo-icon-${
              uiTheme === 'dark' ? 'white' : 'black'
            }.png`}
            alt="PackStudio"
            draggable={false}
            className="h-4 w-4 opacity-45 object-contain"
          />
        </div>
      ) : (
        <div className="flex h-full w-[310px] flex-col">
          {/* Header with Collapse + 4 Clean Breathable Tabs */}
          <div className="flex h-11 shrink-0 items-center gap-0.5 border-b border-[var(--ui-border)] pl-1.5 pr-2">
            <button
              type="button"
              onClick={() => setPresentationPanelCollapsed(true)}
              title="Minimizar panel de Render en vivo (\\)"
              aria-label="Minimizar panel de Render en vivo"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
            >
              <PanelRightClose className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setPresentationPanelTab('scene')}
              title="Escenario 360° y Superficies"
              className={`relative flex h-full flex-1 cursor-pointer items-center justify-center text-[11px] font-medium transition-colors ${
                presentationPanelTab === 'scene'
                  ? 'text-[var(--ui-text)]'
                  : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
              }`}
            >
              <span>Escena</span>
              {presentationPanelTab === 'scene' && (
                <span className="absolute bottom-0 left-1.5 right-1.5 h-[2px] rounded-t bg-[var(--ui-brand-ink)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setPresentationPanelTab('props')}
              title="Objetos 3D Decorativos"
              className={`relative flex h-full flex-1 cursor-pointer items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                presentationPanelTab === 'props'
                  ? 'text-[var(--ui-text)]'
                  : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
              }`}
            >
              <span>Objetos</span>
              {activePropsCount > 0 && (
                <span className="rounded-full bg-[var(--ui-brand-tint)] px-1.5 text-[9.5px] font-semibold text-[var(--ui-brand-ink)] tabular-nums">
                  {activePropsCount}
                </span>
              )}
              {presentationPanelTab === 'props' && (
                <span className="absolute bottom-0 left-1.5 right-1.5 h-[2px] rounded-t bg-[var(--ui-brand-ink)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setPresentationPanelTab('lighting')}
              title="Luz, Bokeh y Lente DSLR"
              className={`relative flex h-full flex-1 cursor-pointer items-center justify-center text-[11px] font-medium transition-colors ${
                presentationPanelTab === 'lighting'
                  ? 'text-[var(--ui-text)]'
                  : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
              }`}
            >
              <span>Luz</span>
              {presentationPanelTab === 'lighting' && (
                <span className="absolute bottom-0 left-1.5 right-1.5 h-[2px] rounded-t bg-[var(--ui-brand-ink)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setPresentationPanelTab('prompt')}
              title="Generador Dinámico de Prompt IA"
              className={`relative flex h-full flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap text-[11px] font-medium transition-colors ${
                presentationPanelTab === 'prompt'
                  ? 'text-[var(--ui-text)]'
                  : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
              }`}
            >
              <Sparkles className="h-3 w-3 shrink-0 text-[var(--ui-brand-ink)]" />
              <span>Prompt IA</span>
              {presentationPanelTab === 'prompt' && (
                <span className="absolute bottom-0 left-1.5 right-1.5 h-[2px] rounded-t bg-[var(--ui-brand-ink)]" />
              )}
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="panel-scroll min-h-0 flex-1 overflow-y-auto p-3">
            {presentationPanelTab === 'scene' && (
              <div className="space-y-3.5">
                {/* 1. Real 360° HDRI Photographic Environments */}
                <section className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="text-[12px] font-semibold text-[var(--ui-text)]">
                      Fondo Fotográfico 360°
                    </h2>
                    <span className="text-[10.5px] font-medium text-[var(--ui-text-muted)]">
                      HDRI Real
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {HDRI_CARDS.map((card) => {
                      const active = presentationHdri === card.id;
                      const Icon = card.icon;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => setPresentationHdri(card.id)}
                          className={`group flex cursor-pointer flex-col overflow-hidden rounded-lg border text-left transition-all ${
                            active
                              ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)]'
                              : 'border-[var(--ui-border)] bg-[var(--ui-input)] hover:border-[var(--ui-border-strong)]'
                          }`}
                        >
                          <div
                            className="relative flex h-11 w-full items-end justify-between p-1.5"
                            style={{ background: card.swatch }}
                          >
                            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-black/35 text-white/90 backdrop-blur-xs">
                              <Icon className="h-3 w-3" />
                            </span>
                            {active && (
                              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#00229E] text-white shadow">
                                <Check className="h-2.5 w-2.5" />
                              </span>
                            )}
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="truncate text-[11.5px] font-semibold text-[var(--ui-text)]">
                              {card.label}
                            </div>
                            <div className="truncate text-[10px] text-[var(--ui-text-muted)]">
                              {card.subtitle}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 2. Physical Beveled PBR Surfaces (1024px) */}
                <section className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="text-[12px] font-semibold text-[var(--ui-text)]">
                      Superficie / Mesa PBR
                    </h2>
                    <span className="text-[10.5px] text-[var(--ui-text-muted)]">
                      Canto físico
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {SURFACE_CARDS.map((surf) => {
                      const active = presentationSurface === surf.id;
                      return (
                        <button
                          key={surf.id}
                          type="button"
                          onClick={() => setPresentationSurface(surf.id)}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2 text-left transition-all ${
                            active
                              ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)]'
                              : 'border-[var(--ui-border)] bg-[var(--ui-input)] hover:border-[var(--ui-border-strong)]'
                          }`}
                        >
                          <span
                            className="h-8 w-8 shrink-0 rounded-md border border-black/10 shadow-inner"
                            style={{ background: surf.swatch }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[11.5px] font-semibold text-[var(--ui-text)]">
                              {surf.label}
                            </div>
                            <div className="truncate text-[10px] text-[var(--ui-text-muted)]">
                              {surf.subtitle}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {presentationPanelTab === 'props' && (
              <div className="space-y-3.5">
                {/* 1. 6 Real-Scale Parametric 3D Props */}
                <section className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="text-[12px] font-semibold text-[var(--ui-text)]">
                      Objetos Decorativos 3D
                    </h2>
                    <span className="text-[10.5px] text-[var(--ui-text-muted)]">
                      Escala real
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {PROP_ITEMS.map((prop) => {
                      const active = presentationProps[prop.id];
                      const Icon = prop.icon;
                      return (
                        <button
                          key={prop.id}
                          type="button"
                          role="switch"
                          aria-checked={active}
                          onClick={() => togglePresentationProp(prop.id)}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg border px-2.5 py-2.5 text-left transition-all ${
                            active
                              ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)]'
                              : 'border-[var(--ui-border)] bg-[var(--ui-input)] hover:border-[var(--ui-border-strong)]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                                active
                                  ? 'border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)] text-[var(--ui-brand-ink)]'
                                  : 'border-[var(--ui-border)] bg-[var(--ui-card)] text-[var(--ui-text-secondary)]'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-[12px] font-medium text-[var(--ui-text)]">
                                {prop.label}
                              </div>
                              <div className="truncate text-[10px] text-[var(--ui-text-muted)]">
                                {prop.desc}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors ${
                              active ? 'bg-[#00229E]' : 'bg-[var(--ui-border-strong)]'
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                active ? 'translate-x-4' : 'translate-x-0.5'
                              }`}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 2. Composition Layout & Parametric Spacing */}
                <section className="space-y-3.5 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5">
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h2 className="text-[12px] font-semibold text-[var(--ui-text)]">
                        Disposición
                      </h2>
                    </div>
                    <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] p-1">
                      {LAYOUT_OPTIONS.map((opt) => {
                        const selected = presentationPropsLayout === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPresentationPropsLayout(opt.id)}
                            className={`h-7 cursor-pointer rounded-md text-[11px] font-medium transition-colors ${
                              selected
                                ? 'bg-[var(--ui-surface-hover)] text-[var(--ui-text)] ring-1 ring-[var(--ui-brand-border)] shadow-xs'
                                : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                      <span className="text-[var(--ui-text-secondary)]">Separación</span>
                      <span className="font-semibold text-[var(--ui-text)] tabular-nums">
                        {Math.round(presentationPropsSpacing * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={200}
                      step={5}
                      value={Math.round(presentationPropsSpacing * 100)}
                      onChange={(e) =>
                        setPresentationPropsSpacing(Number(e.target.value) / 100)
                      }
                      className="figma-slider w-full"
                    />
                    <p className="mt-2 text-[10.5px] leading-relaxed text-[var(--ui-text-muted)]">
                      Cada objeto se posiciona automáticamente fuera de las dimensiones reales de tu packaging para evitar colisiones.
                    </p>
                  </div>
                </section>
              </div>
            )}

            {presentationPanelTab === 'lighting' && (
              <div className="space-y-3.5">
                {/* 1. Time of Day / Lighting Preset */}
                <section className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="text-[12px] font-semibold text-[var(--ui-text)]">
                      Hora del día / Iluminación
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {LIGHTING_CARDS.map((l) => {
                      const active = presentationLighting === l.id;
                      const Icon = l.icon;
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => setPresentationLighting(l.id)}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-all ${
                            active
                              ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)]'
                              : 'border-[var(--ui-border)] bg-[var(--ui-input)] hover:border-[var(--ui-border-strong)]'
                          }`}
                        >
                          <span
                            className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-md border border-black/10"
                            style={{ backgroundColor: `${l.dotColor}22` }}
                          >
                            <Icon
                              className="h-3.5 w-3.5"
                              style={{ color: l.dotColor }}
                            />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[11.5px] font-semibold text-[var(--ui-text)]">
                              {l.label}
                            </div>
                            <div className="truncate text-[10px] text-[var(--ui-text-muted)]">
                              {l.hint}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 2. 360° Environment & Sun Sliders */}
                <section className="space-y-3.5 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                      <span className="text-[var(--ui-text-secondary)]">Ángulo del sol</span>
                      <span className="font-semibold text-[var(--ui-text)] tabular-nums">
                        {Math.round(presentationSunAngle)}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      step={1}
                      value={Math.round(presentationSunAngle)}
                      onChange={(e) =>
                        setPresentationSunAngle(Number(e.target.value))
                      }
                      className="figma-slider w-full"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                      <span className="text-[var(--ui-text-secondary)]">Rotar entorno 360°</span>
                      <span className="font-semibold text-[var(--ui-text)] tabular-nums">
                        {Math.round(presentationEnvRotation)}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      step={1}
                      value={Math.round(presentationEnvRotation)}
                      onChange={(e) =>
                        setPresentationEnvRotation(Number(e.target.value))
                      }
                      className="figma-slider w-full"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                      <span className="text-[var(--ui-text-secondary)]">Desenfoque Bokeh</span>
                      <span className="font-semibold text-[var(--ui-text)] tabular-nums">
                        {Math.round(presentationBokeh * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={65}
                      step={1}
                      value={Math.round(presentationBokeh * 100)}
                      onChange={(e) =>
                        setPresentationBokeh(Number(e.target.value) / 100)
                      }
                      className="figma-slider w-full"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                      <span className="text-[var(--ui-text-secondary)]">Intensidad del fondo</span>
                      <span className="font-semibold text-[var(--ui-text)] tabular-nums">
                        {Math.round(presentationBgIntensity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={180}
                      step={5}
                      value={Math.round(presentationBgIntensity * 100)}
                      onChange={(e) =>
                        setPresentationBgIntensity(Number(e.target.value) / 100)
                      }
                      className="figma-slider w-full"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                      <span className="text-[var(--ui-text-secondary)]">Intensidad de luz</span>
                      <span className="font-semibold text-[var(--ui-text)] tabular-nums">
                        {Math.round(presentationLightIntensity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={180}
                      step={5}
                      value={Math.round(presentationLightIntensity * 100)}
                      onChange={(e) =>
                        setPresentationLightIntensity(
                          Number(e.target.value) / 100
                        )
                      }
                      className="figma-slider w-full"
                    />
                  </div>
                </section>

                {/* 3. DSLR Camera Lens, Exposure & Gobo Shadows */}
                <section className="space-y-3.5 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                      <span className="text-[var(--ui-text-secondary)]">Lente DSLR</span>
                      <span className="font-semibold text-[var(--ui-text)] tabular-nums">
                        {Math.round(presentationFocalLength)} mm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={28}
                      max={85}
                      step={1}
                      value={Math.round(presentationFocalLength)}
                      onChange={(e) =>
                        setPresentationFocalLength(Number(e.target.value))
                      }
                      className="figma-slider w-full"
                    />
                    <div className="mt-1 flex justify-between text-[10px] text-[var(--ui-text-muted)]">
                      <span>28 mm</span>
                      <span>50 mm</span>
                      <span>85 mm</span>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                      <span className="text-[var(--ui-text-secondary)]">Exposición</span>
                      <span className="font-semibold text-[var(--ui-text)] tabular-nums">
                        {presentationExposure.toFixed(2)} EV
                      </span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={150}
                      step={2}
                      value={Math.round(presentationExposure * 100)}
                      onChange={(e) =>
                        setPresentationExposure(Number(e.target.value) / 100)
                      }
                      className="figma-slider w-full"
                    />
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={presentationEnvShadows}
                    onClick={() =>
                      setPresentationEnvShadows(!presentationEnvShadows)
                    }
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-left transition-all ${
                      presentationEnvShadows
                        ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)]'
                        : 'border-[var(--ui-border)] bg-[var(--ui-input)] hover:border-[var(--ui-border-strong)]'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-[11.5px] font-medium text-[var(--ui-text)]">
                      <Trees
                        className={`h-3.5 w-3.5 ${
                          presentationEnvShadows
                            ? 'text-[var(--ui-brand-ink)]'
                            : 'text-[var(--ui-text-muted)]'
                        }`}
                      />
                      <span>Sombras de hojas / ventana</span>
                    </span>
                    <span
                      className={`relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors ${
                        presentationEnvShadows
                          ? 'bg-[#00229E]'
                          : 'bg-[var(--ui-border-strong)]'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                          presentationEnvShadows
                            ? 'translate-x-4'
                            : 'translate-x-0.5'
                        }`}
                      />
                    </span>
                  </button>
                </section>
              </div>
            )}

            {presentationPanelTab === 'prompt' && (
              <div className="space-y-3.5">
                {/* Settings Card */}
                <section className="space-y-3.5 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5">
                  {/* Language Selector */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-[var(--ui-text)]">
                        Idioma del prompt
                      </span>
                      <span className="text-[10px] text-[var(--ui-text-muted)]">
                        En vivo
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] p-1">
                      <button
                        type="button"
                        onClick={() => setPromptLanguage('en')}
                        className={`h-7 cursor-pointer rounded-md text-[11px] font-medium transition-colors ${
                          promptLanguage === 'en'
                            ? 'bg-[var(--ui-surface-hover)] text-[var(--ui-text)] ring-1 ring-[var(--ui-brand-border)] shadow-xs'
                            : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                        }`}
                      >
                        English (Óptimo)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPromptLanguage('es')}
                        className={`h-7 cursor-pointer rounded-md text-[11px] font-medium transition-colors ${
                          promptLanguage === 'es'
                            ? 'bg-[var(--ui-surface-hover)] text-[var(--ui-text)] ring-1 ring-[var(--ui-brand-border)] shadow-xs'
                            : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                        }`}
                      >
                        Español
                      </button>
                    </div>
                  </div>

                  {/* Photographic Style Selector */}
                  <div>
                    <span className="mb-1.5 block text-[12px] font-semibold text-[var(--ui-text)]">
                      Dirección fotográfica
                    </span>
                    <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] p-1">
                      {PROMPT_STYLES.map((st) => {
                        const active = promptStyle === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setPromptStyle(st.id)}
                            className={`h-7 cursor-pointer rounded-md text-[11px] font-medium transition-colors ${
                              active
                                ? 'bg-[var(--ui-surface-hover)] text-[var(--ui-text)] ring-1 ring-[var(--ui-brand-border)] shadow-xs'
                                : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                            }`}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Strict Anti-Artifact & Edge Fidelity Toggle */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={promptStrictFidelity}
                    onClick={() =>
                      setPromptStrictFidelity(!promptStrictFidelity)
                    }
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2.5 text-left transition-all ${
                      promptStrictFidelity
                        ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)]'
                        : 'border-[var(--ui-border)] bg-[var(--ui-input)] hover:border-[var(--ui-border-strong)]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2 text-[11px] font-medium leading-tight text-[var(--ui-text)]">
                      <ShieldCheck
                        className={`h-3.5 w-3.5 shrink-0 ${
                          promptStrictFidelity
                            ? 'text-[var(--ui-brand-ink)]'
                            : 'text-[var(--ui-text-muted)]'
                        }`}
                      />
                      <span>Reglas estrictas anti-artefactos y bordes</span>
                    </span>
                    <span
                      className={`relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors ${
                        promptStrictFidelity
                          ? 'bg-[#00229E]'
                          : 'bg-[var(--ui-border-strong)]'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                          promptStrictFidelity ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </span>
                  </button>
                </section>

                {/* Live Editable Prompt Preview Card */}
                <section className="space-y-3 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="live-photo-prompt-textarea"
                      className="text-[12px] font-semibold text-[var(--ui-text)]"
                    >
                      Prompt fotográfico generado
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setPromptDraft(liveGeneratedPrompt);
                        setIsPromptManuallyEdited(false);
                      }}
                      title="Regenerar desde la escena 3D actual"
                      className={`flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-medium transition-colors ${
                        isPromptManuallyEdited
                          ? 'bg-[var(--ui-brand-tint)] text-[var(--ui-brand-ink)]'
                          : 'text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]'
                      }`}
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Regenerar</span>
                    </button>
                  </div>

                  <textarea
                    id="live-photo-prompt-textarea"
                    rows={11}
                    value={promptDraft}
                    onChange={(e) => {
                      setPromptDraft(e.target.value);
                      setIsPromptManuallyEdited(true);
                    }}
                    spellCheck={false}
                    className="brand-focus panel-scroll w-full resize-none rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] p-2.5 font-mono text-[10.5px] leading-relaxed text-[var(--ui-text)] outline-none transition-all"
                  />

                  {/* Primary Copy Pro Prompt Button */}
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className={`flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg text-[12px] font-semibold shadow-sm transition-colors ${
                      copiedFeedback
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#00229E] text-white hover:bg-[#1236B8]'
                    }`}
                  >
                    {copiedFeedback ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>¡Prompt copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copiar Prompt Pro</span>
                      </>
                    )}
                  </button>

                  <p className="text-[10.5px] leading-relaxed text-[var(--ui-text-muted)]">
                    Adjunta tu PNG exportado junto con este prompt en Gemini, Adobe Firefly, ChatGPT, Flux o Magnific para lograr fotorrealismo exacto.
                  </p>
                </section>
              </div>
            )}
          </div>

          {/* Footer Hint */}
          <div className="flex h-9 shrink-0 items-center justify-between border-t border-[var(--ui-border)] px-3.5 text-[10.5px] text-[var(--ui-text-muted)]">
            <span>Arrastra: encuadrar foto</span>
            <span>Scroll: zoom</span>
          </div>
        </div>
      )}
    </aside>
  );
}
