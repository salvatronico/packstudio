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
  PACKAGING_PRESETS,
  STUDIO_BG_SWATCHES,
  usePackagingStore,
  type FinishType,
} from '../store/usePackagingStore';
import { getPackagingFormat } from '../packaging/registry';
import { createSampleArtworkCanvas } from '../utils/artworkTextures';
import { ScrubNumberInput } from './ScrubNumberInput';

const FINISH_OPTIONS: Array<{ id: FinishType; label: string; hint: string }> = [
  { id: 'matte', label: 'Mate', hint: 'Laminado mate suave, sin reflejos.' },
  {
    id: 'satin',
    label: 'Satinado',
    hint: 'Barniz satinado con brillo sedoso sutil.',
  },
];

export function RightInspector() {
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const finish = usePackagingStore((s) => s.finish);
  const showUvGuide = usePackagingStore((s) => s.showUvGuide);
  const studioBg = usePackagingStore((s) => s.studioBg);
  const uiTheme = usePackagingStore((s) => s.uiTheme);
  const activePresetId = usePackagingStore((s) => s.activePresetId);
  const customPresets = usePackagingStore((s) => s.customPresets);
  const uploadedTexture = usePackagingStore((s) => s.uploadedTexture);
  const rightPanelCollapsed = usePackagingStore((s) => s.rightPanelCollapsed);

  const setDimension = usePackagingStore((s) => s.setDimension);
  const setFinish = usePackagingStore((s) => s.setFinish);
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

  const activeFormat = useMemo(() => getPackagingFormat(formatId), [formatId]);
  const activeLayout = useMemo(
    () => activeFormat.computeLayout(dimensions),
    [activeFormat, dimensions]
  );

  useEffect(() => {
    setHexDraft(studioBg.toUpperCase());
  }, [studioBg]);

  const expandAndFocusSection = (sectionId: string) => {
    setRightPanelCollapsed(false);
    window.setTimeout(() => {
      document
        .getElementById(sectionId)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  const handleSaveInlinePreset = () => {
    const trimmed = inlinePresetName.trim();
    if (!trimmed) return;
    saveCustomPreset(trimmed);
    setInlinePresetName('');
    setSaveInlineOpen(false);
    setInlineSavedToast(true);
    window.setTimeout(() => setInlineSavedToast(false), 2000);
  };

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
      className={`flex h-full shrink-0 flex-col overflow-hidden border-l border-[var(--ui-border)] bg-[var(--ui-panel)] transition-[width,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        rightPanelCollapsed ? 'w-[44px]' : 'w-[296px]'
      }`}
    >
      {rightPanelCollapsed ? (
        /* Collapsed Minimalist Figma Inspector Rail */
        <div className="flex h-full w-[44px] flex-col items-center justify-between py-2.5">
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRightPanelCollapsed(false)}
              title="Expandir inspector (\\)"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[var(--ui-text-secondary)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
            >
              <PanelRightOpen className="h-4 w-4" />
            </button>

            <div className="my-0.5 h-px w-5 bg-[var(--ui-border)]" />

            <button
              type="button"
              onClick={() => expandAndFocusSection('inspector-dimensions')}
              title="Dimensiones (mm)"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[var(--ui-text-secondary)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
            >
              <Ruler className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => expandAndFocusSection('inspector-artwork')}
              title="Diseño / Artwork"
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors ${
                uploadedTexture || showUvGuide
                  ? 'bg-[var(--ui-brand-tint)] text-[var(--ui-brand-ink)]'
                  : 'text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]'
              }`}
            >
              <ImageIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => expandAndFocusSection('inspector-finish')}
              title="Acabado"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[var(--ui-text-secondary)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
            >
              <Sparkles className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => expandAndFocusSection('inspector-bg')}
              title="Fondo del estudio"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[var(--ui-text-secondary)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
            >
              <Palette className="h-4 w-4" />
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
        <div className="flex h-full w-[296px] flex-col">
          {/* Inspector Header */}
          <div className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--ui-border)] pl-2 pr-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRightPanelCollapsed(true)}
                title="Minimizar inspector (\\)"
                aria-label="Minimizar inspector derecho"
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
              >
                <PanelRightClose className="h-4 w-4" />
              </button>
              <span className="text-[13px] font-semibold text-[var(--ui-text)]">
                Inspector
              </span>
            </div>
            <span
              className="max-w-[140px] truncate rounded-md border border-[var(--ui-border)] bg-[var(--ui-input)] px-2 py-0.5 text-[11px] text-[var(--ui-text-secondary)]"
              title={activePresetName}
            >
              {activePresetName}
            </span>
          </div>

          {/* Breathable Vertically Scrollable Cards */}
          <div className="panel-scroll flex-1 overflow-y-auto p-3.5">
            <div className="flex flex-col gap-3.5">
              {/* Card 1: Dimensions (W / H / D — zero Thickness UI) */}
              <section
                id="inspector-dimensions"
                className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ui-text)]">
                    <Ruler className="h-3.5 w-3.5 text-[var(--ui-text-secondary)]" />
                    <span>Dimensiones</span>
                  </h2>
                  <span className="text-[11px] text-[var(--ui-text-muted)]">Milímetros</span>
                </div>

                <div className="flex flex-col gap-2.5">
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
                </div>

                {/* Compact Inline Save Preset Control */}
                <div className="mt-3.5 border-t border-[var(--ui-border)] pt-3">
                  {saveInlineOpen ? (
                    <div className="flex items-center gap-1.5">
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
                        className="brand-focus h-9 min-w-0 flex-1 rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2.5 text-[12px] text-[var(--ui-text)] placeholder:text-[var(--ui-text-muted)] outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleSaveInlinePreset}
                        disabled={!inlinePresetName.trim()}
                        title="Guardar en Mis Presets"
                        className="flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#00229E] px-2.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#1236B8] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Save className="h-3.5 w-3.5" />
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
                        className="flex h-9 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSaveInlineOpen(true);
                        window.setTimeout(
                          () => inlinePresetInputRef.current?.focus(),
                          20
                        );
                      }}
                      className={`flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-[12px] font-medium transition-colors ${
                        inlineSavedToast
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
                          : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text)] hover:border-[var(--ui-brand-border)] hover:bg-[var(--ui-surface)]'
                      }`}
                    >
                      {inlineSavedToast ? (
                        <>
                          <Check className="h-4 w-4" />
                          <span>Guardado en Mis Presets</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4 text-[var(--ui-brand-ink)]" />
                          <span>Guardar como preset</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </section>

              {/* Card 2: Design / Artwork & UV Guide (Opaque ink fixed — no Ink Mode selector) */}
              <section
                id="inspector-artwork"
                data-tour="artwork-section"
                className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ui-text)]">
                    <ImageIcon className="h-3.5 w-3.5 text-[var(--ui-text-secondary)]" />
                    <span>Diseño / Artwork</span>
                  </h2>
                  <span className="text-[11px] text-[var(--ui-text-muted)]">UV 1:1</span>
                </div>

                {/* Toggle: UV Checker / Design Guide */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={showUvGuide}
                  onClick={() => setShowUvGuide(!showUvGuide)}
                  className={`mb-3 flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-left transition-all ${
                    showUvGuide
                      ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)]'
                      : 'border-[var(--ui-border)] bg-[var(--ui-input)] hover:border-[var(--ui-border-strong)]'
                  }`}
                >
                  <span className="flex items-center gap-2 text-[12px] font-medium text-[var(--ui-text)]">
                    <Grid
                      className={`h-3.5 w-3.5 ${
                        showUvGuide
                          ? 'text-[var(--ui-brand-ink)]'
                          : 'text-[var(--ui-text-muted)]'
                      }`}
                    />
                    <span>Mostrar guía de diseño 3D</span>
                  </span>
                  <span
                    className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                      showUvGuide ? 'bg-[#00229E]' : 'bg-[var(--ui-border-strong)]'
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
                    className={`rounded-lg border p-2.5 transition-colors ${
                      isDraggingFile
                        ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-surface)]'
                        : 'border-[var(--ui-border)] bg-[var(--ui-input)]'
                    }`}
                  >
                    {previewImgSrc && (
                      <div className="relative mb-2.5 flex h-28 w-full items-center justify-center overflow-hidden rounded-md border border-[var(--ui-border)] bg-[var(--ui-card)] p-1.5">
                        <img
                          src={previewImgSrc}
                          alt={uploadedTexture.name}
                          className="max-h-full max-w-full object-contain"
                        />
                        <span className="absolute top-1.5 right-1.5 rounded border border-[var(--ui-border)] bg-[var(--ui-popover)]/90 px-1.5 py-0.5 text-[9.5px] font-semibold tracking-wider text-[var(--ui-text-secondary)]">
                          {formatBadge}
                        </span>
                      </div>
                    )}

                    <div className="mb-2.5 flex items-center gap-2">
                      <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[var(--ui-brand-ink)]" />
                      <span
                        className="truncate text-[12px] font-medium text-[var(--ui-text)]"
                        title={uploadedTexture.name}
                      >
                        {uploadedTexture.name}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[11.5px] font-medium text-[var(--ui-text)] transition-colors hover:bg-[var(--ui-surface-hover)]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Reemplazar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadedTexture(null)}
                        className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[11.5px] font-medium text-[var(--ui-text-secondary)] transition-colors hover:border-red-500/40 hover:bg-red-500/15 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Quitar</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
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
                      className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-3 py-4 text-center transition-colors ${
                        isDraggingFile
                          ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)]'
                          : 'border-[var(--ui-border-strong)] bg-[var(--ui-input)] hover:border-[var(--ui-brand-border)] hover:bg-[var(--ui-surface)]'
                      }`}
                    >
                      <Upload className="h-4 w-4 text-[var(--ui-text-secondary)]" />
                      <span className="text-[12px] font-medium text-[var(--ui-text)]">
                        Arrastra tu diseño o haz clic
                      </span>
                      <span className="text-[11px] text-[var(--ui-text-muted)]">
                        PNG, JPG o SVG del troquel
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={loadSampleArtwork}
                      className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] text-[12px] font-medium text-[var(--ui-text)] transition-colors hover:border-[var(--ui-brand-border)] hover:bg-[var(--ui-surface)]"
                    >
                      <Wand2 className="h-3.5 w-3.5 text-[var(--ui-brand-ink)]" />
                      <span>Cargar diseño de ejemplo</span>
                    </button>
                  </div>
                )}
              </section>

              {/* Card 3: Finish */}
              <section
                id="inspector-finish"
                className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5"
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ui-text)]">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--ui-text-secondary)]" />
                    <span>Acabado</span>
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] p-0.5">
                  {FINISH_OPTIONS.map((opt) => {
                    const selected = finish === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFinish(opt.id)}
                        className={`h-8 cursor-pointer rounded-md text-[12px] font-medium transition-all ${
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

                <p className="mt-2 text-[11px] text-[var(--ui-text-muted)]">
                  {activeFinishHint}
                </p>
              </section>

              {/* Card 4: Studio Background (Independent from UI Light/Dark theme) */}
              <section
                id="inspector-bg"
                className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ui-text)]">
                    <Palette className="h-3.5 w-3.5 text-[var(--ui-text-secondary)]" />
                    <span>Fondo del estudio</span>
                  </h2>
                  <span className="text-[11px] text-[var(--ui-text-muted)]">Lienzo 3D</span>
                </div>

                <div className="brand-focus mb-3 flex h-9 items-center gap-2.5 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] px-2.5 transition-all">
                  <label className="relative flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded border border-[var(--ui-border-strong)]">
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
                    className="w-full bg-transparent text-[12.5px] font-medium tracking-wide text-[var(--ui-text)] outline-none tabular-nums"
                  />
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {STUDIO_BG_SWATCHES.map((swatch) => {
                    const isSelected =
                      studioBg.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        title={`${swatch.label} (${swatch.hex})`}
                        onClick={() => setStudioBg(swatch.hex)}
                        className={`flex h-8 cursor-pointer items-center justify-center rounded-lg border transition-all ${
                          isSelected
                            ? 'brand-active-card border-[var(--ui-brand-border)] ring-1 ring-[var(--ui-brand-ink)]'
                            : 'border-[var(--ui-border-strong)] hover:border-[var(--ui-text-muted)]'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      >
                        {isSelected && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#00229E] ring-1 ring-white" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>

          {/* Inspector Footer: Compact Sheet Readout */}
          <div className="flex h-9 shrink-0 items-center justify-between border-t border-[var(--ui-border)] px-3.5 text-[11px] text-[var(--ui-text-muted)] tabular-nums">
            <span>Pliego total</span>
            <span className="font-medium text-[var(--ui-text)]">
              {Math.round(activeLayout.boundingBox.width)} ×{' '}
              {Math.round(activeLayout.boundingBox.height)} mm
            </span>
          </div>
        </div>
      )}
    </aside>
  );
}
