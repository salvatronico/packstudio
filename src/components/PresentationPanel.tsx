import { useState } from 'react';
import {
  Camera,
  Check,
  Download,
  Loader2,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Trees,
  Wand2,
} from 'lucide-react';
import {
  usePackagingStore,
  type PresentationLightingId,
  type PresentationSceneId,
} from '../store/usePackagingStore';
import {
  captureProductCutout,
  type ProductCutoutResult,
} from '../utils/studioCaptureBridge';

const SCENE_CARDS: Array<{
  id: PresentationSceneId;
  label: string;
  subtitle: string;
  swatchStyle: string;
}> = [
  {
    id: 'wood-park',
    label: 'Mesa de Madera',
    subtitle: 'Parque soleado',
    swatchStyle:
      'linear-gradient(155deg, #98b489 0%, #c9dec6 42%, #b0865c 43%, #8d633d 100%)',
  },
  {
    id: 'concrete-urban',
    label: 'Concreto Urbano',
    subtitle: 'Muro arquitectónico',
    swatchStyle:
      'linear-gradient(155deg, #c3d2df 0%, #dce2e7 42%, #a6aaaf 43%, #7e8389 100%)',
  },
  {
    id: 'travertine-editorial',
    label: 'Piedra Editorial',
    subtitle: 'Travertino cálido',
    swatchStyle:
      'linear-gradient(155deg, #efe9df 0%, #f5f0e8 42%, #dfd4c3 43%, #c8b8a2 100%)',
  },
  {
    id: 'minimal-gallery',
    label: 'Estudio Minimal',
    subtitle: 'Pedestal galería',
    swatchStyle:
      'linear-gradient(155deg, #eef0f3 0%, #f8f9fa 48%, #e4e5e8 49%, #d4d6db 100%)',
  },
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

const AI_SCENE_PRESETS: Array<{ id: string; label: string; prompt: string }> = [
  {
    id: 'ai-wood-park',
    label: 'Mesa de madera en parque',
    prompt:
      'Sobre una mesa de madera natural en un parque soleado, árboles verdes y luz filtrada con bokeh suave de fondo, fotografía comercial de producto, lente 85mm f/1.8.',
  },
  {
    id: 'ai-concrete-urban',
    label: 'Muro de concreto urbano',
    prompt:
      'Apoyado sobre un muro de concreto junto a una escalera de parque en la ciudad, pasto, barandas metálicas y edificios modernos desenfocados al fondo, fotografía editorial.',
  },
  {
    id: 'ai-specialty-cafe',
    label: 'Cafetería de especialidad',
    prompt:
      'Sobre una mesa de cafetería artesanal con luz natural de ventanal, ambiente cálido desenfocado, fotografía publicitaria realista.',
  },
  {
    id: 'ai-modern-terrace',
    label: 'Terraza arquitectónica',
    prompt:
      'Sobre una superficie de concreto y piedra en terraza moderna al aire libre con vegetación minimalista y cielo limpio.',
  },
];

const LIGHTING_LABELS: Record<PresentationLightingId, string> = {
  noon: 'Mediodía',
  'golden-hour': 'Atardecer Dorado',
  morning: 'Mañana Suave',
  'studio-dramatic': 'Estudio Dramático',
};

export function PresentationPanel() {
  const formatId = usePackagingStore((s) => s.formatId);
  const presentationScene = usePackagingStore((s) => s.presentationScene);
  const presentationLighting = usePackagingStore((s) => s.presentationLighting);
  const presentationSunAngle = usePackagingStore((s) => s.presentationSunAngle);
  const presentationLightIntensity = usePackagingStore(
    (s) => s.presentationLightIntensity
  );
  const presentationEnvShadows = usePackagingStore(
    (s) => s.presentationEnvShadows
  );
  const presentationAspect = usePackagingStore((s) => s.presentationAspect);
  const presentationPanelTab = usePackagingStore((s) => s.presentationPanelTab);
  const presentationPanelCollapsed = usePackagingStore(
    (s) => s.presentationPanelCollapsed
  );
  const presentationAiPrompt = usePackagingStore((s) => s.presentationAiPrompt);

  const setPresentationScene = usePackagingStore((s) => s.setPresentationScene);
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
  const setPresentationPanelTab = usePackagingStore(
    (s) => s.setPresentationPanelTab
  );
  const setPresentationPanelCollapsed = usePackagingStore(
    (s) => s.setPresentationPanelCollapsed
  );
  const setPresentationAiPrompt = usePackagingStore(
    (s) => s.setPresentationAiPrompt
  );

  const [capturingCutout, setCapturingCutout] = useState(false);
  const [cutoutResult, setCutoutResult] = useState<ProductCutoutResult | null>(
    null
  );

  const handleGenerateAiPreview = async () => {
    if (capturingCutout) return;
    setCapturingCutout(true);
    try {
      const res = await captureProductCutout({
        scale: 2,
        aspect: presentationAspect,
      });
      if (res) {
        setCutoutResult(res);
      }
    } finally {
      setCapturingCutout(false);
    }
  };

  const handleDownloadCutout = () => {
    if (!cutoutResult) return;
    const link = document.createElement('a');
    link.href = cutoutResult.dataUrl;
    link.download = `packstudio-cutout-${formatId}-${presentationLighting}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const intensityPercent = Math.round(presentationLightIntensity * 100);

  return (
    <aside
      className={`flex h-full shrink-0 flex-col overflow-hidden border-l border-[#383838] bg-[#252528] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        presentationPanelCollapsed ? 'w-[44px]' : 'w-[290px]'
      }`}
    >
      {presentationPanelCollapsed ? (
        <div className="flex h-full w-[44px] flex-col items-center gap-1.5 py-2">
          <button
            type="button"
            onClick={() => setPresentationPanelCollapsed(false)}
            title="Expandir panel de presentación"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#a1a1a1] transition-colors hover:bg-[#323238] hover:text-white"
          >
            <PanelRightOpen className="h-4 w-4" />
          </button>

          <div className="my-0.5 h-px w-5 bg-[#383840]" />

          <button
            type="button"
            onClick={() => {
              setPresentationPanelTab('scene3d');
              setPresentationPanelCollapsed(false);
            }}
            title="Escena 3D (Tiempo Real)"
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors ${
              presentationPanelTab === 'scene3d'
                ? 'bg-[#0d99ff]/15 text-[#0d99ff]'
                : 'text-[#9a9aa4] hover:bg-[#323238] hover:text-white'
            }`}
          >
            <Camera className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setPresentationPanelTab('ai');
              setPresentationPanelCollapsed(false);
            }}
            title="Escenario IA"
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors ${
              presentationPanelTab === 'ai'
                ? 'bg-[#0d99ff]/15 text-[#0d99ff]'
                : 'text-[#9a9aa4] hover:bg-[#323238] hover:text-white'
            }`}
          >
            <Sparkles className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="flex h-full w-[290px] flex-col">
          {/* Header with Collapse + 2 Clean Tabs */}
          <div className="flex h-10 shrink-0 items-center gap-1 border-b border-[#383840] pl-1.5 pr-2">
            <button
              type="button"
              onClick={() => setPresentationPanelCollapsed(true)}
              title="Minimizar panel de presentación"
              aria-label="Minimizar panel de presentación"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#8a8a94] transition-colors hover:bg-[#323238] hover:text-white"
            >
              <PanelRightClose className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setPresentationPanelTab('scene3d')}
              className={`relative flex h-full flex-1 cursor-pointer items-center justify-center gap-1.5 text-[11px] font-medium transition-colors ${
                presentationPanelTab === 'scene3d'
                  ? 'text-white'
                  : 'text-[#8e8e98] hover:text-[#d4d4dc]'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Escena 3D</span>
              {presentationPanelTab === 'scene3d' && (
                <span className="absolute bottom-0 left-2 right-2 h-[2px] rounded-t bg-[#0d99ff]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setPresentationPanelTab('ai')}
              className={`relative flex h-full flex-1 cursor-pointer items-center justify-center gap-1.5 text-[11px] font-medium transition-colors ${
                presentationPanelTab === 'ai'
                  ? 'text-white'
                  : 'text-[#8e8e98] hover:text-[#d4d4dc]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Escenario IA</span>
              {presentationPanelTab === 'ai' && (
                <span className="absolute bottom-0 left-2 right-2 h-[2px] rounded-t bg-[#0d99ff]" />
              )}
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="panel-scroll flex-1 overflow-y-auto">
            {presentationPanelTab === 'scene3d' ? (
              <div>
                {/* Section 1: 4 Real-Time Photographic Stages */}
                <section className="border-b border-[#34343c] p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-[11px] font-semibold text-[#ececef]">
                      Escenario / Superficie
                    </h2>
                    <span className="text-[10px] text-[#7c7c86]">Tiempo real</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {SCENE_CARDS.map((card) => {
                      const active = presentationScene === card.id;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => setPresentationScene(card.id)}
                          className={`group flex cursor-pointer flex-col overflow-hidden rounded-lg border text-left transition-all ${
                            active
                              ? 'border-[#0d99ff] bg-[#0d99ff]/10 ring-1 ring-[#0d99ff]/40'
                              : 'border-[#35353d] bg-[#1e1e22] hover:border-[#4b4b55]'
                          }`}
                        >
                          <div
                            className="relative h-12 w-full"
                            style={{ background: card.swatchStyle }}
                          >
                            {active && (
                              <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#0d99ff] text-white shadow">
                                <Check className="h-2.5 w-2.5" />
                              </span>
                            )}
                          </div>
                          <div className="px-2 py-1.5">
                            <div
                              className={`truncate text-[10.5px] font-semibold ${
                                active ? 'text-white' : 'text-[#dcdce2]'
                              }`}
                            >
                              {card.label}
                            </div>
                            <div className="truncate text-[9.5px] text-[#84848e]">
                              {card.subtitle}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Section 2: 4 Time-of-Day / Lighting Moods */}
                <section className="border-b border-[#34343c] p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-[11px] font-semibold text-[#ececef]">
                      Iluminación / Hora del día
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {LIGHTING_CARDS.map((l) => {
                      const active = presentationLighting === l.id;
                      const Icon = l.icon;
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => setPresentationLighting(l.id)}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-2 text-left transition-colors ${
                            active
                              ? 'border-[#0d99ff]/85 bg-[#0d99ff]/12'
                              : 'border-[#35353d] bg-[#1e1e22] hover:border-[#4b4b55]'
                          }`}
                        >
                          <span
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10"
                            style={{ backgroundColor: `${l.dotColor}22` }}
                          >
                            <Icon
                              className="h-3.5 w-3.5"
                              style={{ color: l.dotColor }}
                            />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`truncate text-[10.5px] font-semibold ${
                                active ? 'text-white' : 'text-[#dcdce2]'
                              }`}
                            >
                              {l.label}
                            </div>
                            <div className="truncate text-[9.5px] text-[#80808a]">
                              {l.hint}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Section 3: Live Sun Angle, Light Intensity & Environment Shadows */}
                <section className="space-y-3.5 p-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[11px] font-semibold text-[#ececef]">
                      Dirección y Atmósfera
                    </h2>
                  </div>

                  {/* Sun Angle Slider (0 - 360°) */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[10.5px]">
                      <span className="text-[#a1a1aa]">Ángulo del sol</span>
                      <span className="font-semibold text-[#ececef] tabular-nums">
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

                  {/* Light Intensity Slider */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[10.5px]">
                      <span className="text-[#a1a1aa]">Intensidad de luz</span>
                      <span className="font-semibold text-[#ececef] tabular-nums">
                        {intensityPercent}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={180}
                      step={5}
                      value={intensityPercent}
                      onChange={(e) =>
                        setPresentationLightIntensity(Number(e.target.value) / 100)
                      }
                      className="figma-slider w-full"
                    />
                  </div>

                  {/* Environment Gobo Shadows Toggle */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={presentationEnvShadows}
                    onClick={() =>
                      setPresentationEnvShadows(!presentationEnvShadows)
                    }
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      presentationEnvShadows
                        ? 'border-[#0d99ff]/60 bg-[#0d99ff]/10'
                        : 'border-[#35353d] bg-[#1e1e22] hover:border-[#4b4b55]'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-[11px] font-medium text-[#e0e0e6]">
                      <Trees
                        className={`h-3.5 w-3.5 ${
                          presentationEnvShadows
                            ? 'text-[#0d99ff]'
                            : 'text-[#84848e]'
                        }`}
                      />
                      <span>Sombras de entorno</span>
                    </span>
                    <span
                      className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                        presentationEnvShadows ? 'bg-[#0d99ff]' : 'bg-[#3d3d44]'
                      }`}
                    >
                      <span
                        className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                          presentationEnvShadows
                            ? 'translate-x-3.5'
                            : 'translate-x-0.5'
                        }`}
                      />
                    </span>
                  </button>
                  <p className="text-[10px] leading-snug text-[#767680]">
                    Proyecta sombras suaves de hojas, pérgola o ventanal según el escenario activo.
                  </p>
                </section>
              </div>
            ) : (
              /* Tab 2: Escenario IA (Ready for Supabase Edge Function AI Engine) */
              <div className="space-y-3 p-3">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-[11px] font-semibold text-[#ececef]">
                      Escenarios sugeridos
                    </h2>
                    <span className="rounded bg-[#0d99ff]/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#5cb8ff]">
                      IA Studio
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {AI_SCENE_PRESETS.map((preset) => {
                      const selected =
                        presentationAiPrompt.trim() === preset.prompt.trim();
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setPresentationAiPrompt(preset.prompt)}
                          className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-left text-[11px] font-medium transition-colors ${
                            selected
                              ? 'border-[#0d99ff]/80 bg-[#0d99ff]/12 text-white'
                              : 'border-[#35353d] bg-[#1e1e22] text-[#d4d4dc] hover:border-[#4b4b55] hover:text-white'
                          }`}
                        >
                          <span className="truncate">{preset.label}</span>
                          <Wand2
                            className={`h-3 w-3 shrink-0 ${
                              selected ? 'text-[#0d99ff]' : 'text-[#767682]'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Editable AI Prompt */}
                <div>
                  <label
                    htmlFor="presentation-ai-prompt"
                    className="mb-1.5 block text-[11px] font-semibold text-[#ececef]"
                  >
                    Descripción del escenario
                  </label>
                  <textarea
                    id="presentation-ai-prompt"
                    rows={4}
                    value={presentationAiPrompt}
                    onChange={(e) => setPresentationAiPrompt(e.target.value)}
                    placeholder="Describe dónde querés fotografiar tu packaging..."
                    className="w-full resize-none rounded-lg border border-[#383842] bg-[#1a1a1e] p-2.5 text-[11px] leading-relaxed text-[#ececef] placeholder:text-[#6e6e78] outline-none focus:border-[#0d99ff]"
                  />
                </div>

                {/* Inherited Lighting + 3D Angle Indicator */}
                <div className="rounded-lg border border-[#34343e] bg-[#1c1c20] px-2.5 py-2 text-[10.5px] text-[#a1a1aa]">
                  <div className="flex items-center gap-1.5 font-medium text-[#d8d8e0]">
                    <Sun className="h-3.5 w-3.5 text-[#0d99ff]" />
                    <span>Heredará iluminación y ángulo actuales</span>
                  </div>
                  <p className="mt-1 text-[10px] text-[#848490]">
                    Luz:{' '}
                    <strong className="text-[#d4d4dc]">
                      {LIGHTING_LABELS[presentationLighting]}
                    </strong>{' '}
                    · Sol {Math.round(presentationSunAngle)}° · Perspectiva 3D en
                    pantalla
                  </p>
                </div>

                {/* Primary CTA: Captures real pre-lit transparent product cutout */}
                <button
                  type="button"
                  onClick={handleGenerateAiPreview}
                  disabled={capturingCutout || !presentationAiPrompt.trim()}
                  className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#0d99ff] text-[12px] font-semibold text-white shadow-sm transition-colors hover:bg-[#0088ee] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {capturingCutout ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Capturando recorte 3D...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Generar foto con IA</span>
                    </>
                  )}
                </button>

                {/* Live Cutout Thumbnail Preview & Next-Step Notice */}
                {cutoutResult && (
                  <div className="rounded-xl border border-[#0d99ff]/35 bg-[#1b1c22] p-2.5">
                    <div
                      className="mb-2 flex h-36 w-full items-center justify-center overflow-hidden rounded-lg border border-[#32323c] p-2"
                      style={{
                        backgroundImage:
                          'linear-gradient(45deg, #27272e 25%, transparent 25%), linear-gradient(-45deg, #27272e 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272e 75%), linear-gradient(-45deg, transparent 75%, #27272e 75%)',
                        backgroundSize: '14px 14px',
                        backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
                        backgroundColor: '#1d1d22',
                      }}
                    >
                      <img
                        src={cutoutResult.dataUrl}
                        alt="Recorte 3D pre-iluminado listo para IA"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>

                    <p className="text-[10.5px] leading-relaxed text-[#b8c4d4]">
                      <strong className="text-emerald-400">
                        Captura 3D lista
                      </strong>{' '}
                      · En el siguiente paso conectamos el motor IA en Supabase
                      Edge Function para renderizar este escenario.
                    </p>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[9.5px] text-[#7c7c88] tabular-nums">
                        {cutoutResult.width} × {cutoutResult.height} px · PNG
                        alfa
                      </span>
                      <button
                        type="button"
                        onClick={handleDownloadCutout}
                        className="flex h-6 cursor-pointer items-center gap-1 rounded border border-[#3a3a44] bg-[#282830] px-2 text-[10px] font-medium text-[#dcdce2] transition-colors hover:bg-[#34343e] hover:text-white"
                      >
                        <Download className="h-3 w-3" />
                        <span>Descargar recorte</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer Hint */}
          <div className="flex h-8 shrink-0 items-center justify-between border-t border-[#383840] px-3 text-[10px] text-[#7a7a84]">
            <span>Arrastra: encuadrar foto</span>
            <span>Scroll: zoom</span>
          </div>
        </div>
      )}
    </aside>
  );
}
