import { create } from 'zustand';
import {
  clampDimensionForFormat,
  clampDimensionsForFormat,
  getPackagingFormat,
} from '../packaging/registry';
import type {
  PackagingDimensions,
  PackagingFormatId,
  PresetCategory,
} from '../packaging/types';

export type { PackagingDimensions, PackagingFormatId, PresetCategory };
export type MaterialType = 'white-cardboard' | 'kraft' | 'black-cardboard';
export type FinishType = 'matte' | 'satin';
export type InkMode = 'opaque' | 'direct';
export type UiTheme = 'dark' | 'light';
export type ViewMode = '3d' | 'dieline';
export type LeftPanelTab = 'presets' | 'create';
export type CameraPreset = 'iso' | 'front' | 'back' | 'side' | 'top';
export type AppScreen = 'home' | 'transitioning' | 'studio' | 'presentation';
export type TransitionDirection = 'to-studio' | 'to-home';
export type PresentationHdriPreset =
  | 'park'
  | 'city'
  | 'sunset'
  | 'lobby'
  | 'forest'
  | 'studio';
export type PresentationSurfaceId =
  | 'wood-oak'
  | 'wood-walnut'
  | 'concrete-raw'
  | 'travertine'
  | 'terrazzo'
  | 'studio-matte';
export type PresentationPropId =
  | 'duplicate-box'
  | 'arch-blocks'
  | 'botanical-plant'
  | 'coffee-cup'
  | 'frosted-bottle'
  | 'natural-stones';
export type PresentationPropsLayout = 'classic' | 'editorial' | 'minimal';
export type PresentationLightingId =
  | 'noon'
  | 'golden-hour'
  | 'morning'
  | 'studio-dramatic';
export type PresentationAspectRatio = 'free' | '16:9' | '4:5' | '1:1' | '9:16';
export type PresentationPanelTab = 'scene' | 'props' | 'lighting' | 'prompt';
export type PromptLanguage = 'en' | 'es';
export type PromptStyle = 'commercial' | 'editorial' | 'raw';

export interface UploadedTexture {
  url: string;
  name: string;
  kind: 'raster' | 'svg' | 'sample';
  svgText?: string;
}

export interface PackagingPreset {
  id: string;
  name: string;
  formatId: PackagingFormatId;
  category: PresetCategory;
  dimensions: PackagingDimensions;
  material: MaterialType;
  finish: FinishType;
}

export interface CustomPreset {
  id: string;
  name: string;
  formatId: PackagingFormatId;
  dimensions: PackagingDimensions;
  material: MaterialType;
  finish: FinishType;
  inkMode?: InkMode;
  createdAt: number;
}

