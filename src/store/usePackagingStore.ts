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
export type ViewMode = '3d' | 'dieline';
export type LeftPanelTab = 'presets' | 'create';
export type CameraPreset = 'iso' | 'front' | 'back' | 'side' | 'top';
export type AppScreen = 'home' | 'transitioning' | 'studio';
export type TransitionDirection = 'to-studio' | 'to-home';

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

function readCustomPresets(): CustomPreset[] {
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

function writeCustomPresets(presets: CustomPreset[]) {
  try {
    window.localStorage.setItem(
      CUSTOM_PRESETS_STORAGE_KEY,
      JSON.stringify(presets)
    );
  } catch {
    // Ignore storage quota errors in restricted environments
  }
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
  leftTab: LeftPanelTab;
  showFloorGrid: boolean;
  showDimensionGuides: boolean;
  cameraRequest: { preset: CameraPreset; nonce: number } | null;

  // Actions
  enterStudio: () => void;
  returnToHome: () => void;
  setFormat: (formatId: PackagingFormatId) => void;
  setDimension: (key: keyof PackagingDimensions, value: number) => void;
  setDimensions: (dims: Partial<PackagingDimensions>, autoFrame?: boolean) => void;
  applyPreset: (presetId: string) => void;
  saveCustomPreset: (name: string) => void;
  applyCustomPreset: (presetId: string) => void;
  deleteCustomPreset: (presetId: string) => void;
  setViewMode: (mode: ViewMode) => void;
  animateToViewMode: (mode: ViewMode, durationMs?: number) => void;
  setFoldProgress: (progress: number) => void;
  setMaterial: (material: MaterialType) => void;
  setFinish: (finish: FinishType) => void;
  setInkMode: (inkMode: InkMode) => void;
  setShowUvGuide: (show: boolean) => void;
  setStudioBg: (hex: string) => void;
  setUploadedTexture: (texture: UploadedTexture | null) => void;
  loadArtworkFile: (file: File) => Promise<void>;
  loadSampleArtwork: () => void;
  setLeftTab: (tab: LeftPanelTab) => void;
  setShowFloorGrid: (show: boolean) => void;
  setShowDimensionGuides: (show: boolean) => void;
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
  customPresets: readCustomPresets(),
  viewMode: '3d',
  foldProgress: 1,
  isAnimatingFold: false,
  material: initialPreset.material,
  finish: initialPreset.finish,
  inkMode: 'opaque',
  showUvGuide: false,
  studioBg: '#eceef2',
  uploadedTexture: null,

  leftTab: 'presets',
  showFloorGrid: false,
  showDimensionGuides: true,
  cameraRequest: null,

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
      set({ appScreen: 'studio' });
    }, 800);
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
    });
    activeScreenTimerId = window.setTimeout(() => {
      activeScreenTimerId = null;
      set({ appScreen: 'home' });
    }, 620);
  },

  setFormat: (formatId) => {
    const fmt = getPackagingFormat(formatId);
    set((state) => ({
      formatId,
      dimensions: { ...fmt.defaultDimensions },
      activePresetId: null,
      cameraRequest: {
        preset: state.viewMode === 'dieline' ? 'top' : 'iso',
        nonce: (state.cameraRequest?.nonce ?? 0) + 1,
      },
    }));
  },

  setDimension: (key, value) =>
    set((state) => ({
      dimensions: {
        ...state.dimensions,
        [key]: clampDimensionForFormat(state.formatId, key, value),
      },
      activePresetId: null,
    })),

  setDimensions: (dims, autoFrame = false) =>
    set((state) => {
      const next = { ...state.dimensions };
      (Object.keys(dims) as Array<keyof PackagingDimensions>).forEach((k) => {
        const val = dims[k];
        if (typeof val === 'number') {
          next[k] = clampDimensionForFormat(state.formatId, k, val);
        }
      });
      return {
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
      formatId: preset.formatId,
      dimensions: clampDimensionsForFormat(preset.formatId, preset.dimensions),
      material: preset.material,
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
      id: `custom-${Date.now().toString(36)}`,
      name,
      formatId: state.formatId,
      dimensions: { ...state.dimensions },
      material: state.material,
      finish: state.finish,
      createdAt: Date.now(),
    };
    const next = [entry, ...state.customPresets];
    writeCustomPresets(next);
    set({
      customPresets: next,
      activePresetId: entry.id,
    });
  },

  applyCustomPreset: (presetId) => {
    const preset = get().customPresets.find((p) => p.id === presetId);
    if (!preset) return;
    set((state) => ({
      formatId: preset.formatId,
      dimensions: clampDimensionsForFormat(preset.formatId, preset.dimensions),
      material: preset.material,
      finish: preset.finish,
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
      writeCustomPresets(next);
      return {
        customPresets: next,
        activePresetId:
          state.activePresetId === presetId ? null : state.activePresetId,
      };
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
  setFinish: (finish) => set({ finish }),
  setInkMode: (inkMode) => set({ inkMode }),
  setShowUvGuide: (showUvGuide) => set({ showUvGuide }),
  setStudioBg: (studioBg) => set({ studioBg }),

  setUploadedTexture: (texture) =>
    set((state) => {
      if (state.uploadedTexture?.url.startsWith('blob:')) {
        URL.revokeObjectURL(state.uploadedTexture.url);
      }
      return {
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
  setShowFloorGrid: (showFloorGrid) => set({ showFloorGrid }),
  setShowDimensionGuides: (showDimensionGuides) => set({ showDimensionGuides }),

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
    set((state) => {
      if (state.uploadedTexture?.url.startsWith('blob:')) {
        URL.revokeObjectURL(state.uploadedTexture.url);
      }
      return {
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
      };
    });
  },
}));
