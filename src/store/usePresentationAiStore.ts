import { create } from 'zustand';
import {
  clearUserGeminiApiKey,
  generateAiScene,
  getUserGeminiApiKey,
  saveUserGeminiApiKey,
} from '../services/aiSceneService';
import {
  captureProductCutout,
  type ProductCutoutResult,
} from '../utils/studioCaptureBridge';
import type {
  PresentationAspectRatio,
  PresentationLightingId,
} from './usePackagingStore';

export interface AiPhotoHistoryItem {
  id: string;
  imageDataUrl: string;
  prompt: string;
  lighting: PresentationLightingId;
  aspect: PresentationAspectRatio;
  mode: 'byok' | 'credits';
  createdAt: number;
}

interface PresentationAiState {
  userApiKey: string;
  viewMode: '3d' | 'ai';
  isGenerating: boolean;
  error: string | null;
  lastCutout: ProductCutoutResult | null;
  history: AiPhotoHistoryItem[];
  activePhotoId: string | null;

  setUserApiKey: (key: string) => void;
  clearUserApiKey: () => void;
  setViewMode: (mode: '3d' | 'ai') => void;
  selectPhoto: (id: string) => void;
  clearError: () => void;
  generatePhoto: (params: {
    scenePrompt: string;
    lightingPreset: PresentationLightingId;
    aspectRatio: PresentationAspectRatio;
  }) => Promise<void>;
}

export const usePresentationAiStore = create<PresentationAiState>((set, get) => ({
  userApiKey: typeof window !== 'undefined' ? getUserGeminiApiKey() : '',
  viewMode: '3d',
  isGenerating: false,
  error: null,
  lastCutout: null,
  history: [],
  activePhotoId: null,

  setUserApiKey: (rawKey) => {
    const trimmed = rawKey.trim();
    saveUserGeminiApiKey(trimmed);
    set({ userApiKey: trimmed, error: null });
  },

  clearUserApiKey: () => {
    clearUserGeminiApiKey();
    set({ userApiKey: '', error: null });
  },

  setViewMode: (viewMode) => set({ viewMode }),

  selectPhoto: (id) => set({ activePhotoId: id, viewMode: 'ai' }),

  clearError: () => set({ error: null }),

  generatePhoto: async ({ scenePrompt, lightingPreset, aspectRatio }) => {
    if (get().isGenerating) return;
    set({ isGenerating: true, error: null });

    try {
      // 1. Capture transparent pre-lit HD cutout of the 3D packaging at its current angle
      const cutout = await captureProductCutout({
        scale: 2,
        aspect: aspectRatio,
      });

      if (!cutout || !cutout.base64) {
        throw new Error(
          'No se pudo capturar el recorte 3D del packaging. Inténtalo de nuevo.'
        );
      }

      set({ lastCutout: cutout });

      // 2. Call Hybrid AI Engine (BYOK direct Gemini REST or Supabase Edge Function)
      const res = await generateAiScene({
        imageBase64: cutout.base64,
        scenePrompt,
        lightingPreset,
        aspectRatio,
      });

      const entry: AiPhotoHistoryItem = {
        id: `ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        imageDataUrl: res.imageDataUrl,
        prompt: scenePrompt,
        lighting: lightingPreset,
        aspect: aspectRatio,
        mode: res.mode,
        createdAt: Date.now(),
      };

      set((s) => ({
        history: [entry, ...s.history].slice(0, 12),
        activePhotoId: entry.id,
        viewMode: 'ai',
        isGenerating: false,
        error: null,
      }));
    } catch (err) {
      set({
        isGenerating: false,
        error:
          err instanceof Error
            ? err.message
            : 'No se pudo generar la foto con IA.',
      });
    }
  },
}));
