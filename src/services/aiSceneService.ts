import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuthStore } from '../store/useAuthStore';
import type {
  PresentationAspectRatio,
  PresentationLightingId,
} from '../store/usePackagingStore';

export const USER_GEMINI_KEY_STORAGE = 'packstudio_user_gemini_key';
const DEFAULT_GEMINI_IMAGE_MODEL = 'gemini-2.5-flash-image';

const LIGHTING_INSTRUCTIONS: Record<PresentationLightingId, string> = {
  noon: 'Bright natural midday sunlight from a high sun angle (~65° elevation), crisp yet softly diffused contact shadows underneath the packaging, clean daylight color temperature (#FFFDF7), subtle cool blue sky ambient fill.',
  'golden-hour':
    'Warm cinematic golden-hour sunset light from a low raking angle (~17° elevation), rich warm amber-orange key light (#FF9E4F), long soft directional shadows stretching across the surface, subtle warm golden rim highlight grazing the packaging edges, cozy late-afternoon atmosphere.',
  morning:
    'Soft fresh morning natural daylight (~35° elevation, #F2F6FF), ultra-soft diffused shadows, airy clean editorial commercial photography atmosphere.',
  'studio-dramatic':
    'High-contrast sculptural studio editorial lighting with a directional key light, deep controlled shadows, subtle cool rim highlight separating the packaging silhouette from a refined moody background.',
};

/**
 * Shared master photographic prompt ensuring 100% preservation of packaging geometry,
 * logos, colors, and typography while integrating naturally into the requested scene.
 */
export function buildMasterPhotographicPrompt(params: {
  scenePrompt: string;
  lightingPreset: PresentationLightingId;
  aspectRatio?: PresentationAspectRatio;
}): string {
  const lightingDesc =
    LIGHTING_INSTRUCTIONS[params.lightingPreset] ?? LIGHTING_INSTRUCTIONS.noon;
  const framingNote =
    params.aspectRatio && params.aspectRatio !== 'free'
      ? `Compose the photograph cleanly for a ${params.aspectRatio} frame with balanced editorial breathing room around the product.`
      : 'Compose the photograph with balanced commercial product-photography framing and natural breathing room.';

  return [
    'You are a world-class commercial product photographer and studio retoucher.',
    'The attached transparent PNG shows an exact 3D packaging product already rendered at the desired camera perspective.',
    '',
    'CRITICAL PRESERVATION RULES (NON-NEGOTIABLE):',
    '- Preserve 100% intact the exact geometry, silhouette, proportions, folded seams, cardboard material texture, colors, artwork, logos, icons, and EVERY printed word/letter/number on the packaging.',
    '- Do NOT modify, distort, warp, redraw, invent, or misspell any text, logo, or graphic on the box.',
    '- Keep the packaging at the exact same camera angle and orientation shown in the input cutout.',
    '',
    `TARGET SCENE: ${params.scenePrompt.trim()}`,
    `LIGHTING DIRECTION & MOOD: ${lightingDesc}`,
    `COMPOSITION: ${framingNote}`,
    '',
    'INTEGRATION REQUIREMENTS:',
    '- Place the packaging resting physically and naturally on the surface (zero floating, grounded contact).',
    '- Render realistic soft contact ambient-occlusion shadows directly under the base edges and coherent directional cast shadows matching the lighting mood.',
    '- Add subtle natural surface bounce light onto the lower edges of the cardboard while keeping all printed branding crisp and true-to-color.',
    '- Use realistic shallow depth-of-field optical bokeh in the background like a real 85mm commercial lens photograph. Output ONLY the final photorealistic image without borders, watermarks, or extra text overlays.',
  ].join('\n');
}