export const PACKAGING_PRESETS: PackagingPreset[] = [
  // Retail
  {
    id: 'estuche-perfume',
    name: 'Estuche Perfume',
    formatId: 'tuck-end',
    category: 'Retail',
    dimensions: { width: 55, height: 130, depth: 55, thickness: 0.6 },
    material: 'white-cardboard',
    finish: 'matte',
  },
  {
    id: 'estuche-cosmetica',
    name: 'Estuche Cosmética',
    formatId: 'tuck-end',
    category: 'Retail',
    dimensions: { width: 80, height: 150, depth: 40, thickness: 0.6 },
    material: 'black-cardboard',
    finish: 'satin',
  },
  {
    id: 'sleeve-jabon-alimentos',
    name: 'Faja para Jabón / Alimentos',
    formatId: 'sleeve',
    category: 'Retail',
    dimensions: { width: 90, height: 35, depth: 110, thickness: 0.5 },
    material: 'kraft',
    finish: 'matte',
  },
  {
    id: 'sleeve-editorial',
    name: 'Funda Editorial / Caja',
    formatId: 'sleeve',
    category: 'Retail',
    dimensions: { width: 160, height: 40, depth: 210, thickness: 0.55 },
    material: 'white-cardboard',
    finish: 'satin',
  },
  // E-commerce
  {
    id: 'mailer-ecommerce-sm',
    name: 'Caja E-commerce Pequeña',
    formatId: 'mailer-box',
    category: 'E-commerce',
    dimensions: { width: 200, height: 70, depth: 150, thickness: 1.5 },
    material: 'kraft',
    finish: 'matte',
  },
  {
    id: 'mailer-unboxing-ropa',
    name: 'Caja Unboxing Ropa',
    formatId: 'mailer-box',
    category: 'E-commerce',
    dimensions: { width: 300, height: 90, depth: 220, thickness: 1.6 },
    material: 'white-cardboard',
    finish: 'matte',
  },
  // Gastronomía
  {
    id: 'gastro-porcion-pizza',
    name: 'Porción de Pizza',
    formatId: 'wedge-box',
    category: 'Gastronomía',
    dimensions: { width: 160, height: 40, depth: 210, thickness: 0.9 },
    material: 'kraft',
    finish: 'matte',
  },
  {
    id: 'gastro-pizza-octogonal',
    name: 'Pizza Circular Grande',
    formatId: 'pizza-octagonal',
    category: 'Gastronomía',
    dimensions: { width: 350, height: 45, depth: 350, thickness: 1.5 },
    material: 'kraft',
    finish: 'matte',
  },
  {
    id: 'gastro-pizza-cuadrada',
    name: 'Pizza Cuadrada Grande',
    formatId: 'pizza-square',
    category: 'Gastronomía',
    dimensions: { width: 320, height: 45, depth: 320, thickness: 1.5 },
    material: 'white-cardboard',
    finish: 'matte',
  },
  {
    id: 'gastro-porcion-torta',
    name: 'Porción de Torta / Pastelería',
    formatId: 'wedge-box',
    category: 'Gastronomía',
    dimensions: { width: 115, height: 95, depth: 150, thickness: 0.65 },
    material: 'white-cardboard',
    finish: 'satin',
  },
  {
    id: 'gastro-hamburguesa',
    name: 'Caja Hamburguesa',
    formatId: 'burger-box',
    category: 'Gastronomía',
    dimensions: { width: 125, height: 95, depth: 125, thickness: 0.85 },
    material: 'kraft',
    finish: 'matte',
  },
  {
    id: 'gastro-sandwich',
    name: 'Caja Sándwich Triangular',
    formatId: 'sandwich-box',
    category: 'Gastronomía',
    dimensions: { width: 75, height: 125, depth: 125, thickness: 0.65 },
    material: 'kraft',
    finish: 'matte',
  },
  {
    id: 'gastro-lonchera-pasteleria',
    name: 'Caja Lonchera / Pastelería',
    formatId: 'gable-box',
    category: 'Gastronomía',
    dimensions: { width: 160, height: 110, depth: 100, thickness: 0.75 },
    material: 'white-cardboard',
    finish: 'matte',
  },
  {
    id: 'retail-regalo-asa',
    name: 'Caja Regalo con Asa',
    formatId: 'gable-box',
    category: 'Retail',
    dimensions: { width: 140, height: 120, depth: 90, thickness: 0.8 },
    material: 'black-cardboard',
    finish: 'satin',
  },
  // Café & Bar
  {
    id: 'cafe-posavasos-redondo',
    name: 'Posavasos Redondo Bar/Café',
    formatId: 'coaster-round',
    category: 'Café & Bar',
    dimensions: { width: 95, height: 2, depth: 95, thickness: 2.0 },
    material: 'kraft',
    finish: 'matte',
  },
  {
    id: 'cafe-posavasos-cuadrado',
    name: 'Posavasos de Café Cuadrado',
    formatId: 'coaster-square',
    category: 'Café & Bar',
    dimensions: { width: 90, height: 2, depth: 90, thickness: 2.0 },
    material: 'white-cardboard',
    finish: 'matte',
  },
  {
    id: 'cafe-faja-vaso-12oz',
    name: 'Faja para Vaso de Café 12oz',
    formatId: 'coffee-sleeve',
    category: 'Café & Bar',
    dimensions: { width: 82, height: 62, depth: 70, thickness: 0.75 },
    material: 'kraft',
    finish: 'matte',
  },
];

export interface StudioBgSwatch {
  id: string;
  label: string;
  hex: string;
}

export const STUDIO_BG_SWATCHES: StudioBgSwatch[] = [
  { id: 'studio-pearl', label: 'Estudio Blanco', hex: '#eceef2' },
  { id: 'warm-paper', label: 'Perla cálida', hex: '#eae6df' },
  { id: 'neutral-mist', label: 'Gris estudio', hex: '#d4d7de' },
  { id: 'slate', label: 'Gris oscuro', hex: '#2b2c30' },
  { id: 'graphite', label: 'Grafito', hex: '#1a1a1c' },
];

export interface MaterialConfig {
  id: MaterialType;
  label: string;
  shortDesc: string;
  swatchHex: string;
  colorHex: string;
  edgeHex: string;
  baseRoughness: number;
  satinRoughness: number;
  clearcoatSatin: number;
  grainIntensity: number;
}

export const MATERIAL_CONFIGS: Record<MaterialType, MaterialConfig> = {
  'white-cardboard': {
    id: 'white-cardboard',
    label: 'Cartulina Blanca',
    shortDesc: '350 g/m² · Fibra virgen',
    swatchHex: '#f5f4f0',
    colorHex: '#f8f7f3',
    edgeHex: '#e2ddd3',
    baseRoughness: 0.9,
    satinRoughness: 0.58,
    clearcoatSatin: 0,
    grainIntensity: 0.032,
  },
  kraft: {
    id: 'kraft',
    label: 'Cartón Kraft',
    shortDesc: 'Natural reciclado · Fibra vista',
    swatchHex: '#c8a47c',
    colorHex: '#cba880',
    edgeHex: '#a7835c',
    baseRoughness: 0.9,
    satinRoughness: 0.58,
    clearcoatSatin: 0,
    grainIntensity: 0.105,
  },
  'black-cardboard': {
    id: 'black-cardboard',
    label: 'Cartulina Negra',
    shortDesc: '380 g/m² · Teñida en masa',
    swatchHex: '#232427',
    colorHex: '#25262a',
    edgeHex: '#353538',
    baseRoughness: 0.9,
    satinRoughness: 0.58,
    clearcoatSatin: 0,
    grainIntensity: 0.048,
  },
};

const CUSTOM_PRESETS_STORAGE_KEY = 'packstudio:custom-presets:v1';
const UI_THEME_STORAGE_KEY = 'packstudio:ui-theme:v1';
export const ONBOARDING_STORAGE_KEY = 'packstudio_onboarding_completed';

function readStoredUiTheme(): UiTheme {
  try {
    const val = window.localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Ignore storage restrictions
  }
  return 'dark';
}

