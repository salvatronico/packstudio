import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  Check,
  Grid,
  Image as ImageIcon,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RefreshCw,
  Ruler,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  MATERIAL_CONFIGS,
  PACKAGING_PRESETS,
  STUDIO_BG_SWATCHES,
  usePackagingStore,
  type FinishType,
  type InkMode,
  type MaterialType,
} from '../store/usePackagingStore';
import { getPackagingFormat } from '../packaging/registry';
import { createSampleArtworkCanvas } from '../utils/artworkTextures';
import { ScrubNumberInput } from './ScrubNumberInput';

const MATERIAL_ORDER: MaterialType[] = [
  'white-cardboard',
  'kraft',
  'black-cardboard',
];

const FINISH_OPTIONS: Array<{ id: FinishType; label: string; hint: string }> = [
  { id: 'matte', label: 'Mate', hint: 'Laminado mate suave, sin reflejos.' },
  {
    id: 'satin',
    label: 'Satinado',
    hint: 'Barniz satinado con brillo sedoso sutil.',
  },
];

const INK_OPTIONS: Array<{ id: InkMode; label: string; hint: string }> = [
  {
    id: 'opaque',
    label: 'Opaca',
    hint: 'Colores fieles con base blanca cubriente.',
  },
  {
    id: 'direct',
    label: 'Directa',
    hint: 'Tinta offset luminosa sobre la fibra del cartón.',
  },
];

