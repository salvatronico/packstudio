import { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Cloud,
  Grid3X3,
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
  MATERIAL_CONFIGS,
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
 * Crisp minimalist Figma-style vector silhouettes for all 8 registered packaging formats.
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
  const stroke = active ? '#0d99ff' : '#949494';
  const fillTop = active
    ? 'rgba(13, 153, 255, 0.18)'
    : 'rgba(255, 255, 255, 0.05)';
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
        <polygon points="5,15.5 18,21 18,26.5 5,21" fill={active ? 'rgba(13, 153, 255, 0.07)' : 'rgba(0,0,0,0.28)'} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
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

function ToggleSwitch({
  checked,
  onChange,
  label,
  icon,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left transition-colors hover:bg-[#2d2d2d]"
    >
      <span className="flex items-center gap-2 text-[11px] font-medium text-[#d4d4d4]">
        <span className="text-[#8a8a8a]">{icon}</span>
        {label}
      </span>
      <span
        className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#0d99ff]' : 'bg-[#3d3d3d]'
        }`}
      >
        <span
          className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
            checked ? 'translate-x-3.5' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  );
}

export function LeftPanel() {
  const leftTab = usePackagingStore((s) => s.leftTab);
  const leftPanelCollapsed = usePackagingStore((s) => s.leftPanelCollapsed);
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const activePresetId = usePackagingStore((s) => s.activePresetId);
  const customPresets = usePackagingStore((s) => s.customPresets);
  const showFloorGrid = usePackagingStore((s) => s.showFloorGrid);
  const showDimensionGuides = usePackagingStore((s) => s.showDimensionGuides);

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
  const setShowFloorGrid = usePackagingStore((s) => s.setShowFloorGrid);
  const setShowDimensionGuides = usePackagingStore(
    (s) => s.setShowDimensionGuides
  );
  const resetFormatDefaults = usePackagingStore((s) => s.resetFormatDefaults);
  const authUser = useAuthStore((s) => s.user);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);

  // Presets tab filter & search state
  const [activeFilter, setActiveFilter] = useState<FilterPill>('Todos');
  const [searchQuery, setSearchQuery] = useState('');

  // Crear propio save state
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
      const mat = MATERIAL_CONFIGS[p.material].label;
      const hay = `${p.name} ${p.category} ${fmt.name} ${fmt.shortName} ${mat} ${p.dimensions.width}x${p.dimensions.height}x${p.dimensions.depth}`.toLowerCase();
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
      className={`flex h-full shrink-0 flex-col overflow-hidden border-r border-[#383838] bg-[#252525] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        leftPanelCollapsed ? 'w-[44px]' : 'w-[240px]'
      }`}
    >
      {leftPanelCollapsed ? (
        /* Collapsed Minimalist Figma Icon Rail */
        <div className="flex h-full w-[44px] flex-col items-center py-2 gap-1.5">
          <button
            type="button"
            onClick={() => setLeftPanelCollapsed(false)}
            title="Expandir panel izquierdo (\\)"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#a1a1a1] transition-colors hover:bg-[#323236] hover:text-white"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>

          <div className="my-0.5 h-px w-5 bg-[#383838]" />

          <button
            type="button"
            onClick={() => {
              setLeftTab('presets');
              setLeftPanelCollapsed(false);
            }}
            title="Presets"
            className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
              leftTab === 'presets'
                ? 'bg-[#0d99ff]/15 text-[#0d99ff]'
                : 'text-[#9a9a9a] hover:bg-[#323236] hover:text-white'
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
            className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
              leftTab === 'create'
                ? 'bg-[#0d99ff]/15 text-[#0d99ff]'
                : 'text-[#9a9a9a] hover:bg-[#323236] hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="flex h-full w-[240px] flex-col">
          {/* Tab Switcher: Presets (Biblioteca) vs Crear propio (Constructor) + Collapse */}
          <div className="flex h-10 shrink-0 items-center border-b border-[#383838] pl-2 pr-1.5 gap-0.5">
            <button
              type="button"
              onClick={() => setLeftTab('presets')}
              className={`relative flex flex-1 items-center justify-center gap-1.5 h-full text-[11px] font-medium transition-colors ${
                leftTab === 'presets'
                  ? 'text-[#ffffff]'
                  : 'text-[#8e8e8e] hover:text-[#cccccc]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Presets</span>
              {leftTab === 'presets' && (
                <span className="absolute bottom-0 left-1.5 right-1.5 h-[2px] rounded-t bg-[#0d99ff]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLeftTab('create')}
              className={`relative flex flex-1 items-center justify-center gap-1.5 h-full text-[11px] font-medium transition-colors ${
                leftTab === 'create'
                  ? 'text-[#ffffff]'
                  : 'text-[#8e8e8e] hover:text-[#cccccc]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Crear propio</span>
              {leftTab === 'create' && (
                <span className="absolute bottom-0 left-1.5 right-1.5 h-[2px] rounded-t bg-[#0d99ff]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLeftPanelCollapsed(true)}
              title="Minimizar panel (\\)"
              aria-label="Minimizar panel izquierdo"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#8a8a8a] transition-colors hover:bg-[#323236] hover:text-white"
            >
              <PanelLeftClose className="h-3.5 w-3.5" />
            </button>
          </div>

      {/* Tab 1: Presets (Pure Library with Search + Category Pills) */}
      {leftTab === 'presets' ? (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Compact Search & Category Filter Header */}
          <div className="shrink-0 border-b border-[#323232] p-2.5 pb-2">
            {/* Search Box */}
            <div className="mb-2 flex h-7 items-center gap-1.5 rounded-[5px] border border-[#383838] bg-[#1e1e1e] px-2 focus-within:border-[#0d99ff]">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#767676]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar troquel..."
                className="w-full min-w-0 bg-transparent text-[11px] text-[#ececec] placeholder:text-[#6e6e6e] outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-[#767676] hover:text-[#ececec]"
                  title="Limpiar búsqueda"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-1">
              {FILTER_PILLS.map((pill) => {
                const selected = activeFilter === pill;
                const count =
                  pill === 'Mis Presets' ? customPresets.length : undefined;
                return (
                  <button
                    key={pill}
                    type="button"
                    onClick={() => setActiveFilter(pill)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ${
                      selected
                        ? 'bg-[#0d99ff] text-white'
                        : 'bg-[#1e1e1e] text-[#9a9a9a] border border-[#343434] hover:border-[#4b4b4b] hover:text-[#e5e5e5]'
                    }`}
                  >
                    {pill}
                    {typeof count === 'number' && count > 0 ? ` (${count})` : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Preset List */}
          <div className="panel-scroll flex-1 overflow-y-auto p-2.5">
            <div className="flex flex-col gap-3">
              {/* Mis Presets Section */}
              {filteredCustomPresets.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#8a8a8a]">
                      <Bookmark className="h-2.5 w-2.5 text-[#0d99ff]" />
                      Mis Presets
                    </span>
                    <span className="text-[10px] text-[#6e6e6e] tabular-nums">
                      {filteredCustomPresets.length}
                    </span>
                  </div>

                  {filteredCustomPresets.map((preset) => {
                    const isActive = activePresetId === preset.id;
                    const fmt = getPackagingFormat(preset.formatId);
                    const matSwatch = MATERIAL_CONFIGS[preset.material].swatchHex;

                    return (
                      <div
                        key={preset.id}
                        className={`group flex items-center gap-2 rounded-lg border p-2 transition-all ${
                          isActive
                            ? 'border-[#0d99ff]/80 bg-[#0d99ff]/10'
                            : 'border-[#333333] bg-[#2a2a2a]/60 hover:border-[#454545] hover:bg-[#2f2f2f]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => applyCustomPreset(preset.id)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#363636] bg-[#1e1e1e]">
                            <FormatSilhouetteIcon
                              formatId={preset.formatId}
                              active={isActive}
                              size="sm"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-[11px] font-medium text-[#ececec]">
                                {preset.name}
                              </span>
                              <span
                                className="h-2 w-2 shrink-0 rounded-full border border-white/20"
                                style={{ backgroundColor: matSwatch }}
                              />
                            </div>
                            <p className="truncate text-[10px] text-[#8a8a8a] tabular-nums">
                              {fmt.shortName} · {preset.dimensions.width}×
                              {preset.dimensions.height}×{preset.dimensions.depth}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCustomPreset(preset.id)}
                          title="Eliminar preset propio"
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#6f6f6f] opacity-60 transition-colors hover:bg-[#3a3a3a] hover:text-red-400 group-hover:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}

                  {!authUser && (
                    <div className="mt-1 flex items-start gap-1.5 rounded-md border border-[#34343a] bg-[#1e1e22]/90 px-2 py-1.5 text-[10px] leading-snug text-[#8e8e98]">
                      <Cloud className="mt-0.5 h-3 w-3 shrink-0 text-[#0d99ff]" />
                      <span>
                        Guardado en este navegador ·{' '}
                        <button
                          type="button"
                          onClick={openAuthModal}
                          className="cursor-pointer font-medium text-[#5cb8ff] underline-offset-2 hover:underline"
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
                  <div className="rounded-lg border border-dashed border-[#3a3a3a] bg-[#1e1e1e]/60 p-4 text-center">
                    <p className="text-[11px] font-medium text-[#b8b8b8]">
                      Aún no tienes presets guardados
                    </p>
                    <p className="mt-1 text-[10px] text-[#7a7a7a]">
                      Crea uno desde la pestaña{' '}
                      <button
                        type="button"
                        onClick={() => setLeftTab('create')}
                        className="font-medium text-[#0d99ff] hover:underline"
                      >
                        Crear propio
                      </button>
                      .
                    </p>
                  </div>
                )}

              {/* Curated Catalog Section */}
              {filteredCatalogPresets.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7a7a7a]">
                      {activeFilter === 'Todos' ? 'Catálogo' : activeFilter}
                    </span>
                    <span className="text-[10px] text-[#6e6e6e] tabular-nums">
                      {filteredCatalogPresets.length}
                    </span>
                  </div>

                  {filteredCatalogPresets.map((preset) => {
                    const isActive = activePresetId === preset.id;
                    const fmt = getPackagingFormat(preset.formatId);
                    const matCfg = MATERIAL_CONFIGS[preset.material];

                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.id)}
                        className={`group flex w-full items-center gap-2.5 rounded-lg border p-2 text-left transition-all ${
                          isActive
                            ? 'border-[#0d99ff]/80 bg-[#0d99ff]/10'
                            : 'border-[#333333] bg-[#2a2a2a]/60 hover:border-[#454545] hover:bg-[#2f2f2f]'
                        }`}
                      >
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border ${
                            isActive
                              ? 'border-[#0d99ff]/35 bg-[#1e1e1e]'
                              : 'border-[#363636] bg-[#1e1e1e]'
                          }`}
                        >
                          <FormatSilhouetteIcon
                            formatId={preset.formatId}
                            active={isActive}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`truncate text-[11px] font-medium ${
                                isActive ? 'text-white' : 'text-[#e5e5e5]'
                              }`}
                            >
                              {preset.name}
                            </span>
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                              style={{ backgroundColor: matCfg.swatchHex }}
                              title={`${matCfg.label} · ${preset.finish === 'satin' ? 'Satinado' : 'Mate'}`}
                            />
                          </div>
                          <p className="truncate text-[10px] text-[#8a8a8a]">
                            {fmt.shortName} ·{' '}
                            {matCfg.label
                              .replace('Cartulina ', '')
                              .replace('Cartón ', '')}{' '}
                            {preset.finish === 'satin' ? 'Satin.' : 'Mate'}
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#787878] tabular-nums">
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
                  <p className="py-6 text-center text-[11px] text-[#7a7a7a]">
                    Sin resultados para "{searchQuery}".
                  </p>
                )}
            </div>
          </div>
        </div>
      ) : (
        /* Tab 2: Crear propio (Constructor + Save to Mis Presets) */
        <div className="panel-scroll flex-1 overflow-y-auto p-2.5">
          <div className="flex flex-col gap-3.5">
            {/* 1. Compact 2-Column Visual Grid of All Registered Formats */}
            <section>
              <div className="mb-2 flex items-center justify-between px-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8a8a8a]">
                  Estructura base
                </span>
                <span className="text-[10px] text-[#6e6e6e] tabular-nums">
                  {PACKAGING_FORMATS.length} formatos
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {PACKAGING_FORMATS.map((fmt) => {
                  const selected = formatId === fmt.id;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      title={fmt.shortDescription}
                      onClick={() => setFormat(fmt.id)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-center transition-all ${
                        selected
                          ? 'border-[#0d99ff]/85 bg-[#0d99ff]/12 text-white'
                          : 'border-[#333333] bg-[#1e1e1e]/80 text-[#cccccc] hover:border-[#4b4b4b] hover:bg-[#2a2a2a]'
                      }`}
                    >
                      <FormatSilhouetteIcon
                        formatId={fmt.id}
                        active={selected}
                        size="sm"
                      />
                      <span className="w-full truncate text-[10px] font-medium leading-tight">
                        {fmt.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Scrubbable Custom Dimensions */}
            <section className="border-t border-[#333333] pt-3">
              <div className="mb-2 flex items-center justify-between px-0.5">
                <span className="text-[11px] font-semibold text-[#ececec]">
                  Dimensiones
                </span>
                <button
                  type="button"
                  onClick={resetFormatDefaults}
                  title="Restablecer medidas base del formato"
                  className="flex items-center gap-1 text-[10px] text-[#7c7c7c] transition-colors hover:text-[#ececec]"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  <span>Base</span>
                </button>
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
            </section>

            {/* 3. Live Technical Print Summary */}
            <section className="rounded-lg border border-[#353535] bg-[#1e1e1e] p-2.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8a8a8a]">
                  Pliego en vivo
                </span>
                <span className="text-[10px] text-[#787878] tabular-nums">
                  {liveLayout.panelList.length} piezas
                </span>
              </div>

              <div className="flex flex-col gap-1 text-[11px] tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-[#8a8a8a]">Armado</span>
                  <span className="font-medium text-[#e5e5e5]">
                    {dimensions.width}×{dimensions.height}×{dimensions.depth} mm
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8a8a8a]">Pliego total</span>
                  <span className="font-semibold text-[#0d99ff]">
                    {Math.round(liveLayout.boundingBox.width)}×
                    {Math.round(liveLayout.boundingBox.height)} mm
                  </span>
                </div>
              </div>
            </section>

            {/* 4. Save Custom Preset Block */}
            <section className="border-t border-[#333333] pt-3">
              <label
                htmlFor="custom-preset-name"
                className="mb-1.5 block text-[11px] font-semibold text-[#ececec]"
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
                className="mb-2 h-7 w-full rounded-[5px] border border-[#383838] bg-[#1e1e1e] px-2 text-[11px] text-[#ececec] placeholder:text-[#666666] outline-none focus:border-[#0d99ff]"
              />

              <button
                type="button"
                onClick={handleCreateAndSavePreset}
                disabled={!newPresetName.trim()}
                className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-[#0d99ff] text-[11px] font-semibold text-white shadow-xs transition-colors hover:bg-[#0088ee] active:bg-[#0077d4] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Crear y guardar preset</span>
              </button>

              {savedToast && (
                <div className="mt-2 flex items-start gap-1.5 rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2 py-1.5 text-[10px] font-medium leading-snug text-emerald-300">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{savedToast}</span>
                </div>
              )}

              {!authUser && (
                <div className="mt-2.5 flex items-start gap-1.5 rounded-md border border-[#34343a] bg-[#1e1e22]/90 px-2 py-1.5 text-[10px] leading-snug text-[#8e8e98]">
                  <Cloud className="mt-0.5 h-3 w-3 shrink-0 text-[#0d99ff]" />
                  <span>
                    Guardado en este navegador ·{' '}
                    <button
                      type="button"
                      onClick={openAuthModal}
                      className="cursor-pointer font-medium text-[#5cb8ff] underline-offset-2 hover:underline"
                    >
                      Inicia sesión con Google
                    </button>{' '}
                    para sincronizar en la nube
                  </span>
                </div>
              )}
            </section>

            {/* Viewport Guides */}
            <section className="border-t border-[#333333] pt-2.5">
              <div className="flex flex-col gap-0.5">
                <ToggleSwitch
                  checked={showDimensionGuides}
                  onChange={setShowDimensionGuides}
                  label="Cotas en el suelo"
                  icon={<Ruler className="h-3.5 w-3.5" />}
                />
                <ToggleSwitch
                  checked={showFloorGrid}
                  onChange={setShowFloorGrid}
                  label="Rejilla de referencia"
                  icon={<Grid3X3 className="h-3.5 w-3.5" />}
                />
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Subtle Footer Hint */}
      <div className="flex h-8 shrink-0 items-center justify-between border-t border-[#383838] px-3 text-[10px] text-[#767676]">
        <span>Arrastrar: orbitar</span>
        <span>Scroll: zoom</span>
      </div>
        </div>
      )}
    </aside>
  );
}
