import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type LightingPreset = 'noon' | 'golden-hour' | 'morning' | 'studio-dramatic';

const LIGHTING_INSTRUCTIONS: Record<LightingPreset, string> = {
  noon: 'Bright natural midday sunlight from a high sun angle (~65° elevation), crisp yet softly diffused contact shadows underneath the packaging, clean daylight color temperature (#FFFDF7), subtle cool blue sky ambient fill.',
  'golden-hour':
    'Warm cinematic golden-hour sunset light from a low raking angle (~17° elevation), rich warm amber-orange key light (#FF9E4F), long soft directional shadows stretching across the surface, subtle warm golden rim highlight grazing the packaging edges, cozy late-afternoon atmosphere.',
  morning:
    'Soft fresh morning natural daylight (~35° elevation, #F2F6FF), ultra-soft diffused shadows, airy clean editorial commercial photography atmosphere.',
  'studio-dramatic':
    'High-contrast sculptural studio editorial lighting with a directional key light, deep controlled shadows, subtle cool rim highlight separating the packaging silhouette from a refined moody background.',
};

function buildMasterPhotographicPrompt(params: {
  scenePrompt: string;
  lightingPreset: LightingPreset;
  aspectRatio?: string;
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

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido.' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey =
      Deno.env.get('SUPABASE_ANON_KEY') ||
      Deno.env.get('SUPABASE_PUBLISHABLE_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse(
        { error: 'Configuración incompleta de Supabase en la Edge Function.' },
        500
      );
    }

    // 1. Verify authenticated user from Authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse(
        { error: 'Debes iniciar sesión para usar los créditos gratuitos.' },
        401
      );
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse(
        { error: 'Sesión inválida o expirada. Inicia sesión nuevamente.' },
        401
      );
    }

    // 2. Check remaining ai_credits in public.profiles using Service Role
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const { data: profileRow, error: profileErr } = await adminClient
      .from('profiles')
      .select('id, ai_credits')
      .eq('id', user.id)
      .maybeSingle();

    if (profileErr) {
      console.error('[generate-ai-scene] profiles select error:', profileErr);
      return jsonResponse(
        { error: 'No se pudo consultar tus créditos disponibles.' },
        500
      );
    }

    const currentCredits =
      typeof profileRow?.ai_credits === 'number' ? profileRow.ai_credits : 3;

    if (currentCredits <= 0) {
      return jsonResponse(
        {
          error:
            'Has agotado tus 3 créditos gratuitos. Puedes conectar tu propia API Key de Google AI Studio para seguir generando.',
          remainingCredits: 0,
        },
        402
      );
    }

    // 3. Check server-side Gemini API key
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
    const geminiModel =
      Deno.env.get('GEMINI_IMAGE_MODEL')?.trim() || 'gemini-2.5-flash-image';

    if (!geminiApiKey) {
      return jsonResponse(
        {
          error:
            'El motor de créditos gratuitos aún no está activado en el servidor. Conecta tu propia API Key de Google AI Studio abajo para generar ahora mismo.',
          remainingCredits: currentCredits,
        },
        503
      );
    }

    // 4. Parse & validate request body
    const body = (await req.json()) as {
      imageBase64?: string;
      scenePrompt?: string;
      lightingPreset?: LightingPreset;
      aspectRatio?: string;
    };

    const rawBase64 = (body.imageBase64 || '').replace(
      /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
      ''
    );
    const scenePrompt = (body.scenePrompt || '').trim();
    const lightingPreset: LightingPreset = body.lightingPreset || 'noon';

    if (!rawBase64 || !scenePrompt) {
      return jsonResponse(
        { error: 'Falta la captura 3D o la descripción del escenario.' },
        400
      );
    }

    const masterPrompt = buildMasterPhotographicPrompt({
      scenePrompt,
      lightingPreset,
      aspectRatio: body.aspectRatio,
    });

    // 5. Call Google Gemini Image REST API
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      geminiModel
    )}:generateContent`;

    const geminiResp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiApiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: masterPrompt },
              {
                inlineData: {
                  mimeType: 'image/png',
                  data: rawBase64,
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

    const geminiJson = (await geminiResp.json().catch(() => null)) as {
      error?: { message?: string; status?: string };
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            inlineData?: { mimeType?: string; data?: string };
            inline_data?: { mime_type?: string; data?: string };
          }>;
        };
      }>;
    } | null;

    if (!geminiResp.ok) {
      const msg =
        geminiJson?.error?.message ||
        `Error de Google Gemini (HTTP ${geminiResp.status}).`;
      console.error('[generate-ai-scene] Gemini API error:', msg);
      return jsonResponse(
        {
          error: `Error al generar la imagen con IA: ${msg}`,
          remainingCredits: currentCredits,
        },
        geminiResp.status >= 400 && geminiResp.status < 600
          ? geminiResp.status
          : 502
      );
    }

    // 6. Extract generated image data (inlineData.data)
    const parts = geminiJson?.candidates?.[0]?.content?.parts ?? [];
    const imagePart = parts.find(
      (p) => p.inlineData?.data || p.inline_data?.data
    );
    const outBase64 = imagePart?.inlineData?.data || imagePart?.inline_data?.data;
    const outMime =
      imagePart?.inlineData?.mimeType ||
      imagePart?.inline_data?.mime_type ||
      'image/png';

    if (!outBase64) {
      // Do NOT decrement credit if no image was generated
      return jsonResponse(
        {
          error:
            'El modelo no devolvió una imagen válida para este prompt. Prueba ajustar la descripción e intentar nuevamente (no se descontó tu crédito).',
          remainingCredits: currentCredits,
        },
        502
      );
    }

    // 7. Decrement ai_credits by 1 ONLY after valid image generation succeeds
    const remainingCredits = Math.max(0, currentCredits - 1);
    const { error: updateErr } = await adminClient
      .from('profiles')
      .upsert(
        {
          id: user.id,
          ai_credits: remainingCredits,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

    if (updateErr) {
      console.error('[generate-ai-scene] Failed updating ai_credits:', updateErr);
    }

    return jsonResponse({
      imageDataUrl: `data:${outMime};base64,${outBase64}`,
      remainingCredits,
    });
  } catch (err) {
    console.error('[generate-ai-scene] Unexpected error:', err);
    return jsonResponse(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Error inesperado al generar el escenario con IA.',
      },
      500
    );
  }
});
