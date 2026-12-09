import { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Cloud,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Ruler,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  PACKAGING_PRESETS,
  usePackagingStore,
  type PackagingFormatId,
  type PresetCategory,
} from '../store/usePackagingStore';
import { useAuthStore } from '../store/useAuthStore';
import {
  getPackagingFormat,
  PACKAGING_FORMATS,
} from '../packaging/registry';
import { ScrubNumberInput } from './ScrubNumberInput';

type FilterPill = 'Todos' | PresetCategory | 'Mis Presets';

const FILTER_PILLS: FilterPill[] = [
  'Todos',
  'Retail',
  'E-commerce',
  'Gastronomía',
  'Café & Bar',
  'Mis Presets',
];

/**
 * Crisp minimalist Figma-style vector silhouettes for all 12 registered packaging formats.
 */
function FormatSilhouetteIcon({
  formatId,
  active,
  size = 'md',
}: {
  formatId: PackagingFormatId;
  active: boolean;
  size?: 'sm' | 'md';
}) {
  const stroke = active ? 'var(--ui-brand-ink)' : 'var(--ui-text-muted)';
  const fillTop = active
    ? 'var(--ui-brand-tint)'
    : 'rgba(148, 163, 184, 0.08)';
  const cls = size === 'sm' ? 'h-6 w-6 shrink-0' : 'h-8 w-8 shrink-0';

  if (formatId === 'mailer-box') {
    return (
      <svg viewBox="0 0 36 36" className={cls} fill="none">
        <polygon points="18,9 32,14.5 18,20 4,14.5" fill={fillTop} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="4,14.5 18,20 18,27.5 4,22" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="32,14.5 18,20 18,27.5 32,22" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M11,17.2 L11,22.2 L18,25 L25,22.2 L25,17.2" stroke={stroke} strokeWidth="0.9" strokeDasharray="1.8 1.4" opacity="0.75" />
      </svg>
    );
  }

  if (formatId === 'sleeve') {
    return (
      <svg viewBox="0 0 36 36" className={cls} fill="none">
        <polygon points="18,10 31,15.5 18,21 5,15.5" fill={fillTop} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="5,15.5 18,21 18,26.5 5,21" fill={active ? 'var(--ui-brand-tint)' : 'rgba(148, 163, 184, 0.12)'} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="31,15.5 18,21 18,26.5 31,21" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  }

  if (formatId === 'pizza-square') {
    return (
      <svg viewBox="0 0 36 36" className={cls} fill="none">
        <polygon points="18,10 33,16 18,22 3,16" fill={fillTop} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="3,16 18,22 18,26 3,20" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="33,16 18,22 18,26 33,20" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  }

  if (formatId === 'pizza-octagonal') {
    return (
      <svg viewBox="0 0 36 36" className={cls} fill="none">
        {/* Flat octagonal pizza box silhouette */}
        <polygon
          points="13,10 23,10 31,14 31,19 23,23 13,23 5,19 5,14"
          fill={fillTop}
          stroke={stroke}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M5,19 L5,22.5 L13,26.5 L23,26.5 L31,22.5 L31,19" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <line x1="13" y1="23" x2="13" y2="26.5" stroke={stroke} strokeWidth="1.1" />
        <line x1="23" y1="23" x2="23" y2="26.5" stroke={stroke} strokeWidth="1.1" />
      </svg>
    );
  }

  if (formatId === 'wedge-box') {
    return (
      <svg viewBox="0 0 36 36" className={cls} fill="none">
        {/* Triangular pizza/cake slice box */}
        <polygon points="7,12 29,10 18,24" fill={fillTop} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="7,12 18,24 18,29 7,17" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="29,10 18,24 18,29 29,15" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  }

  if (formatId === 'burger-box') {
    return (
      <svg viewBox="0 0 36 36" className={cls} fill="none">
        {/* Clamshell cofre burger box with mid seam */}
        <polygon points="18,7 29,12 18,17 7,12" fill={fillTop} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="7,12 18,17 18,28 7,23" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="29,12 18,17 18,28 29,23" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        {/* Clamshell mid-height parting line */}
        <polyline points="7,18 18,23 29,18" stroke={stroke} strokeWidth="1.0" strokeDasharray="2 1.3" />
      </svg>
    );
  }

  if (formatId === 'sandwich-box') {
    return (
      <svg viewBox="0 0 36 36" className={cls} fill="none">
        {/* Right-triangle counter sandwich prism */}
        <polygon points="10,25 10,9 26,25" fill={fillTop} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="10,9 18,6 32,21 26,25" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <line x1="26" y1="25" x2="32" y2="21" stroke={stroke} strokeWidth="1.2" />
      </svg>
    );
  }

  if (formatId === 'coaster-round') {
    return (
      <svg viewBox="0 0 36 36" className={cls} fill="none">
        {/* Thick circular coaster disc */}
        <ellipse cx="18" cy="16.5" rx="12" ry="7.2" fill={fillTop} stroke={stroke} strokeWidth="1.2" />
        <path d="M6,16.5 L6,20 C6,24 11.4,27.2 18,27.2 C24.6,27.2 30,24 30,20 L30,16.5" stroke={stroke} strokeWidth="1.2" />
      </svg>
    );
  }

  if (formatId === 'coaster-square') {
    return (
      <svg viewBox="0 0 36 36" className={cls} fill="none">
        {/* Thick rounded-corner square coaster */}
        <rect x="7" y="9" width="22" height="16" rx="4" fill={fillTop} stroke={stroke} strokeWidth="1.2" />
        <path d="M7,21 L7,24.5 C7,26.7 8.8,28.5 11,28.5 L25,28.5 C27.2,28.5 29,26.7 29,24.5 L29,21" stroke={stroke} strokeWidth="1.2" />
      </svg>
    );
  }

  if (formatId === 'coffee-sleeve') {
    return (
      <svg viewBox="0 0 36 36" className={cls} fill="none">
        {/* Conical coffee cup sleeve */}
        <ellipse cx="18" cy="10.5" rx="10.5" ry="3.2" fill={fillTop} stroke={stroke} strokeWidth="1.2" />
        <path d="M7.5,10.5 L10,25.5 C10,27.2 13.6,28.4 18,28.4 C22.4,28.4 26,27.2 26,25.5 L28.5,10.5" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  }

  if (formatId === 'gable-box') {
    return (
      <svg viewBox="0 0 36 36" className={cls} fill="none">
        {/* Bakery gable box with die-cut top handle */}
        <rect x="12" y="5" width="12" height="5.5" rx="1.5" fill={fillTop} stroke={stroke} strokeWidth="1.15" />
        <rect x="15.2" y="7" width="5.6" height="2" rx="1" stroke={stroke} strokeWidth="0.9" />
        <polygon points="12,10.5 24,10.5 29,17 7,17" fill={fillTop} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        <rect x="7" y="17" width="22" height="12.5" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  }

  // Default: tuck-end vertical folding carton
  return (
    <svg viewBox="0 0 36 36" className={cls} fill="none">
      <polygon points="18,4.5 27,9 18,13.5 9,9" fill={fillTop} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
      <polygon points="9,9 18,13.5 18,31 9,26.5" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
      <polygon points="27,9 18,13.5 18,31 27,26.5" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

export function LeftPanel() {
  const leftTab = usePackagingStore((s) => s.leftTab);
  const leftPanelCollapsed = usePackagingStore((s) => s.leftPanelCollapsed);
  const uiTheme = usePackagingStore((s) => s.uiTheme);
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const activePresetId = usePackagingStore((s) => s.activePresetId);
  const customPresets = usePackagingStore((s) => s.customPresets);

  const setLeftTab = usePackagingStore((s) => s.setLeftTab);
  const setLeftPanelCollapsed = usePackagingStore(
    (s) => s.setLeftPanelCollapsed
  );
  const setFormat = usePackagingStore((s) => s.setFormat);
  const setDimension = usePackagingStore((s) => s.setDimension);
  const applyPreset = usePackagingStore((s) => s.applyPreset);
  const saveCustomPreset = usePackagingStore((s) => s.saveCustomPreset);
  const applyCustomPreset = usePackagingStore((s) => s.applyCustomPreset);
  const deleteCustomPreset = usePackagingStore((s) => s.deleteCustomPreset);
  const resetFormatDefaults = usePackagingStore((s) => s.resetFormatDefaults);
  const authUser = useAuthStore((s) => s.user);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);

  const [activeFilter, setActiveFilter] = useState<FilterPill>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [newPresetName, setNewPresetName] = useState('');
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const activeFormat = useMemo(() => getPackagingFormat(formatId), [formatId]);
  const liveLayout = useMemo(
    () => activeFormat.computeLayout(dimensions),
    [activeFormat, dimensions]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCustomPresets = useMemo(() => {
    if (activeFilter !== 'Todos' && activeFilter !== 'Mis Presets') return [];
    if (!normalizedQuery) return customPresets;
    return customPresets.filter((p) => {
      const fmt = getPackagingFormat(p.formatId);
      const hay = `${p.name} ${fmt.name} ${fmt.shortName} ${p.dimensions.width}x${p.dimensions.height}x${p.dimensions.depth}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [customPresets, activeFilter, normalizedQuery]);

  const filteredCatalogPresets = useMemo(() => {
    if (activeFilter === 'Mis Presets') return [];
    return PACKAGING_PRESETS.filter((p) => {
      if (activeFilter !== 'Todos' && p.category !== activeFilter) return false;
      if (!normalizedQuery) return true;
      const fmt = getPackagingFormat(p.formatId);
      const hay = `${p.name} ${p.category} ${fmt.name} ${fmt.shortName} ${p.dimensions.width}x${p.dimensions.height}x${p.dimensions.depth}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [activeFilter, normalizedQuery]);

  const handleCreateAndSavePreset = () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    saveCustomPreset(trimmed);
    setNewPresetName('');
    setSavedToast(`"${trimmed}" guardado en Mis Presets`);
    window.setTimeout(() => setSavedToast(null), 2600);
  };

  return (
    <aside
      data-tour="left-panel"
      className={`flex h-full shrink-0 flex-col overflow-hidden border-r border-[var(--ui-border)] bg-[var(--ui-panel)] transition-[width,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        leftPanelCollapsed ? 'w-[44px]' : 'w-[280px]'
      }`}
    >
      {leftPanelCollapsed ? (
        /* Collapsed Minimalist Figma Icon Rail */
        <div className="flex h-full w-[44px] flex-col items-center justify-between py-2.5">
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLeftPanelCollapsed(false)}
              title="Expandir panel izquierdo (\\)"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[var(--ui-text-secondary)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>

            <div className="my-0.5 h-px w-5 bg-[var(--ui-border)]" />

            <button
              type="button"
              onClick={() => {
                setLeftTab('presets');
                setLeftPanelCollapsed(false);
              }}
              title="Presets"
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors ${
                leftTab === 'presets'
                  ? 'bg-[var(--ui-brand-tint)] text-[var(--ui-brand-ink)]'
                  : 'text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]'
              }`}
            >
              <Layers className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setLeftTab('create');
                setLeftPanelCollapsed(false);
              }}
              title="Crear propio"
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors ${
                leftTab === 'create'
                  ? 'bg-[var(--ui-brand-tint)] text-[var(--ui-brand-ink)]'
                  : 'text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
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
        <div className="flex h-full w-[280px] flex-col">
          {/* Tab Switcher: Presets vs Crear propio + Collapse */}
          <div className="flex h-11 shrink-0 items-center border-b border-[var(--ui-border)] pl-2.5 pr-2 gap-1">
            <button
              type="button"
              onClick={() => setLeftTab('presets')}
              className={`relative flex flex-1 cursor-pointer items-center justify-center gap-1.5 h-full text-[12.5px] font-medium transition-colors ${
                leftTab === 'presets'
                  ? 'text-[var(--ui-text)]'
                  : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
              }`}
            >
              <Layers
                className={`h-3.5 w-3.5 ${
                  leftTab === 'presets' ? 'text-[var(--ui-brand-ink)]' : ''
                }`}
              />
              <span>Presets</span>
              {leftTab === 'presets' && (
                <span className="absolute bottom-0 left-2 right-2 h-[2px] rounded-t bg-[var(--ui-brand-ink)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLeftTab('create')}
              className={`relative flex flex-1 cursor-pointer items-center justify-center gap-1.5 h-full text-[12.5px] font-medium transition-colors ${
                leftTab === 'create'
                  ? 'text-[var(--ui-text)]'
                  : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
              }`}
            >
              <SlidersHorizontal
                className={`h-3.5 w-3.5 ${
                  leftTab === 'create' ? 'text-[var(--ui-brand-ink)]' : ''
                }`}
              />
              <span>Crear propio</span>
              {leftTab === 'create' && (
                <span className="absolute bottom-0 left-2 right-2 h-[2px] rounded-t bg-[var(--ui-brand-ink)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLeftPanelCollapsed(true)}
              title="Minimizar panel (\\)"
              aria-label="Minimizar panel izquierdo"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>

          {/* Tab 1: Presets (Pure Library with Search + Category Pills) */}
          {leftTab === 'presets' ? (
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Spacious Search & Category Filter Header */}
              <div className="shrink-0 border-b border-[var(--ui-border)] p-3.5 pb-3">
                <div className="brand-focus mb-2.5 flex h-9 items-center gap-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] px-2.5 transition-all">
                  <Search className="h-3.5 w-3.5 shrink-0 text-[var(--ui-text-muted)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar troquel..."
                    className="w-full min-w-0 bg-transparent text-[12.5px] text-[var(--ui-text)] placeholder:text-[var(--ui-text-muted)] outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="cursor-pointer text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                      title="Limpiar búsqueda"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Category Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {FILTER_PILLS.map((pill) => {
                    const selected = activeFilter === pill;
                    const count =
                      pill === 'Mis Presets' ? customPresets.length : undefined;
                    return (
                      <button
                        key={pill}
                        type="button"
                        onClick={() => setActiveFilter(pill)}
                        className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                          selected
                            ? 'bg-[#00229E] text-white shadow-[0_2px_10px_rgba(0,34,158,0.25)]'
                            : 'border border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)] hover:border-[var(--ui-border-strong)] hover:text-[var(--ui-text)]'
                        }`}
                      >
                        {pill}
                        {typeof count === 'number' && count > 0
                          ? ` (${count})`
                          : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scrollable Preset List */}
              <div className="panel-scroll flex-1 overflow-y-auto p-3.5">
                <div className="flex flex-col gap-4">
                  {/* Mis Presets Section */}
                  {filteredCustomPresets.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ui-text-secondary)]">
                          <Bookmark className="h-3 w-3 text-[var(--ui-brand-ink)]" />
                          Mis Presets
                        </span>
                        <span className="text-[11px] text-[var(--ui-text-muted)] tabular-nums">
                          {filteredCustomPresets.length}
                        </span>
                      </div>

                      {filteredCustomPresets.map((preset) => {
                        const isActive = activePresetId === preset.id;
                        const fmt = getPackagingFormat(preset.formatId);

                        return (
                          <div
                            key={preset.id}
                            className={`group flex items-center gap-2.5 rounded-xl border p-2.5 transition-all ${
                              isActive
                                ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)]'
                                : 'border-[var(--ui-border)] bg-[var(--ui-card)] hover:border-[var(--ui-border-strong)] hover:bg-[var(--ui-surface)]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => applyCustomPreset(preset.id)}
                              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                            >
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)]">
                                <FormatSilhouetteIcon
                                  formatId={preset.formatId}
                                  active={isActive}
                                  size="sm"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <span className="block truncate text-[12.5px] font-medium text-[var(--ui-text)]">
                                  {preset.name}
                                </span>
                                <p className="mt-0.5 truncate text-[11px] text-[var(--ui-text-secondary)] tabular-nums">
                                  {fmt.shortName} · {preset.dimensions.width}×
                                  {preset.dimensions.height}×
                                  {preset.dimensions.depth} mm
                                </p>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteCustomPreset(preset.id)}
                              title="Eliminar preset propio"
                              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--ui-text-muted)] opacity-65 transition-colors hover:bg-[var(--ui-surface-hover)] hover:text-red-400 group-hover:opacity-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}

                      {!authUser && (
                        <div className="mt-1 flex items-start gap-2 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-input)] p-2.5 text-[11px] leading-snug text-[var(--ui-text-secondary)]">
                          <Cloud className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ui-brand-ink)]" />
                          <span>
                            Guardado en este navegador ·{' '}
                            <button
                              type="button"
                              onClick={openAuthModal}
                              className="cursor-pointer font-medium text-[var(--ui-text)] underline underline-offset-2 hover:text-[var(--ui-brand-ink)]"
                            >
                              Inicia sesión con Google
                            </button>{' '}
                            para sincronizar en la nube
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Empty state when filtering "Mis Presets" and none exist yet */}
                  {activeFilter === 'Mis Presets' &&
                    filteredCustomPresets.length === 0 && (
                      <div className="rounded-xl border border-dashed border-[var(--ui-border-strong)] bg-[var(--ui-card)] p-5 text-center">
                        <p className="text-[12.5px] font-medium text-[var(--ui-text)]">
                          Aún no tienes presets guardados
                        </p>
                        <p className="mt-1.5 text-[11.5px] text-[var(--ui-text-muted)]">
                          Crea uno desde la pestaña{' '}
                          <button
                            type="button"
                            onClick={() => setLeftTab('create')}
                            className="cursor-pointer font-medium text-[var(--ui-brand-ink)] underline underline-offset-2"
                          >
                            Crear propio
                          </button>
                          .
                        </p>
                      </div>
                    )}

                  {/* Curated Catalog Section */}
                  {filteredCatalogPresets.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ui-text-secondary)]">
                          {activeFilter === 'Todos' ? 'Catálogo' : activeFilter}
                        </span>
                        <span className="text-[11px] text-[var(--ui-text-muted)] tabular-nums">
                          {filteredCatalogPresets.length}
                        </span>
                      </div>

                      {filteredCatalogPresets.map((preset) => {
                        const isActive = activePresetId === preset.id;
                        const fmt = getPackagingFormat(preset.formatId);

                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyPreset(preset.id)}
                            className={`group flex w-full cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-left transition-all ${
                              isActive
                                ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)]'
                                : 'border-[var(--ui-border)] bg-[var(--ui-card)] hover:border-[var(--ui-border-strong)] hover:bg-[var(--ui-surface)]'
                            }`}
                          >
                            <div
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${
                                isActive
                                  ? 'border-[var(--ui-brand-border)] bg-[var(--ui-input)]'
                                  : 'border-[var(--ui-border)] bg-[var(--ui-input)]'
                              }`}
                            >
                              <FormatSilhouetteIcon
                                formatId={preset.formatId}
                                active={isActive}
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <span className="block truncate text-[12.5px] font-medium text-[var(--ui-text)]">
                                {preset.name}
                              </span>
                              <p className="mt-0.5 truncate text-[11px] text-[var(--ui-text-secondary)]">
                                {fmt.shortName}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[var(--ui-text-muted)] tabular-nums">
                                {preset.dimensions.width} ×{' '}
                                {preset.dimensions.height} ×{' '}
                                {preset.dimensions.depth} mm
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Empty Search Result */}
                  {activeFilter !== 'Mis Presets' &&
                    filteredCatalogPresets.length === 0 &&
                    filteredCustomPresets.length === 0 && (
                      <p className="py-8 text-center text-[12px] text-[var(--ui-text-muted)]">
                        Sin resultados para "{searchQuery}".
                      </p>
                    )}
                </div>
              </div>
            </div>
          ) : (
            /* Tab 2: Crear propio (Breathable Cards + Smooth Vertical Scroll) */
            <div className="panel-scroll flex-1 overflow-y-auto p-3.5">
              <div className="flex flex-col gap-3.5">
                {/* Card 1: Format Grid */}
                <section className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ui-text)]">
                      <Layers className="h-3.5 w-3.5 text-[var(--ui-text-secondary)]" />
                      Estructura base
                    </span>
                    <span className="text-[11px] text-[var(--ui-text-muted)] tabular-nums">
                      {PACKAGING_FORMATS.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {PACKAGING_FORMATS.map((fmt) => {
                      const selected = formatId === fmt.id;
                      return (
                        <button
                          key={fmt.id}
                          type="button"
                          title={fmt.shortDescription}
                          onClick={() => setFormat(fmt.id)}
                          className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border px-2 py-2.5 text-center transition-all ${
                            selected
                              ? 'brand-active-card border-[var(--ui-brand-border)] bg-[var(--ui-brand-tint)] text-[var(--ui-text)]'
                              : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)] hover:border-[var(--ui-border-strong)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]'
                          }`}
                        >
                          <FormatSilhouetteIcon
                            formatId={fmt.id}
                            active={selected}
                            size="sm"
                          />
                          <span className="w-full truncate text-[11px] font-medium leading-tight">
                            {fmt.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Card 2: Dimensions (W / H / D only — zero Thickness UI) */}
                <section className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ui-text)]">
                      <Ruler className="h-3.5 w-3.5 text-[var(--ui-text-secondary)]" />
                      Dimensiones
                    </span>
                    <button
                      type="button"
                      onClick={resetFormatDefaults}
                      title="Restablecer medidas base del formato"
                      className="flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Base</span>
                    </button>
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

                  <div className="mt-3 flex items-center justify-between rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] px-3 py-2 text-[11.5px] tabular-nums">
                    <span className="text-[var(--ui-text-secondary)]">Pliego total</span>
                    <span className="font-semibold text-[var(--ui-text)]">
                      {Math.round(liveLayout.boundingBox.width)} ×{' '}
                      {Math.round(liveLayout.boundingBox.height)} mm
                    </span>
                  </div>
                </section>

                {/* Card 3: Save Custom Preset (#00229E Primary Brand CTA) */}
                <section className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card)] p-3.5">
                  <label
                    htmlFor="custom-preset-name"
                    className="mb-2 block text-[12.5px] font-semibold text-[var(--ui-text)]"
                  >
                    Guardar como preset
                  </label>
                  <input
                    id="custom-preset-name"
                    type="text"
                    maxLength={42}
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCreateAndSavePreset();
                    }}
                    placeholder="Mi caja pizza especial"
                    className="brand-focus mb-2.5 h-9 w-full rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] px-3 text-[12.5px] text-[var(--ui-text)] placeholder:text-[var(--ui-text-muted)] outline-none transition-all"
                  />

                  <button
                    type="button"
                    onClick={handleCreateAndSavePreset}
                    disabled={!newPresetName.trim()}
                    className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#00229E] text-[12px] font-semibold text-white shadow-[0_2px_12px_rgba(0,34,158,0.28)] transition-all hover:bg-[#1236B8] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Crear y guardar preset</span>
                  </button>

                  {savedToast && (
                    <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-2 text-[11px] font-medium leading-snug text-emerald-500">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{savedToast}</span>
                    </div>
                  )}

                  {!authUser && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-input)] p-2.5 text-[11px] leading-snug text-[var(--ui-text-secondary)]">
                      <Cloud className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ui-brand-ink)]" />
                      <span>
                        Guardado en este navegador ·{' '}
                        <button
                          type="button"
                          onClick={openAuthModal}
                          className="cursor-pointer font-medium text-[var(--ui-text)] underline underline-offset-2 hover:text-[var(--ui-brand-ink)]"
                        >
                          Inicia sesión con Google
                        </button>{' '}
                        para sincronizar en la nube
                      </span>
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* Subtle Footer Hint */}
          <div className="flex h-9 shrink-0 items-center justify-between border-t border-[var(--ui-border)] px-3.5 text-[11px] text-[var(--ui-text-muted)]">
            <span>Arrastrar: orbitar</span>
            <span>Scroll: zoom</span>
          </div>
        </div>
      )}
    </aside>
  );
}