export function getUserGeminiApiKey(): string {
  try {
    return (window.localStorage.getItem(USER_GEMINI_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveUserGeminiApiKey(key: string): void {
  const trimmed = key.trim();
  try {
    if (!trimmed) {
      window.localStorage.removeItem(USER_GEMINI_KEY_STORAGE);
    } else {
      window.localStorage.setItem(USER_GEMINI_KEY_STORAGE, trimmed);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearUserGeminiApiKey(): void {
  try {
    window.localStorage.removeItem(USER_GEMINI_KEY_STORAGE);
  } catch {
    // Ignore storage errors
  }
}

function translateGeminiError(status: number, rawMessage: string): string {
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    status === 401 ||
    status === 403
  ) {
    return 'Tu API Key de Google AI Studio no es válida o no tiene permisos para este modelo. Revísala en aistudio.google.com/apikey.';
  }

  if (
    status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return 'Se alcanzó el límite de cuota de tu API Key de Google AI Studio. Espera unos instantes o revisa tu cuota/facturación en Google AI Studio.';
  }

  if (
    status === 404 ||
    lower.includes('not found') ||
    lower.includes('is not supported')
  ) {
    return `El modelo ${DEFAULT_GEMINI_IMAGE_MODEL} no está disponible actualmente para tu clave o región (${rawMessage}).`;
  }

  if (lower.includes('safety') || lower.includes('prohibited')) {
    return 'Google bloqueó esta generación por filtros de seguridad. Intenta ajustar la descripción del escenario.';
  }

  return rawMessage
    ? `Error de Google Gemini: ${rawMessage}`
    : `No se pudo generar la imagen (HTTP ${status}).`;
}

export interface GenerateAiSceneRequest {
  imageBase64: string;
  scenePrompt: string;
  lightingPreset: PresentationLightingId;
  aspectRatio: PresentationAspectRatio;
}

export interface GenerateAiSceneResponse {
  imageDataUrl: string;
  mode: 'byok' | 'credits';
  remainingCredits?: number;
}

interface GeminiRestResponse {
  error?: { message?: string; status?: string; code?: number };
  candidates?: Array<{
    finishReason?: string;
    content?: {
      parts?: Array<{
        text?: string;
        inlineData?: { mimeType?: string; data?: string };
        inline_data?: { mime_type?: string; data?: string };
      }>;
    };
  }>;
}

/**
 * Hybrid AI Photoshoot Engine:
 * - If user saved their own Google AI Studio API Key in localStorage (BYOK),
 *   calls Google Gemini Image REST API directly from the browser ($0 platform cost).
 * - Otherwise invokes the Supabase Edge Function `generate-ai-scene` using the user's free credits.
 */
export async function generateAiScene(
  req: GenerateAiSceneRequest
): Promise<GenerateAiSceneResponse> {
  const cleanBase64 = req.imageBase64.replace(
    /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
    ''
  );
  const scenePrompt = req.scenePrompt.trim();
  if (!cleanBase64 || !scenePrompt) {
    throw new Error('Falta la captura 3D o la descripción del escenario.');
  }

  const userApiKey = getUserGeminiApiKey();

  // Mode A: Direct client-side BYOK (Google AI Studio API Key)
  if (userApiKey) {
    const masterPrompt = buildMasterPhotographicPrompt({
      scenePrompt,
      lightingPreset: req.lightingPreset,
      aspectRatio: req.aspectRatio,
    });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_GEMINI_IMAGE_MODEL}:generateContent?key=${encodeURIComponent(
      userApiKey
    )}`;

    let resp: Response;
    try {
      resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { text: masterPrompt },
                {
                  inlineData: {
                    mimeType: 'image/png',
                    data: cleanBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ['TEXT', 'IMAGE'],
          },
        }),
      });
    } catch {
      throw new Error(
        'Error de red al conectar con Google AI Studio. Verifica tu conexión e inténtalo nuevamente.'
      );
    }

    const json = (await resp.json().catch(() => null)) as GeminiRestResponse | null;

    if (!resp.ok) {
      const rawMsg = json?.error?.message || '';
      throw new Error(translateGeminiError(resp.status, rawMsg));
    }

    const parts = json?.candidates?.[0]?.content?.parts ?? [];
    const imagePart = parts.find(
      (p) => p.inlineData?.data || p.inline_data?.data
    );
    const outData = imagePart?.inlineData?.data || imagePart?.inline_data?.data;
    const outMime =
      imagePart?.inlineData?.mimeType ||
      imagePart?.inline_data?.mime_type ||
      'image/png';

    if (!outData) {
      const finishReason = json?.candidates?.[0]?.finishReason;
      if (finishReason === 'SAFETY') {
        throw new Error(
          'Google bloqueó esta imagen por filtros de seguridad. Intenta modificar ligeramente la descripción.'
        );
      }
      throw new Error(
        'Gemini no devolvió una imagen para este prompt. Intenta reformular la descripción del escenario.'
      );
    }

    return {
      imageDataUrl: `data:${outMime};base64,${outData}`,
      mode: 'byok',
    };
  }

  // Mode B: PackStudio Free Credits via Supabase Edge Function
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'El servicio en la nube no está configurado. Conecta tu propia API Key de Google AI Studio para generar ahora mismo.'
    );
  }

  const authUser = useAuthStore.getState().user;
  if (!authUser) {
    throw new Error(
      'Inicia sesión con Google para usar tus 3 créditos gratuitos, o conecta tu propia API Key de Google AI Studio.'
    );
  }

  const { data, error } = await supabase.functions.invoke('generate-ai-scene', {
    body: {
      imageBase64: cleanBase64,
      scenePrompt,
      lightingPreset: req.lightingPreset,
      aspectRatio: req.aspectRatio,
    },
  });

  if (error) {
    // Parse exact JSON error message & remainingCredits returned by the Edge Function
    let parsedError: { error?: string; remainingCredits?: number } | null =
      null;
    const maybeContext = (error as { context?: unknown }).context;
    if (maybeContext && typeof maybeContext === 'object' && 'json' in maybeContext) {
      try {
        parsedError = await (maybeContext as Response).clone().json();
      } catch {
        // Fallback to error.message below
      }
    }

    if (typeof parsedError?.remainingCredits === 'number') {
      useAuthStore.getState().setAiCredits(parsedError.remainingCredits);
    }

    throw new Error(
      parsedError?.error ||
        error.message ||
        'No se pudo conectar con la Edge Function de generación IA.'
    );
  }

  const payload = data as {
    imageDataUrl?: string;
    remainingCredits?: number;
    error?: string;
  } | null;

  if (payload?.error) {
    if (typeof payload.remainingCredits === 'number') {
      useAuthStore.getState().setAiCredits(payload.remainingCredits);
    }
    throw new Error(payload.error);
  }

  if (!payload?.imageDataUrl) {
    throw new Error('La Edge Function no devolvió ninguna imagen válida.');
  }

  if (typeof payload.remainingCredits === 'number') {
    useAuthStore.getState().setAiCredits(payload.remainingCredits);
  }

  return {
    imageDataUrl: payload.imageDataUrl,
    mode: 'credits',
    remainingCredits: payload.remainingCredits,
  };
}