function writeStoredUiTheme(theme: UiTheme) {
  try {
    window.localStorage.setItem(UI_THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage restrictions
  }
}

export interface HistorySnapshot {
  formatId: PackagingFormatId;
  dimensions: PackagingDimensions;
  activePresetId: string | null;
  finish: FinishType;
  studioBg: string;
  uploadedTexture: UploadedTexture | null;
}

const MAX_HISTORY_STEPS = 50;
const HISTORY_COALESCE_MS = 400;
let lastHistoryCoalesceKey: string | null = null;
let lastHistoryCoalesceAt = 0;

function resetHistoryCoalesce() {
  lastHistoryCoalesceKey = null;
  lastHistoryCoalesceAt = 0;
}

function captureSnapshot(state: {
  formatId: PackagingFormatId;
  dimensions: PackagingDimensions;
  activePresetId: string | null;
  finish: FinishType;
  studioBg: string;
  uploadedTexture: UploadedTexture | null;
}): HistorySnapshot {
  return {
    formatId: state.formatId,
    dimensions: { ...state.dimensions },
    activePresetId: state.activePresetId,
    finish: state.finish,
    studioBg: state.studioBg,
    uploadedTexture: state.uploadedTexture,
  };
}

function pushHistory(
  state: PackagingState,
  coalesceKey?: string
): Pick<PackagingState, 'historyPast' | 'historyFuture'> {
  const now = Date.now();
  if (
    coalesceKey &&
    lastHistoryCoalesceKey === coalesceKey &&
    now - lastHistoryCoalesceAt < HISTORY_COALESCE_MS &&
    state.historyPast.length > 0
  ) {
    lastHistoryCoalesceAt = now;
    return {
      historyPast: state.historyPast,
      historyFuture: [],
    };
  }
  lastHistoryCoalesceKey = coalesceKey ?? null;
  lastHistoryCoalesceAt = coalesceKey ? now : 0;
  const nextPast = [...state.historyPast, captureSnapshot(state)].slice(
    -MAX_HISTORY_STEPS
  );
  return {
    historyPast: nextPast,
    historyFuture: [],
  };
}

function hasCompletedOnboarding(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function markOnboardingCompleted() {
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export interface CloudUserPreferences {
  uiTheme?: UiTheme;
  studioBg?: string;
  showFloorGrid?: boolean;
  showDimensionGuides?: boolean;
  lastFormatId?: PackagingFormatId;
  lastDimensions?: PackagingDimensions;
  onboardingCompleted?: boolean;
}

export function readLocalCustomPresets(): CustomPreset[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomPreset =>
        item &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.formatId === 'string' &&
        item.dimensions &&
        typeof item.dimensions.width === 'number'
    );
  } catch {
    return [];
  }
}

export function writeLocalCustomPresets(presets: CustomPreset[]) {
  try {
    window.localStorage.setItem(
      CUSTOM_PRESETS_STORAGE_KEY,
      JSON.stringify(presets)
    );
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function clearLocalCustomPresets() {
  try {
    window.localStorage.removeItem(CUSTOM_PRESETS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

// Optional cloud sync hooks registered by useAuthStore to avoid circular imports
interface CloudPresetBridge {
  isAuthenticated: () => boolean;
  onCreatePreset: (preset: CustomPreset) => void;
  onDeletePreset: (presetId: string) => void;
}

let cloudPresetBridge: CloudPresetBridge | null = null;

export function registerCloudPresetBridge(bridge: CloudPresetBridge | null) {
  cloudPresetBridge = bridge;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

let activeFoldRafId: number | null = null;
let activeScreenTimerId: number | null = null;

function cancelActiveFoldAnimation() {
  if (activeFoldRafId !== null) {
    window.cancelAnimationFrame(activeFoldRafId);
    activeFoldRafId = null;
  }
}

function cancelActiveScreenTimer() {
  if (activeScreenTimerId !== null) {
    window.clearTimeout(activeScreenTimerId);
    activeScreenTimerId = null;
  }
}

interface PackagingState {
  appScreen: AppScreen;
  transitionDirection: TransitionDirection;
  formatId: PackagingFormatId;
  dimensions: PackagingDimensions;
  activePresetId: string | null;
  customPresets: CustomPreset[];
  viewMode: ViewMode;
  foldProgress: number; // 0 (Troquel Plano) -> 1 (3D Armado)
  isAnimatingFold: boolean;
  material: MaterialType;
  finish: FinishType;
  inkMode: InkMode;
  showUvGuide: boolean;
  studioBg: string;
  uploadedTexture: UploadedTexture | null;

  // UI & Viewport helpers
  uiTheme: UiTheme;
  historyPast: HistorySnapshot[];
  historyFuture: HistorySnapshot[];
  leftTab: LeftPanelTab;
  leftPanelCollapsed: boolean;
  rightPanelCollapsed: boolean;
  showFloorGrid: boolean;
  showDimensionGuides: boolean;
  isExportingPng: boolean;
  onboardingActive: boolean;
  onboardingStep: number;
  cameraRequest: { preset: CameraPreset; nonce: number } | null;

  // Presentation Mode state (360° HDRI, PBR Surfaces, Parametric 3D Props, DSLR Lens & Lighting)
  presentationHdri: PresentationHdriPreset;
  presentationSurface: PresentationSurfaceId;
  presentationBokeh: number; // 0.05..0.85
  presentationEnvRotation: number; // 0..360 deg
  presentationBgIntensity: number; // 0.3..1.8
  presentationExposure: number; // 0.6..1.5
  presentationFocalLength: number; // 28..85 mm
  presentationLighting: PresentationLightingId;
  presentationSunAngle: number; // 0..360 deg
  presentationLightIntensity: number; // 0.4..1.8
  presentationEnvShadows: boolean;
  presentationProps: Record<PresentationPropId, boolean>;
  presentationPropsLayout: PresentationPropsLayout;
  presentationPropsSpacing: number; // 0.5..2.0
  presentationAspect: PresentationAspectRatio;
  presentationPanelTab: PresentationPanelTab;
  presentationPanelCollapsed: boolean;
  promptLanguage: PromptLanguage;
  promptStyle: PromptStyle;
  promptStrictFidelity: boolean;
  prePresentationFoldState: { foldProgress: number; viewMode: ViewMode } | null;

  // Actions
  enterStudio: () => void;
  jumpToStudioDirect: () => void;
  returnToHome: () => void;
  enterPresentation: () => void;
  exitPresentation: () => void;
  setPresentationHdri: (hdri: PresentationHdriPreset) => void;
  setPresentationSurface: (surface: PresentationSurfaceId) => void;
  setPresentationBokeh: (blur: number) => void;
  setPresentationEnvRotation: (deg: number) => void;
  setPresentationBgIntensity: (val: number) => void;
  setPresentationExposure: (val: number) => void;
  setPresentationFocalLength: (mm: number) => void;
  setPresentationLighting: (lighting: PresentationLightingId) => void;
  setPresentationSunAngle: (angle: number) => void;
  setPresentationLightIntensity: (intensity: number) => void;
  setPresentationEnvShadows: (enabled: boolean) => void;
  togglePresentationProp: (propId: PresentationPropId) => void;
  setPresentationPropsLayout: (layout: PresentationPropsLayout) => void;
  setPresentationPropsSpacing: (spacing: number) => void;
  setPresentationAspect: (aspect: PresentationAspectRatio) => void;
  setPresentationPanelTab: (tab: PresentationPanelTab) => void;
  setPresentationPanelCollapsed: (collapsed: boolean) => void;
  setPromptLanguage: (lang: PromptLanguage) => void;
  setPromptStyle: (style: PromptStyle) => void;
  setPromptStrictFidelity: (strict: boolean) => void;
  setFormat: (formatId: PackagingFormatId) => void;
  setDimension: (key: keyof PackagingDimensions, value: number) => void;
  setDimensions: (dims: Partial<PackagingDimensions>, autoFrame?: boolean) => void;
  applyPreset: (presetId: string) => void;
  saveCustomPreset: (name: string) => void;
  applyCustomPreset: (presetId: string) => void;
  deleteCustomPreset: (presetId: string) => void;
  setCustomPresetsFromCloud: (presets: CustomPreset[]) => void;
  replaceCustomPresetId: (tempId: string, realId: string) => void;
  applyCloudPreferences: (prefs: CloudUserPreferences) => void;
  setViewMode: (mode: ViewMode) => void;
  animateToViewMode: (mode: ViewMode, durationMs?: number) => void;
  setFoldProgress: (progress: number) => void;
  setMaterial: (material: MaterialType) => void;
  setFinish: (finish: FinishType) => void;
  setInkMode: (inkMode: InkMode) => void;
  setShowUvGuide: (show: boolean) => void;
  setStudioBg: (hex: string) => void;
  setUiTheme: (theme: UiTheme) => void;
  toggleUiTheme: () => void;
  undo: () => void;
  redo: () => void;
  setUploadedTexture: (texture: UploadedTexture | null) => void;
  loadArtworkFile: (file: File) => Promise<void>;
  loadSampleArtwork: () => void;
  setLeftTab: (tab: LeftPanelTab) => void;
  setLeftPanelCollapsed: (collapsed: boolean) => void;
  setRightPanelCollapsed: (collapsed: boolean) => void;
  toggleBothPanels: () => void;
  setShowFloorGrid: (show: boolean) => void;
  setShowDimensionGuides: (show: boolean) => void;
  toggleGridAndCallouts: () => void;
  setIsExportingPng: (exporting: boolean) => void;
  startOnboarding: () => void;
  setOnboardingStep: (step: number) => void;
  completeOnboarding: () => void;
  requestCameraPreset: (preset: CameraPreset) => void;
  resetFormatDefaults: () => void;
  resetScene: () => void;
}

const initialPreset = PACKAGING_PRESETS[0];

export const usePackagingStore = create<PackagingState>((set, get) => ({
  appScreen: 'home',
  transitionDirection: 'to-studio',
  formatId: initialPreset.formatId,
  dimensions: { ...initialPreset.dimensions },
  activePresetId: initialPreset.id,
  customPresets: readLocalCustomPresets(),
  viewMode: '3d',
  foldProgress: 1,
  isAnimatingFold: false,
  material: initialPreset.material,
  finish: initialPreset.finish,
  inkMode: 'opaque',
  showUvGuide: false,
  studioBg: '#eceef2',
  uploadedTexture: null,

  uiTheme: readStoredUiTheme(),
  historyPast: [],
  historyFuture: [],
  leftTab: 'presets',
  leftPanelCollapsed: false,
  rightPanelCollapsed: false,
  showFloorGrid: true,
  showDimensionGuides: true,
  isExportingPng: false,
  onboardingActive: false,
  onboardingStep: 0,
  cameraRequest: null,

  presentationHdri: 'park',
  presentationSurface: 'wood-oak',
  presentationBokeh: 0.08,
  presentationEnvRotation: 25,
  presentationBgIntensity: 1.0,
  presentationExposure: 1.02,
  presentationFocalLength: 68,
  presentationLighting: 'golden-hour',
  presentationSunAngle: 38,
  presentationLightIntensity: 1.05,
  presentationEnvShadows: false,
  presentationProps: {
    'duplicate-box': false,
    'arch-blocks': false,
    'botanical-plant': false,
    'coffee-cup': false,
    'frosted-bottle': false,
    'natural-stones': false,
  },
  presentationPropsLayout: 'editorial',
  presentationPropsSpacing: 1.0,
  presentationAspect: 'free',
  presentationPanelTab: 'scene',
  presentationPanelCollapsed: false,
  promptLanguage: 'en',
  promptStyle: 'commercial',
  promptStrictFidelity: true,
  prePresentationFoldState: null,

  enterStudio: () => {
    const state = get();
    if (state.appScreen === 'studio') return;
    if (
      state.appScreen === 'transitioning' &&
      state.transitionDirection === 'to-studio'
    ) {
      return;
    }
    cancelActiveScreenTimer();
    set((s) => ({
      appScreen: 'transitioning',
      transitionDirection: 'to-studio',
      cameraRequest: {
        preset: s.viewMode === 'dieline' ? 'top' : 'iso',
        nonce: (s.cameraRequest?.nonce ?? 0) + 1,
      },
    }));
    activeScreenTimerId = window.setTimeout(() => {
      activeScreenTimerId = null;
      const shouldRunTour = !hasCompletedOnboarding();
      set({
        appScreen: 'studio',
        ...(shouldRunTour
          ? { onboardingActive: true, onboardingStep: 0 }
          : {}),
      });
    }, 800);
  },

  jumpToStudioDirect: () => {
    cancelActiveScreenTimer();
    const shouldRunTour = !hasCompletedOnboarding();
    set((s) => ({
      appScreen: 'studio',
      transitionDirection: 'to-studio',
      ...(shouldRunTour ? { onboardingActive: true, onboardingStep: 0 } : {}),
      cameraRequest: {
        preset: s.viewMode === 'dieline' ? 'top' : 'iso',
        nonce: (s.cameraRequest?.nonce ?? 0) + 1,
      },
    }));
  },

  returnToHome: () => {
    const state = get();
    if (state.appScreen === 'home') return;
    if (
      state.appScreen === 'transitioning' &&
      state.transitionDirection === 'to-home'
    ) {
      return;
    }
    cancelActiveScreenTimer();
    set({
      appScreen: 'transitioning',
      transitionDirection: 'to-home',
      onboardingActive: false,
    });
    activeScreenTimerId = window.setTimeout(() => {
      activeScreenTimerId = null;
      set({ appScreen: 'home' });
    }, 620);
  },

  enterPresentation: () => {
    const state = get();
    if (state.appScreen === 'presentation') return;
    cancelActiveScreenTimer();
    const savedFold = {
      foldProgress: state.foldProgress,
      viewMode: state.viewMode,
    };
    set({
      appScreen: 'presentation',
      onboardingActive: false,
      prePresentationFoldState: savedFold,
    });
    // Smoothly fold to 100% assembled 3D packaging and frame editorial 3/4 view
    get().animateToViewMode('3d', 750);
  },

  exitPresentation: () => {
    const state = get();
    if (state.appScreen !== 'presentation') return;
    cancelActiveFoldAnimation();
    const prev = state.prePresentationFoldState;
    const nextViewMode = prev?.viewMode ?? '3d';
    const nextFold = prev?.foldProgress ?? 1;
    set((s) => ({
      appScreen: 'studio',
      viewMode: nextViewMode,
      foldProgress: nextFold,
      isAnimatingFold: false,
      prePresentationFoldState: null,
      cameraRequest: {
        preset: nextViewMode === 'dieline' ? 'top' : 'iso',
        nonce: (s.cameraRequest?.nonce ?? 0) + 1,
      },
    }));
  },

  setPresentationHdri: (presentationHdri) => set({ presentationHdri }),
  setPresentationSurface: (presentationSurface) => set({ presentationSurface }),
  setPresentationBokeh: (blur) =>
    set({ presentationBokeh: Math.min(0.65, Math.max(0, blur)) }),
  setPresentationEnvRotation: (deg) =>
    set({ presentationEnvRotation: ((deg % 360) + 360) % 360 }),
  setPresentationBgIntensity: (val) =>
    set({ presentationBgIntensity: Math.min(1.8, Math.max(0.3, val)) }),
  setPresentationExposure: (val) =>
    set({ presentationExposure: Math.min(1.5, Math.max(0.6, val)) }),
  setPresentationFocalLength: (mm) =>
    set({ presentationFocalLength: Math.min(85, Math.max(28, mm)) }),
  setPresentationLighting: (presentationLighting) =>
    set({ presentationLighting }),
  setPresentationSunAngle: (angle) =>
    set({ presentationSunAngle: ((angle % 360) + 360) % 360 }),
  setPresentationLightIntensity: (intensity) =>
    set({
      presentationLightIntensity: Math.min(1.8, Math.max(0.4, intensity)),
    }),
  setPresentationEnvShadows: (presentationEnvShadows) =>
    set({ presentationEnvShadows }),
  togglePresentationProp: (propId) =>
    set((state) => ({
      presentationProps: {
        ...state.presentationProps,
        [propId]: !state.presentationProps[propId],
      },
    })),
  setPresentationPropsLayout: (presentationPropsLayout) =>
    set({ presentationPropsLayout }),
  setPresentationPropsSpacing: (spacing) =>
    set({ presentationPropsSpacing: Math.min(2.0, Math.max(0.5, spacing)) }),
  setPresentationAspect: (presentationAspect) => set({ presentationAspect }),
  setPresentationPanelTab: (presentationPanelTab) => set({ presentationPanelTab }),
  setPresentationPanelCollapsed: (presentationPanelCollapsed) =>
    set({ presentationPanelCollapsed }),
  setPromptLanguage: (promptLanguage) => set({ promptLanguage }),
  setPromptStyle: (promptStyle) => set({ promptStyle }),
  setPromptStrictFidelity: (promptStrictFidelity) =>
    set({ promptStrictFidelity }),

  setFormat: (formatId) => {
    const fmt = getPackagingFormat(formatId);
    set((state) => {
      if (state.formatId === formatId) return state;
      return {
        ...pushHistory(state),
        formatId,
        dimensions: { ...fmt.defaultDimensions },
        activePresetId: null,
        cameraRequest: {
          preset: state.viewMode === 'dieline' ? 'top' : 'iso',
          nonce: (state.cameraRequest?.nonce ?? 0) + 1,
        },
      };
    });
  },

  setDimension: (key, value) =>
    set((state) => {
      const clamped = clampDimensionForFormat(state.formatId, key, value);
      if (state.dimensions[key] === clamped) return state;
      return {
        ...pushHistory(state, `dim:${key}`),
        dimensions: {
          ...state.dimensions,
          [key]: clamped,
        },
        activePresetId: null,
      };
    }),

  setDimensions: (dims, autoFrame = false) =>
    set((state) => {
      const next = { ...state.dimensions };
      let changed = false;
      (Object.keys(dims) as Array<keyof PackagingDimensions>).forEach((k) => {
        const val = dims[k];
        if (typeof val === 'number') {
          const clamped = clampDimensionForFormat(state.formatId, k, val);
          if (next[k] !== clamped) {
            next[k] = clamped;
            changed = true;
          }
        }
      });
      if (!changed) return state;
      return {
        ...pushHistory(state, 'dims:batch'),
        dimensions: next,
        activePresetId: null,
        cameraRequest: autoFrame
          ? {
              preset: state.viewMode === 'dieline' ? 'top' : 'iso',
              nonce: (state.cameraRequest?.nonce ?? 0) + 1,
            }
          : state.cameraRequest,
      };
    }),

  applyPreset: (presetId) => {
    const preset = PACKAGING_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    set((state) => ({
      ...pushHistory(state),
      formatId: preset.formatId,
      dimensions: clampDimensionsForFormat(preset.formatId, preset.dimensions),
      material: 'white-cardboard',
      finish: preset.finish,
      activePresetId: preset.id,
      cameraRequest: {
        preset: state.viewMode === 'dieline' ? 'top' : 'iso',
        nonce: (state.cameraRequest?.nonce ?? 0) + 1,
      },
    }));
  },

  saveCustomPreset: (rawName) => {
    const name = rawName.trim();
    if (!name) return;
    const state = get();
    const entry: CustomPreset = {
      id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      formatId: state.formatId,
      dimensions: { ...state.dimensions },
      material: 'white-cardboard',
      finish: state.finish,
      inkMode: 'opaque',
      createdAt: Date.now(),
    };
    const next = [entry, ...state.customPresets];
    if (cloudPresetBridge?.isAuthenticated()) {
      set({
        customPresets: next,
        activePresetId: entry.id,
      });
      cloudPresetBridge.onCreatePreset(entry);
    } else {
      writeLocalCustomPresets(next);
      set({
        customPresets: next,
        activePresetId: entry.id,
      });
    }
  },

  applyCustomPreset: (presetId) => {
    const preset = get().customPresets.find((p) => p.id === presetId);
    if (!preset) return;
    set((state) => ({
      ...pushHistory(state),
      formatId: preset.formatId,
      dimensions: clampDimensionsForFormat(preset.formatId, preset.dimensions),
      material: 'white-cardboard',
      finish: preset.finish,
      inkMode: 'opaque',
      activePresetId: preset.id,
      cameraRequest: {
        preset: state.viewMode === 'dieline' ? 'top' : 'iso',
        nonce: (state.cameraRequest?.nonce ?? 0) + 1,
      },
    }));
  },

  deleteCustomPreset: (presetId) =>
    set((state) => {
      const next = state.customPresets.filter((p) => p.id !== presetId);
      if (cloudPresetBridge?.isAuthenticated()) {
        cloudPresetBridge.onDeletePreset(presetId);
      } else {
        writeLocalCustomPresets(next);
      }
      return {
        customPresets: next,
        activePresetId:
          state.activePresetId === presetId ? null : state.activePresetId,
      };
    }),

  setCustomPresetsFromCloud: (presets) =>
    set((state) => ({
      customPresets: presets,
      activePresetId:
        state.activePresetId &&
        !PACKAGING_PRESETS.some((p) => p.id === state.activePresetId) &&
        !presets.some((p) => p.id === state.activePresetId)
          ? null
          : state.activePresetId,
    })),

  replaceCustomPresetId: (tempId, realId) =>
    set((state) => ({
      customPresets: state.customPresets.map((p) =>
        p.id === tempId ? { ...p, id: realId } : p
      ),
      activePresetId:
        state.activePresetId === tempId ? realId : state.activePresetId,
    })),

  applyCloudPreferences: (prefs) =>
    set((state) => {
      const next: Partial<PackagingState> = {};
      if (prefs.uiTheme === 'dark' || prefs.uiTheme === 'light') {
        writeStoredUiTheme(prefs.uiTheme);
        next.uiTheme = prefs.uiTheme;
      }
      if (typeof prefs.studioBg === 'string' && /^#[0-9a-fA-F]{6}$/.test(prefs.studioBg)) {
        next.studioBg = prefs.studioBg;
      }
      if (typeof prefs.showFloorGrid === 'boolean') {
        next.showFloorGrid = prefs.showFloorGrid;
      }
      if (typeof prefs.showDimensionGuides === 'boolean') {
        next.showDimensionGuides = prefs.showDimensionGuides;
      }
      if (prefs.lastFormatId) {
        const fmt = getPackagingFormat(prefs.lastFormatId);
        next.formatId = fmt.id;
        if (prefs.lastDimensions) {
          next.dimensions = clampDimensionsForFormat(fmt.id, prefs.lastDimensions);
        } else {
          next.dimensions = { ...fmt.defaultDimensions };
        }
        next.activePresetId = null;
        next.cameraRequest = {
          preset: state.viewMode === 'dieline' ? 'top' : 'iso',
          nonce: (state.cameraRequest?.nonce ?? 0) + 1,
        };
      }
      if (prefs.onboardingCompleted === true) {
        markOnboardingCompleted();
        next.onboardingActive = false;
      }
      return next;
    }),

  setViewMode: (mode) => {
    cancelActiveFoldAnimation();
    set({
      viewMode: mode,
      foldProgress: mode === '3d' ? 1 : 0,
      isAnimatingFold: false,
    });
  },

  animateToViewMode: (mode, durationMs = 1200) => {
    cancelActiveFoldAnimation();
    const target = mode === '3d' ? 1 : 0;
    const start = get().foldProgress;
    const delta = Math.abs(target - start);

    set((state) => ({
      viewMode: mode,
      cameraRequest: {
        preset: mode === 'dieline' ? 'top' : 'iso',
        nonce: (state.cameraRequest?.nonce ?? 0) + 1,
      },
    }));

    if (delta < 0.001) {
      set({ foldProgress: target, isAnimatingFold: false });
      return;
    }

    const effectiveDuration = Math.max(320, delta * durationMs);
    const startTime = performance.now();
    set({ isAnimatingFold: true });

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / effectiveDuration);
      const eased = easeInOutCubic(t);
      const nextVal = start + (target - start) * eased;

      if (t < 1) {
        set({ foldProgress: nextVal });
        activeFoldRafId = window.requestAnimationFrame(tick);
      } else {
        activeFoldRafId = null;
        set({
          foldProgress: target,
          viewMode: mode,
          isAnimatingFold: false,
        });
      }
    };

    activeFoldRafId = window.requestAnimationFrame(tick);
  },

  setFoldProgress: (progress) => {
    cancelActiveFoldAnimation();
    const clamped = Math.min(1, Math.max(0, progress));
    set({
      foldProgress: clamped,
      viewMode: clamped < 0.05 ? 'dieline' : '3d',
      isAnimatingFold: false,
    });
  },

  setMaterial: (material) => set({ material }),
  setFinish: (finish) =>
    set((state) => {
      if (state.finish === finish) return state;
      return {
        ...pushHistory(state),
        finish,
      };
    }),
  setInkMode: () => set({ inkMode: 'opaque' }),
  setShowUvGuide: (showUvGuide) => set({ showUvGuide }),
  setStudioBg: (studioBg) =>
    set((state) => {
      if (state.studioBg.toLowerCase() === studioBg.toLowerCase()) return state;
      return {
        ...pushHistory(state, 'studioBg'),
        studioBg,
      };
    }),

  setUiTheme: (uiTheme) => {
    writeStoredUiTheme(uiTheme);
    set({ uiTheme });
  },

  toggleUiTheme: () => {
    const next: UiTheme = get().uiTheme === 'dark' ? 'light' : 'dark';
    writeStoredUiTheme(next);
    set({ uiTheme: next });
  },

  undo: () =>
    set((state) => {
      if (state.historyPast.length === 0) return state;
      resetHistoryCoalesce();
      const previous = state.historyPast[state.historyPast.length - 1];
      const nextPast = state.historyPast.slice(0, -1);
      const nextFuture = [captureSnapshot(state), ...state.historyFuture].slice(
        0,
        MAX_HISTORY_STEPS
      );
      const formatChanged = previous.formatId !== state.formatId;
      return {
        formatId: previous.formatId,
        dimensions: { ...previous.dimensions },
        activePresetId: previous.activePresetId,
        finish: previous.finish,
        studioBg: previous.studioBg,
        uploadedTexture: previous.uploadedTexture,
        showUvGuide: previous.uploadedTexture ? false : state.showUvGuide,
        historyPast: nextPast,
        historyFuture: nextFuture,
        cameraRequest: formatChanged
          ? {
              preset: state.viewMode === 'dieline' ? 'top' : 'iso',
              nonce: (state.cameraRequest?.nonce ?? 0) + 1,
            }
          : state.cameraRequest,
      };
    }),

  redo: () =>
    set((state) => {
      if (state.historyFuture.length === 0) return state;
      resetHistoryCoalesce();
      const nextSnap = state.historyFuture[0];
      const nextFuture = state.historyFuture.slice(1);
      const nextPast = [...state.historyPast, captureSnapshot(state)].slice(
        -MAX_HISTORY_STEPS
      );
      const formatChanged = nextSnap.formatId !== state.formatId;
      return {
        formatId: nextSnap.formatId,
        dimensions: { ...nextSnap.dimensions },
        activePresetId: nextSnap.activePresetId,
        finish: nextSnap.finish,
        studioBg: nextSnap.studioBg,
        uploadedTexture: nextSnap.uploadedTexture,
        showUvGuide: nextSnap.uploadedTexture ? false : state.showUvGuide,
        historyPast: nextPast,
        historyFuture: nextFuture,
        cameraRequest: formatChanged
          ? {
              preset: state.viewMode === 'dieline' ? 'top' : 'iso',
              nonce: (state.cameraRequest?.nonce ?? 0) + 1,
            }
          : state.cameraRequest,
      };
    }),

  setUploadedTexture: (texture) =>
    set((state) => {
      if (state.uploadedTexture === texture) return state;
      return {
        ...pushHistory(state),
        uploadedTexture: texture,
        showUvGuide: texture ? false : state.showUvGuide,
      };
    }),

  loadArtworkFile: async (file) => {
    const lowerName = file.name.toLowerCase();
    const isSvg =
      file.type === 'image/svg+xml' || lowerName.endsWith('.svg');

    const url = URL.createObjectURL(file);
    let svgText: string | undefined;
    if (isSvg) {
      svgText = await file.text();
    }

    get().setUploadedTexture({
      url,
      name: file.name,
      kind: isSvg ? 'svg' : 'raster',
      svgText,
    });
  },

  loadSampleArtwork: () => {
    get().setUploadedTexture({
      url: 'sample://atelier-verde',
      name: 'Atelier Verde (Ejemplo)',
      kind: 'sample',
    });
  },

  setLeftTab: (leftTab) => set({ leftTab }),
  setLeftPanelCollapsed: (leftPanelCollapsed) => set({ leftPanelCollapsed }),
  setRightPanelCollapsed: (rightPanelCollapsed) => set({ rightPanelCollapsed }),
  toggleBothPanels: () =>
    set((state) => {
      const bothCollapsed =
        state.leftPanelCollapsed && state.rightPanelCollapsed;
      return {
        leftPanelCollapsed: !bothCollapsed,
        rightPanelCollapsed: !bothCollapsed,
      };
    }),
  setShowFloorGrid: (showFloorGrid) => set({ showFloorGrid }),
  setShowDimensionGuides: (showDimensionGuides) => set({ showDimensionGuides }),
  toggleGridAndCallouts: () =>
    set((state) => {
      const anyActive = state.showFloorGrid || state.showDimensionGuides;
      return {
        showFloorGrid: !anyActive,
        showDimensionGuides: !anyActive,
      };
    }),
  setIsExportingPng: (isExportingPng) => set({ isExportingPng }),
  startOnboarding: () => set({ onboardingActive: true, onboardingStep: 0 }),
  setOnboardingStep: (step) =>
    set({ onboardingStep: Math.max(0, Math.min(6, step)) }),
  completeOnboarding: () => {
    markOnboardingCompleted();
    set({ onboardingActive: false });
  },

  requestCameraPreset: (preset) =>
    set((state) => ({
      cameraRequest: {
        preset,
        nonce: (state.cameraRequest?.nonce ?? 0) + 1,
      },
    })),

  resetFormatDefaults: () =>
    set((state) => {
      const fmt = getPackagingFormat(state.formatId);
      return {
        ...pushHistory(state),
        dimensions: { ...fmt.defaultDimensions },
        activePresetId: null,
        cameraRequest: {
          preset: state.viewMode === 'dieline' ? 'top' : 'iso',
          nonce: (state.cameraRequest?.nonce ?? 0) + 1,
        },
      };
    }),

  resetScene: () => {
    cancelActiveFoldAnimation();
    set((state) => ({
      ...pushHistory(state),
      formatId: initialPreset.formatId,
      dimensions: { ...initialPreset.dimensions },
      activePresetId: initialPreset.id,
      viewMode: '3d',
      foldProgress: 1,
      isAnimatingFold: false,
      material: initialPreset.material,
      finish: initialPreset.finish,
      inkMode: 'opaque',
      showUvGuide: false,
      studioBg: '#eceef2',
      uploadedTexture: null,
      cameraRequest: {
        preset: 'iso',
        nonce: (state.cameraRequest?.nonce ?? 0) + 1,
      },
    }));
  },
}));