export function RightInspector() {
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const material = usePackagingStore((s) => s.material);
  const finish = usePackagingStore((s) => s.finish);
  const inkMode = usePackagingStore((s) => s.inkMode);
  const showUvGuide = usePackagingStore((s) => s.showUvGuide);
  const studioBg = usePackagingStore((s) => s.studioBg);
  const activePresetId = usePackagingStore((s) => s.activePresetId);
  const customPresets = usePackagingStore((s) => s.customPresets);
  const uploadedTexture = usePackagingStore((s) => s.uploadedTexture);
  const rightPanelCollapsed = usePackagingStore((s) => s.rightPanelCollapsed);

  const setDimension = usePackagingStore((s) => s.setDimension);
  const setMaterial = usePackagingStore((s) => s.setMaterial);
  const setFinish = usePackagingStore((s) => s.setFinish);
  const setInkMode = usePackagingStore((s) => s.setInkMode);
  const setShowUvGuide = usePackagingStore((s) => s.setShowUvGuide);
  const setStudioBg = usePackagingStore((s) => s.setStudioBg);
  const setUploadedTexture = usePackagingStore((s) => s.setUploadedTexture);
  const loadArtworkFile = usePackagingStore((s) => s.loadArtworkFile);
  const loadSampleArtwork = usePackagingStore((s) => s.loadSampleArtwork);
  const saveCustomPreset = usePackagingStore((s) => s.saveCustomPreset);
  const setRightPanelCollapsed = usePackagingStore(
    (s) => s.setRightPanelCollapsed
  );

  const [hexDraft, setHexDraft] = useState(studioBg.toUpperCase());
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [saveInlineOpen, setSaveInlineOpen] = useState(false);
  const [inlinePresetName, setInlinePresetName] = useState('');
  const [inlineSavedToast, setInlineSavedToast] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inlinePresetInputRef = useRef<HTMLInputElement>(null);

  const handleSaveInlinePreset = () => {
    const trimmed = inlinePresetName.trim();
    if (!trimmed) return;
    saveCustomPreset(trimmed);
    setInlinePresetName('');
    setSaveInlineOpen(false);
    setInlineSavedToast(true);
    window.setTimeout(() => setInlineSavedToast(false), 2000);
  };

  const expandAndFocusSection = (sectionId: string) => {
    setRightPanelCollapsed(false);
    window.setTimeout(() => {
      document
        .getElementById(sectionId)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  const activeFormat = useMemo(() => getPackagingFormat(formatId), [formatId]);
  const activeLayout = useMemo(
    () => activeFormat.computeLayout(dimensions),
    [activeFormat, dimensions]
  );

  useEffect(() => {
    setHexDraft(studioBg.toUpperCase());
  }, [studioBg]);

  // Generate lightweight preview thumbnail when procedural sample artwork is active
  const samplePreviewUrl = useMemo(() => {
    if (uploadedTexture?.kind !== 'sample') return null;
    const raw = createSampleArtworkCanvas(activeLayout);
    const thumb = document.createElement('canvas');
    const maxThumb = 280;
    const ratio = maxThumb / Math.max(raw.width, raw.height);
    thumb.width = Math.max(64, Math.round(raw.width * ratio));
    thumb.height = Math.max(64, Math.round(raw.height * ratio));
    const ctx = thumb.getContext('2d')!;
    ctx.drawImage(raw, 0, 0, thumb.width, thumb.height);
    return thumb.toDataURL('image/png');
  }, [uploadedTexture?.kind, activeLayout]);

  const activePresetName = useMemo(() => {
    if (!activePresetId) return activeFormat.shortName;
    const builtIn = PACKAGING_PRESETS.find((p) => p.id === activePresetId);
    if (builtIn) return builtIn.name;
    const custom = customPresets.find((p) => p.id === activePresetId);
    if (custom) return custom.name;
    return activeFormat.shortName;
  }, [activePresetId, customPresets, activeFormat.shortName]);

  const activeFinishHint =
    FINISH_OPTIONS.find((f) => f.id === finish)?.hint ?? '';
  const activeInkHint =
    INK_OPTIONS.find((i) => i.id === inkMode)?.hint ?? '';

  const handleHexChange = (val: string) => {
    const cleaned = val.startsWith('#') ? val : `#${val}`;
    setHexDraft(cleaned.toUpperCase());
    if (/^#[0-9A-Fa-f]{6}$/.test(cleaned)) {
      setStudioBg(cleaned.toLowerCase());
    }
  };

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    const ok =
      /\.(png|jpe?g|svg|webp)$/i.test(file.name) ||
      /^image\/(png|jpeg|svg\+xml|webp)$/.test(file.type);
    if (!ok) return;
    void loadArtworkFile(file);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFilePick(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
    handleFilePick(e.dataTransfer.files?.[0]);
  };

  const previewImgSrc =
    uploadedTexture?.kind === 'sample'
      ? samplePreviewUrl
      : uploadedTexture?.url ?? null;

  const formatBadge =
    uploadedTexture?.kind === 'sample'
      ? 'EJEMPLO'
      : uploadedTexture?.kind === 'svg'
        ? 'SVG'
        : 'IMG';

  return (
    <aside
      data-tour="right-inspector"
      className={`flex h-full shrink-0 flex-col overflow-hidden border-l border-[#383838] bg-[#252525] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        rightPanelCollapsed ? 'w-[44px]' : 'w-[260px]'
      }`}
    >
      {rightPanelCollapsed ? (
        /* Collapsed Minimalist Figma Inspector Rail */
        <div className="flex h-full w-[44px] flex-col items-center py-2 gap-1.5">
          <button
            type="button"
            onClick={() => setRightPanelCollapsed(false)}
            title="Expandir inspector (\\)"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#a1a1a1] transition-colors hover:bg-[#323236] hover:text-white"
          >
            <PanelRightOpen className="h-4 w-4" />
          </button>

          <div className="my-0.5 h-px w-5 bg-[#383838]" />

          <button
            type="button"
            onClick={() => expandAndFocusSection('inspector-dimensions')}
            title="Dimensiones (mm)"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#9a9a9a] transition-colors hover:bg-[#323236] hover:text-white"
          >
            <Ruler className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => expandAndFocusSection('inspector-artwork')}
            title="Diseño / Artwork"
            className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
              uploadedTexture || showUvGuide
                ? 'bg-[#0d99ff]/15 text-[#0d99ff]'
                : 'text-[#9a9a9a] hover:bg-[#323236] hover:text-white'
            }`}
          >
            <ImageIcon className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => expandAndFocusSection('inspector-material')}
            title="Material y Acabado"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#9a9a9a] transition-colors hover:bg-[#323236] hover:text-white"
          >
            <Palette className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="flex h-full w-[260px] flex-col">
          {/* Inspector Header */}
          <div className="flex h-10 shrink-0 items-center justify-between border-b border-[#383838] pl-1.5 pr-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRightPanelCollapsed(true)}
                title="Minimizar inspector (\\)"
                aria-label="Minimizar inspector derecho"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#8a8a8a] transition-colors hover:bg-[#323236] hover:text-white"
              >
                <PanelRightClose className="h-3.5 w-3.5" />
              </button>
              <span className="text-[11px] font-semibold text-[#ececec]">
                Inspector
              </span>
            </div>
            <span
              className="truncate max-w-[130px] rounded bg-[#1e1e1e] border border-[#343434] px-1.5 py-0.5 text-[10px] text-[#9a9a9a]"
              title={activePresetName}
            >
              {activePresetName}
            </span>
          </div>

          {/* Scrollable Inspector Sections */}
          <div className="panel-scroll flex-1 overflow-y-auto">
            {/* Section 1: Dimensions */}
            <section
              id="inspector-dimensions"
              className="border-b border-[#383838] p-3"
            >
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-[11px] font-semibold text-[#ececec]">
              Dimensiones
            </h2>
            <span className="text-[10px] text-[#7a7a7a]">Milímetros</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <ScrubNumberInput
              label="Ancho"
              shortKey="W"
              value={dimensions.width}
              range={activeFormat.dimensionLimits.width}
              onChange={(v) => setDimension('width', v)}
            />
            <ScrubNumberInput
              label="Alto"
              shortKey="H"
              value={dimensions.height}
              range={activeFormat.dimensionLimits.height}
              isDecimal={activeFormat.dimensionLimits.height.step < 1}
              onChange={(v) => setDimension('height', v)}
            />
            <ScrubNumberInput
              label="Profundidad"
              shortKey="D"
              value={dimensions.depth}
              range={activeFormat.dimensionLimits.depth}
              onChange={(v) => setDimension('depth', v)}
            />
            <ScrubNumberInput
              label="Grosor"
              shortKey="T"
              value={dimensions.thickness}
              range={activeFormat.dimensionLimits.thickness}
              isDecimal
              onChange={(v) => setDimension('thickness', v)}
            />
          </div>

          {/* Compact Inline Save Preset Control */}
          <div className="mt-2.5 pt-2 border-t border-[#313136]">
            {saveInlineOpen ? (
              <div className="flex items-center gap-1">
                <input
                  ref={inlinePresetInputRef}
                  type="text"
                  maxLength={42}
                  value={inlinePresetName}
                  onChange={(e) => setInlinePresetName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveInlinePreset();
                    if (e.key === 'Escape') {
                      setSaveInlineOpen(false);
                      setInlinePresetName('');
                    }
                  }}
                  placeholder="Nombre del preset..."
                  className="h-7 min-w-0 flex-1 rounded-[5px] border border-[#0d99ff]/70 bg-[#1a1a1d] px-2 text-[11px] text-[#ececec] placeholder:text-[#6a6a72] outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveInlinePreset}
                  disabled={!inlinePresetName.trim()}
                  title="Guardar en Mis Presets"
                  className="flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-[5px] bg-[#0d99ff] px-2 text-[10.5px] font-semibold text-white transition-colors hover:bg-[#0088ee] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Save className="h-3 w-3" />
                  <span>Guardar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSaveInlineOpen(false);
                    setInlinePresetName('');
                  }}
                  title="Cancelar"
                  aria-label="Cancelar"
                  className="flex h-7 w-6 shrink-0 cursor-pointer items-center justify-center rounded-[5px] text-[#8a8a94] hover:bg-[#323238] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSaveInlineOpen(true);
                  window.setTimeout(() => inlinePresetInputRef.current?.focus(), 20);
                }}
                className={`flex h-7 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[5px] border text-[11px] font-medium transition-colors ${
                  inlineSavedToast
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-[#36363c] bg-[#1e1e22] text-[#c8c8d0] hover:border-[#0d99ff]/60 hover:bg-[#28282e] hover:text-white'
                }`}
              >
                {inlineSavedToast ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Guardado en Mis Presets</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5 text-[#0d99ff]" />
                    <span>Guardar como preset</span>
                  </>
                )}
              </button>
            )}
          </div>
        </section>

        {/* Section 2: Design / Artwork & UV Guide */}
        <section
          id="inspector-artwork"
          data-tour="artwork-section"
          className="border-b border-[#383838] p-3"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-[11px] font-semibold text-[#ececec]">
              Diseño / Artwork
            </h2>
            <span className="text-[10px] text-[#7a7a7a]">UV 1:1</span>
          </div>

          {/* Toggle: UV Checker / Design Guide */}
          <button
            type="button"
            role="switch"
            aria-checked={showUvGuide}
            onClick={() => setShowUvGuide(!showUvGuide)}
            className={`mb-2.5 flex w-full items-center justify-between rounded-md border px-2 py-1.5 text-left transition-colors ${
              showUvGuide
                ? 'border-[#0d99ff]/70 bg-[#0d99ff]/10'
                : 'border-[#333333] bg-[#1e1e1e]/80 hover:border-[#464646]'
            }`}
          >
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#e0e0e0]">
              <Grid
                className={`h-3.5 w-3.5 ${
                  showUvGuide ? 'text-[#0d99ff]' : 'text-[#8a8a8a]'
                }`}
              />
              <span>Mostrar guía de diseño en 3D</span>
            </span>
            <span
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                showUvGuide ? 'bg-[#0d99ff]' : 'bg-[#3d3d3d]'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                  showUvGuide ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.svg,.webp,image/png,image/jpeg,image/svg+xml,image/webp"
            onChange={handleInputChange}
            className="hidden"
          />

          {uploadedTexture ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`rounded-md border p-2 transition-colors ${
                isDraggingFile
                  ? 'border-[#0d99ff] bg-[#0d99ff]/10'
                  : 'border-[#363636] bg-[#1e1e1e]'
              }`}
            >
              {previewImgSrc && (
                <div className="relative mb-2 flex h-24 w-full items-center justify-center overflow-hidden rounded border border-[#2f2f2f] bg-[#141416] p-1">
                  <img
                    src={previewImgSrc}
                    alt={uploadedTexture.name}
                    className="max-h-full max-w-full object-contain"
                  />
                  <span className="absolute top-1 right-1 rounded bg-[#1e1e1e]/90 border border-[#383838] px-1 py-0.5 text-[9px] font-semibold tracking-wider text-[#b4b4b4]">
                    {formatBadge}
                  </span>
                </div>
              )}

              <div className="mb-2 flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#0d99ff]" />
                <span
                  className="truncate text-[11px] font-medium text-[#e5e5e5]"
                  title={uploadedTexture.name}
                >
                  {uploadedTexture.name}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-6 items-center justify-center gap-1 rounded border border-[#383838] bg-[#2a2a2a] text-[10px] font-medium text-[#dcdcdc] transition-colors hover:bg-[#343434] hover:text-white"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Reemplazar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUploadedTexture(null)}
                  className="flex h-6 items-center justify-center gap-1 rounded border border-[#383838] bg-[#2a2a2a] text-[10px] font-medium text-[#b5b5b5] transition-colors hover:border-red-500/40 hover:bg-red-500/15 hover:text-red-300"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Quitar</span>
                </button>
              </div>

              <div className="mt-2.5 border-t border-[#2e2e2e] pt-2.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-medium text-[#9a9a9a]">
                    Modo de tinta
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1 rounded-md border border-[#343434] bg-[#18181a] p-0.5">
                  {INK_OPTIONS.map((opt) => {
                    const selected = inkMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setInkMode(opt.id)}
                        className={`h-6 rounded-[4px] text-[10px] font-medium transition-colors ${
                          selected
                            ? 'bg-[#353535] text-white shadow-xs'
                            : 'text-[#8e8e8e] hover:text-[#dcdcdc]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[10px] text-[#7a7a7a]">
                  {activeInkHint}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed px-3 py-3.5 text-center transition-colors ${
                  isDraggingFile
                    ? 'border-[#0d99ff] bg-[#0d99ff]/10'
                    : 'border-[#444444] bg-[#1e1e1e]/75 hover:border-[#0d99ff]/70 hover:bg-[#1e1e1e]'
                }`}
              >
                <Upload className="h-4 w-4 text-[#9a9a9a]" />
                <span className="text-[11px] font-medium text-[#dcdcdc]">
                  Arrastra tu diseño o haz clic
                </span>
                <span className="text-[10px] text-[#787878]">
                  PNG, JPG o SVG del troquel
                </span>
              </div>

              <button
                type="button"
                onClick={loadSampleArtwork}
                className="flex h-7 w-full items-center justify-center gap-1.5 rounded-md border border-[#383838] bg-[#2c2c2c] text-[11px] font-medium text-[#e0e0e0] transition-colors hover:border-[#4c4c4c] hover:bg-[#343434] hover:text-white"
              >
                <Wand2 className="h-3.5 w-3.5 text-[#0d99ff]" />
                <span>Cargar diseño de ejemplo</span>
              </button>
            </div>
          )}
        </section>

        {/* Section 3: Material */}
        <section
          id="inspector-material"
          className="border-b border-[#383838] p-3"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-[11px] font-semibold text-[#ececec]">
              Material
            </h2>
            <span className="text-[10px] text-[#7a7a7a]">Sustrato</span>
          </div>

          <div className="flex flex-col gap-1.5">
            {MATERIAL_ORDER.map((matId) => {
              const cfg = MATERIAL_CONFIGS[matId];
              const selected = material === matId;

              return (
                <button
                  key={matId}
                  type="button"
                  onClick={() => setMaterial(matId)}
                  className={`flex w-full items-center gap-2.5 rounded-md border px-2 py-1.5 text-left transition-colors ${
                    selected
                      ? 'border-[#0d99ff]/80 bg-[#0d99ff]/10'
                      : 'border-[#333333] bg-[#1e1e1e]/75 hover:border-[#464646] hover:bg-[#2a2a2a]'
                  }`}
                >
                  <span
                    className="h-6 w-6 shrink-0 rounded-[5px] border border-white/15 shadow-inner"
                    style={{ backgroundColor: cfg.swatchHex }}
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-[11px] font-medium ${
                        selected ? 'text-white' : 'text-[#e2e2e2]'
                      }`}
                    >
                      {cfg.label}
                    </div>
                    <div className="truncate text-[10px] text-[#808080]">
                      {cfg.shortDesc}
                    </div>
                  </div>
                  {selected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#0d99ff]" />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 4: Finish */}
        <section className="border-b border-[#383838] p-3">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-[11px] font-semibold text-[#ececec]">
              Acabado
            </h2>
            <Sparkles className="h-3 w-3 text-[#7a7a7a]" />
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-md border border-[#383838] bg-[#1e1e1e] p-0.5">
            {FINISH_OPTIONS.map((opt) => {
              const selected = finish === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFinish(opt.id)}
                  className={`h-6 rounded-[4px] text-[11px] font-medium transition-colors ${
                    selected
                      ? 'bg-[#353535] text-white shadow-xs'
                      : 'text-[#8e8e8e] hover:text-[#dcdcdc]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <p className="mt-2 text-[10px] text-[#7c7c7c]">{activeFinishHint}</p>
        </section>

        {/* Section 5: Studio Background */}
        <section className="p-3">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-[11px] font-semibold text-[#ececec]">
              Fondo del estudio
            </h2>
            <span className="text-[10px] text-[#7a7a7a]">Entorno</span>
          </div>

          <div className="mb-2.5 flex h-7 items-center gap-2 rounded-[5px] border border-[#383838] bg-[#1e1e1e] px-1.5 focus-within:border-[#0d99ff]">
            <label className="relative flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[3px] border border-white/20">
              <span
                className="h-full w-full"
                style={{ backgroundColor: studioBg }}
              />
              <input
                type="color"
                value={studioBg}
                aria-label="Selector de color de fondo del estudio"
                onChange={(e) => setStudioBg(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>

            <input
              type="text"
              value={hexDraft}
              maxLength={7}
              spellCheck={false}
              onChange={(e) => handleHexChange(e.target.value)}
              onBlur={() => setHexDraft(studioBg.toUpperCase())}
              className="w-full bg-transparent text-[11px] font-medium tracking-wide text-[#e5e5e5] outline-none tabular-nums"
            />
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {STUDIO_BG_SWATCHES.map((swatch) => {
              const isSelected =
                studioBg.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.id}
                  type="button"
                  title={`${swatch.label} (${swatch.hex})`}
                  onClick={() => setStudioBg(swatch.hex)}
                  className={`group flex h-7 items-center justify-center rounded-[5px] border transition-all ${
                    isSelected
                      ? 'border-[#0d99ff] ring-1 ring-[#0d99ff]/60'
                      : 'border-[#3d3d3d] hover:border-[#666666]'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                >
                  {isSelected && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0d99ff] shadow" />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Inspector Footer: Compact Spec Readout */}
      <div className="flex h-8 shrink-0 items-center justify-between border-t border-[#383838] px-3 text-[10px] text-[#7a7a7a] tabular-nums">
        <span>Pliego total</span>
        <span className="font-medium text-[#b5b5b5]">
          {Math.round(activeLayout.boundingBox.width)} ×{' '}
          {Math.round(activeLayout.boundingBox.height)} mm
        </span>
      </div>
        </div>
      )}
    </aside>
  );
}
