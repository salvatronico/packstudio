import type {
  FinishType,
  InkMode,
  MaterialType,
  PackagingDimensions,
  PackagingFormatId,
  PresentationAspectRatio,
  PresentationHdriPreset,
  PresentationLightingId,
  PresentationPropId,
  PresentationPropsLayout,
  PresentationSurfaceId,
  PromptLanguage,
  PromptStyle,
} from '../store/usePackagingStore';

export interface PhotoPromptInput {
  formatId: PackagingFormatId;
  dimensions: PackagingDimensions;
  material: MaterialType;
  finish: FinishType;
  inkMode: InkMode;
  hasArtwork: boolean;
  hdri: PresentationHdriPreset;
  surface: PresentationSurfaceId;
  bokeh: number; // 0.05..0.85
  envRotation: number; // 0..360
  bgIntensity: number;
  exposure: number;
  focalLength: number; // 28..85 mm
  lighting: PresentationLightingId;
  sunAngle: number; // 0..360
  lightIntensity: number;
  envShadows: boolean;
  props: Record<PresentationPropId, boolean>;
  propsLayout: PresentationPropsLayout;
  propsSpacing: number;
  aspect: PresentationAspectRatio;
  language: PromptLanguage;
  style: PromptStyle;
  strictFidelity: boolean;
}

const FORMAT_NAMES: Record<PackagingFormatId, { en: string; es: string }> = {
  'tuck-end': {
    en: 'vertical tuck-end folding carton box',
    es: 'estuche vertical clásico tuck-end de cartulina',
  },
  'mailer-box': {
    en: 'horizontal self-locking e-commerce mailer box',
    es: 'caja mailer horizontal autoarmable de e-commerce',
  },
  sleeve: {
    en: 'wrap-around rectangular paperboard packaging sleeve',
    es: 'faja envolvente rectangular de cartulina',
  },
  'pizza-square': {
    en: 'classic square corrugated pizza box',
    es: 'caja cuadrada clásica para pizza',
  },
  'pizza-octagonal': {
    en: 'octagonal chamfered-corner pizza box',
    es: 'caja octogonal para pizza con esquinas biseladas',
  },
  'wedge-box': {
    en: 'triangular wedge slice box for pizza or pastry',
    es: 'caja triangular para porción de pizza o pastelería',
  },
  'burger-box': {
    en: 'hinged clamshell gourmet burger box',
    es: 'caja clamshell tipo cofre para hamburguesa',
  },
  'sandwich-box': {
    en: 'triangular counter-display sandwich prism box',
    es: 'caja triangular prismática para sándwich',
  },
  'gable-box': {
    en: 'bakery gable carry box with integrated die-cut top handle',
    es: 'caja lonchera de pastelería con asa superior troquelada',
  },
  'coffee-sleeve': {
    en: 'conical tapered takeaway coffee cup sleeve',
    es: 'faja cónica protectora para vaso de café',
  },
  'coaster-round': {
    en: 'thick die-cut round pulpboard coaster',
    es: 'posavasos circular troquelado de cartón grueso',
  },
  'coaster-square': {
    en: 'thick rounded-corner square pulpboard coaster',
    es: 'posavasos cuadrado con esquinas redondeadas de cartón grueso',
  },
};

const MATERIAL_DESCRIPTIONS: Record<MaterialType, { en: string; es: string }> = {
  'white-cardboard': {
    en: '350gsm premium white folding paperboard with subtle organic paper fiber grain',
    es: 'cartulina blanca premium de 350 g/m² con sutil grano orgánico de fibra de papel',
  },
  kraft: {
    en: 'natural uncoated brown kraft paperboard with visible raw cellulose fibers, organic specks, and tactile matte texture',
    es: 'cartón kraft marrón natural sin estucar con fibras visibles de celulosa, motas orgánicas y textura táctil mate',
  },
  'black-cardboard': {
    en: 'deep dyed black rigid paperboard with fine velvety matte texture',
    es: 'cartulina negra teñida en masa de 380 g/m² con textura mate aterciopelada fina',
  },
};

const FINISH_DESCRIPTIONS: Record<FinishType, { en: string; es: string }> = {
  matte: {
    en: 'velvety diffuse matte finish with zero plastic shine',
    es: 'acabado laminado mate aterciopelado difuso, cero brillo plástico',
  },
  satin: {
    en: 'soft silk-satin offset coating with gentle broad specular roll-off',
    es: 'barniz offset satinado sedoso con reflejo especular suave y controlado',
  },
};

const SURFACE_DESCRIPTIONS: Record<
  PresentationSurfaceId,
  { en: string; es: string }
> = {
  'wood-oak': {
    en: 'solid natural oak wooden table planks with finely detailed flowing wood grain, subtle organic knots, recessed plank seams, a real physical chamfered front table edge, micro-imperfections, and natural satin-matte wood sheen',
    es: 'mesa de tablones de madera de roble natural macizo con veta orgánica hiperdetallada, nudos sutiles, juntas rehundidas entre tablas, canto frontal físico biselado real, micro-imperfecciones naturales y brillo satinado-mate realista',
  },
  'wood-walnut': {
    en: 'luxury dark walnut hardwood tabletop with rich chocolate-amber wood grain, subtle dark beveled seams between planks, real beveled front edge, fine pores, and soft oiled-wood specular response',
    es: 'mesa editorial de madera de nogal oscuro con vetas ricas en tonos chocolate y ámbar, juntas sutiles entre tablas, arista frontal física biselada, poros finos y respuesta especular suave de madera aceitada',
  },
  'concrete-raw': {
    en: 'architectural raw poured concrete parapet slab with realistic microscopic air pinholes, fine mineral aggregate, subtle tonal weathering, real chamfered front concrete edge, and natural matte mineral roughness',
    es: 'muro/losa de hormigón arquitectónico visto con micro-poros reales de aire, áridos minerales finos, leve pátina natural, arista frontal biselada de concreto y rugosidad mineral mate auténtica',
  },
  travertine: {
    en: 'warm cream Roman travertine limestone slab with organic horizontal sedimentary veining, subtle open mineral pores, honed matte-satin polish, and a clean physical beveled stone edge',
    es: 'superficie de piedra travertino romano cálido con vetas sedimentarias horizontales orgánicas, micro-poros naturales, pulido mate-satinado y borde físico biselado de piedra',
  },
  terrazzo: {
    en: 'minimalist off-white architectural terrazzo surface inlaid with subtle multi-tone natural stone chips (warm ochre, sage, charcoal, alabaster), honed matte-satin texture, and a crisp beveled physical edge',
    es: 'superficie minimalista de terrazo claro con incrustaciones minerales naturales sutiles (ocre cálido, salvia, grafito y alabastro), pulido mate-satinado y arista biselada física',
  },
  'studio-matte': {
    en: 'refined matte architectural plaster studio plinth with ultra-fine micro-tooth texture, subtle soft light bounce, and a clean minimalist beveled edge',
    es: 'pedestal arquitectónico de estudio en yeso mate fino con micro-textura sutil, rebote suave de luz y canto minimalista biselado',
  },
};

const HDRI_DESCRIPTIONS: Record<
  PresentationHdriPreset,
  { en: string; es: string }
> = {
  park: {
    en: 'a sunlit outdoor park background with lush green trees, natural foliage canopy, and airy sunlit depth softly blurred behind the tabletop',
    es: 'un fondo real de parque arbolado soleado con vegetación verde frondosa y profundidad luminosa suavemente desenfocada detrás de la mesa',
  },
  city: {
    en: 'an outdoor urban park and modern architectural city backdrop with soft-focus buildings, concrete geometry, and natural open daylight depth',
    es: 'un entorno urbano arquitectónico con edificios modernos, vegetación de parque y profundidad natural desenfocada al fondo',
  },
  sunset: {
    en: 'an open outdoor golden sunset horizon with glowing warm amber sky gradients and natural atmospheric depth behind the surface',
    es: 'un horizonte exterior de atardecer dorado con degradados cálidos de cielo y profundidad atmosférica natural detrás de la superficie',
  },
  lobby: {
    en: 'a warm specialty cafe / architectural interior background with softly glowing ambient lights, wood accents, and blurred tall windows in depth',
    es: 'un interior arquitectónico cálido estilo cafetería de especialidad con luces ambientales suaves y ventanales desenfocados en profundidad',
  },
  forest: {
    en: 'a serene natural woodland forest backdrop with dense deep-green foliage and organic sunlit bokeh dapple in the distance',
    es: 'un bosque natural sereno de fondo con follaje verde profundo y destellos orgánicos de luz filtrada en la distancia',
  },
  studio: {
    en: 'a clean high-end editorial photography studio cyclorama backdrop with smooth tonal falloff and refined gallery atmosphere',
    es: 'un ciclorama minimalista de estudio fotográfico editorial con degradado tonal limpio y atmósfera de galería',
  },
};

const PROP_DESCRIPTIONS: Record<PresentationPropId, { en: string; es: string }> = {
  'duplicate-box': {
    en: 'a second identical packaging box with the exact same printed artwork, material, and proportions positioned slightly behind at an editorial angle in the softly defocused secondary plane',
    es: 'una segunda caja idéntica con el mismo diseño impreso, material y proporciones ubicada ligeramente detrás en ángulo editorial dentro del plano secundario suavemente desenfocado',
  },
  'arch-blocks': {
    en: 'minimalist sculpted travertine stone architectural blocks (low rectangular plinth, stone arch, and companion cylinder) framing the background side with realistic matte stone grain',
    es: 'bloques arquitectónicos esculpidos en piedra travertino (pedestal rectangular bajo, arco de piedra y cilindro) enmarcando el fondo lateral con grano mineral mate realista',
  },
  'botanical-plant': {
    en: 'a handcrafted matte ceramic planter holding organic arched eucalyptus/olive branches with delicately textured, subtly translucent green leaves casting realistic natural shadows',
    es: 'una maceta artesanal de cerámica mate con tallos curvados y hojas naturales de eucalipto/olivo con ligera translucidez proyectando sombras reales',
  },
  'coffee-cup': {
    en: 'a real-scale (~80mm) matte stoneware ceramic coffee cup with curved handle on a matching saucer, filled with rich dark espresso and warm golden crema with subtle liquid reflection',
    es: 'una taza de café de cerámica mate a escala real (~80 mm) con asa curva sobre su plato, llena de espresso oscuro con crema dorada y reflejo líquido sutil',
  },
  'frosted-bottle': {
    en: 'a minimalist frosted translucent glass cosmetic/perfume bottle with soft internal warm liquid refraction, brushed metallic collar ring, and anodized matte black cylindrical cap',
    es: 'un frasco minimalista de vidrio esmerilado translúcido con sutil refracción cálida interior, aro metálico cepillado y tapa cilíndrica negra mate anodizada',
  },
  'natural-stones': {
    en: 'three smooth organic river pebbles in warm sand, cool slate, and matte charcoal tones resting naturally in the low foreground',
    es: 'tres guijarros orgánicos lisos de río en tonos arena cálida, pizarra y grafito mate apoyados naturalmente en primer plano bajo',
  },
};

function describeSunDirection(deg: number, lang: PromptLanguage): string {
  const norm = ((deg % 360) + 360) % 360;
  if (norm < 22.5 || norm >= 337.5) {
    return lang === 'en' ? 'front-center' : 'frontal centrada';
  }
  if (norm < 67.5) {
    return lang === 'en' ? 'front-left (45° three-quarter key)' : 'frontal-izquierda a 45°';
  }
  if (norm < 112.5) {
    return lang === 'en' ? 'left side cross-lighting' : 'lateral izquierda rasante';
  }
  if (norm < 157.5) {
    return lang === 'en' ? 'back-left rim and raking key' : 'contra-luz trasera-izquierda';
  }
  if (norm < 202.5) {
    return lang === 'en' ? 'back rim lighting behind the subject' : 'contra-luz trasera detrás del objeto';
  }
  if (norm < 247.5) {
    return lang === 'en' ? 'back-right rim and raking key' : 'contra-luz trasera-derecha';
  }
  if (norm < 292.5) {
    return lang === 'en' ? 'right side cross-lighting' : 'lateral derecha rasante';
  }
  return lang === 'en' ? 'front-right (45° three-quarter key)' : 'frontal-derecha a 45°';
}

function mapBokehToAperture(bokeh: number): { fStop: string; en: string; es: string } {
  if (bokeh <= 0.14) {
    return {
      fStop: 'f/8',
      en: 'deep crisp depth of field with gentle background falloff',
      es: 'gran profundidad de campo nítida con leve caída en el fondo',
    };
  }
  if (bokeh <= 0.28) {
    return {
      fStop: 'f/4',
      en: 'clean commercial depth of field with natural optical background softening',
      es: 'profundidad de campo comercial limpia con suavizado óptico natural del fondo',
    };
  }
  if (bokeh <= 0.46) {
    return {
      fStop: 'f/2.8',
      en: 'smooth commercial optical bokeh keeping the hero packaging tack-sharp',
      es: 'bokeh óptico comercial suave manteniendo el packaging principal completamente nítido',
    };
  }
  if (bokeh <= 0.66) {
    return {
      fStop: 'f/2.0',
      en: 'creamy shallow depth-of-field bokeh with soft circular highlight discs in the background',
      es: 'bokeh cremoso de poca profundidad de campo con discos luminosos suaves de fondo',
    };
  }
  return {
    fStop: 'f/1.4',
    en: 'ultra-creamy cinematic shallow depth-of-field bokeh melting the background into velvety optical blur',
    es: 'bokeh cinematográfico ultra cremoso que funde el fondo en un desenfoque óptico aterciopelado',
  };
}

function describeLighting(
  lighting: PresentationLightingId,
  sunAngle: number,
  lightIntensity: number,
  envShadows: boolean,
  hdri: PresentationHdriPreset,
  lang: PromptLanguage
): string {
  const dir = describeSunDirection(sunAngle, lang);
  const intensityWord =
    lightIntensity >= 1.3
      ? lang === 'en'
        ? 'bright high-output'
        : 'intensa y luminosa'
      : lightIntensity <= 0.75
        ? lang === 'en'
          ? 'subtle low-key'
          : 'suave y contenida'
        : lang === 'en'
          ? 'balanced natural'
          : 'equilibrada y natural';

  const goboText = !envShadows || hdri === 'studio'
    ? ''
    : hdri === 'park' || hdri === 'forest' || hdri === 'sunset'
      ? lang === 'en'
        ? ' Include subtle organic dappled tree-leaf gobo shadows falling softly across the tabletop and grazing the lower scene.'
        : ' Incluye sutiles sombras orgánicas moteadas de hojas de árbol cayendo suavemente sobre la mesa y rozando la escena.'
      : hdri === 'city'
        ? lang === 'en'
          ? ' Include subtle linear architectural sunlight-and-shadow streaks across the surface.'
          : ' Incluye sutiles franjas lineales arquitectónicas de luz y sombra sobre la superficie.'
        : lang === 'en'
          ? ' Include soft sunlit window-mullion shadow projections across the tabletop.'
          : ' Incluye suaves proyecciones de sombra de ventanal sobre la superficie.';

  if (lang === 'en') {
    switch (lighting) {
      case 'noon':
        return `${intensityWord} natural midday sunlight (~5600K daylight) from ${dir} at high ~65° elevation, casting crisp yet softly feathered shadows, dense ambient-occlusion contact shadows under every object, and subtle cool sky fill bounce.${goboText}`;
      case 'golden-hour':
        return `${intensityWord} cinematic golden-hour sunset light (~3400K warm amber) from ${dir} at low raking ~17° elevation, casting long atmospheric directional shadows across the surface, warm golden rim highlight grazing the packaging edges, dense contact occlusion, and rich warm surface bounce.${goboText}`;
      case 'morning':
        return `${intensityWord} soft diffused morning daylight (~6200K fresh neutral-cool) from ${dir} at ~35° elevation, ultra-soft penumbra shadows, airy editorial clarity, and gentle natural bounce light.${goboText}`;
      case 'studio-dramatic':
        return `${intensityWord} sculptural high-contrast editorial studio lighting (~4800K) from ${dir} at ~30° elevation, deep controlled shadow falloff, crisp cool-neutral rim highlight separating the packaging silhouette, and grounded contact occlusion.${goboText}`;
    }
  }

  switch (lighting) {
    case 'noon':
      return `Luz solar de mediodía ${intensityWord} (~5600K blanco natural) desde dirección ${dir} a ~65° de elevación, sombras nítidas de penumbra suave, sombras de contacto densas (ambient occlusion) bajo cada objeto y rebote sutil de cielo fresco.${goboText}`;
    case 'golden-hour':
      return `Luz cinematográfica de atardecer dorado ${intensityWord} (~3400K ámbar cálido) desde dirección ${dir} en ángulo rasante bajo (~17°), proyectando sombras largas y suaves sobre la superficie, contra-luz dorada sutil en las aristas del packaging, oclusión de contacto densa y rebote cálido natural.${goboText}`;
    case 'morning':
      return `Luz natural de mañana suave ${intensityWord} (~6200K fresca y difusa) desde dirección ${dir} a ~35° de elevación, penumbras ultra suaves, aire editorial limpio y rebote ambiental natural.${goboText}`;
    case 'studio-dramatic':
      return `Iluminación escultórica de estudio de alto contraste ${intensityWord} (~4800K) desde dirección ${dir} a ~30° de elevación, sombras profundas controladas, rim light sutil recortando la silueta del packaging y oclusión de contacto realista.${goboText}`;
  }
}

/**
 * Pure dynamic photoproduct prompt builder reading the entire live Studio + Presentation state.
 * Outputs a structured, cinematographer-grade prompt ready to pair with the exported PNG
 * in Gemini, Adobe Firefly, ChatGPT, Flux, Magnific, or any external AI retouching engine.
 */
export function buildPhotoPrompt(input: PhotoPromptInput): string {
  const { language: lang } = input;
  const fmt = FORMAT_NAMES[input.formatId][lang];
  const mat = MATERIAL_DESCRIPTIONS[input.material][lang];
  const fin = FINISH_DESCRIPTIONS[input.finish][lang];
  const surf = SURFACE_DESCRIPTIONS[input.surface][lang];
  const hdri = HDRI_DESCRIPTIONS[input.hdri][lang];
  const aperture = mapBokehToAperture(input.bokeh);
  const lightingText = describeLighting(
    input.lighting,
    input.sunAngle,
    input.lightIntensity,
    input.envShadows,
    input.hdri,
    lang
  );

  const dimsText = `${input.dimensions.width} × ${input.dimensions.height} × ${input.dimensions.depth} mm (${input.dimensions.thickness.toFixed(2)} mm board thickness)`;
  const dimsTextEs = `${input.dimensions.width} × ${input.dimensions.height} × ${input.dimensions.depth} mm (grosor de cartón ${input.dimensions.thickness.toFixed(2)} mm)`;

  const inkClauseEn = !input.hasArtwork
    ? 'unprinted tactile raw surface showing authentic micro paper grain'
    : input.inkMode === 'direct'
      ? 'printed graphics rendered as authentic offset ink subtly absorbed into the paperboard fibers'
      : 'printed graphics rendered with crisp opaque white-underbase offset ink keeping brand colors vivid and true';

  const inkClauseEs = !input.hasArtwork
    ? 'superficie sin impresión dejando ver el micro-grano real del papel'
    : input.inkMode === 'direct'
      ? 'gráficos impresos como tinta offset real sutilmente absorbida por las fibras del cartón'
      : 'gráficos impresos con tinta offset opaca de base blanca manteniendo los colores de marca vivos y fieles';

  const activePropIds = (
    Object.keys(input.props) as PresentationPropId[]
  ).filter((k) => input.props[k]);

  const layoutLabel = {
    classic: { en: 'balanced classic studio arrangement', es: 'disposición clásica equilibrada' },
    editorial: { en: 'asymmetric magazine-editorial composition', es: 'composición editorial asimétrica de revista' },
    minimal: { en: 'airy wide-spaced minimalist gallery arrangement', es: 'disposición minimalista espaciada con aire' },
  }[input.propsLayout][lang];

  const propsSection =
    activePropIds.length === 0
      ? lang === 'en'
        ? 'Clean solo hero product composition with zero extra decorative props.'
        : 'Composición minimalista limpia protagonizada únicamente por el packaging principal, sin objetos decorativos adicionales.'
      : lang === 'en'
        ? `Surrounding props arranged in a ${layoutLabel}, matching their exact positions in the input 3D render: ${activePropIds
            .map((id) => PROP_DESCRIPTIONS[id].en)
            .join('; ')}.`
        : `Objetos de apoyo dispuestos en una ${layoutLabel}, respetando sus posiciones exactas del render 3D de entrada: ${activePropIds
            .map((id) => PROP_DESCRIPTIONS[id].es)
            .join('; ')}.`;

  const styleDirective = {
    commercial: {
      en: 'High-end commercial advertising product photography, ultra-clean studio retouching polish, balanced dynamic range, true-to-brand color science, subtle organic photographic micro-grain, zero CGI plastic look or oversaturation.',
      es: 'Fotografía publicitaria comercial de producto de alta gama, acabado limpio y preciso, rango dinámico equilibrado, ciencia de color fiel a la marca, sutil micro-grano fotográfico natural, cero aspecto CGI plástico ni sobre-saturación.',
    },
    editorial: {
      en: 'Luxury magazine editorial still-life photography (Kinfolk / Wallpaper* aesthetic), tactile organic materiality, nuanced tonal depth, natural lens micro-contrast, subtle film-like grain, zero synthetic render sheen.',
      es: 'Fotografía editorial de revista de lujo (estética Kinfolk / Wallpaper*), materialidad orgánica táctil, riqueza tonal sutil, micro-contraste óptico natural, leve grano fílmico, cero aspecto sintético de render.',
    },
    raw: {
      en: 'Authentic raw unretouched real-camera photograph captured on location, natural daylight imperfections, honest cardboard fiber texture, realistic micro-dust and organic surface wear, completely indistinguishable from a real DSLR RAW capture.',
      es: 'Fotografía real cruda (RAW natural) tomada con cámara profesional en locación, imperfecciones auténticas de luz natural, textura honesta del cartón, micro-detalles orgánicos en la superficie, indistinguible de una foto real sin retoque artificial.',
    },
  }[input.style][lang];

  const framingText =
    input.aspect === 'free'
      ? lang === 'en'
        ? 'preserving the exact framing of the input image'
        : 'respetando exactamente el encuadre de la imagen de entrada'
      : lang === 'en'
        ? `composed cleanly in ${input.aspect} aspect ratio matching the input image`
        : `compuesto en proporción exacta ${input.aspect} igual a la imagen de entrada`;

  const exposureNote =
    Math.abs(input.exposure - 1.02) > 0.08
      ? lang === 'en'
        ? `, exposure tuned to ${input.exposure.toFixed(2)} EV`
        : `, exposición calibrada en ${input.exposure.toFixed(2)} EV`
      : '';

  if (lang === 'en') {
    const sections = [
      `PHOTOGRAPHIC RE-RENDER & REALISM ENHANCEMENT BRIEF`,
      `Transform the attached 3D packaging render into an ultra-photorealistic commercial product photograph shot on a full-frame camera, strictly following the exact composition, perspective, and elements present in the input image.`,
      ``,
      `1. HERO PACKAGING & PHYSICAL PAPERBOARD MATERIAL:`,
      `- Subject: ${fmt}, real-world dimensions ${dimsText}.`,
      `- Substrate & Finish: ${mat}, with a ${fin}, and ${inkClauseEn}.`,
      ``,
      `2. COMPOSITION & SUPPORTING OBJECTS:`,
      `- ${propsSection}`,
      ``,
      `3. SURFACE & 360° ENVIRONMENT:`,
      `- Surface: Resting solidly on ${surf}.`,
      `- Background Atmosphere: ${hdri} (environment orientation ${Math.round(input.envRotation)}°).`,
      ``,
      `4. LIGHTING & SHADOW DIRECTION:`,
      `- ${lightingText}`,
      ``,
      `5. CAMERA, LENS & PHOTOGRAPHIC STYLE:`,
      `- Optics: Shot on a ${Math.round(input.focalLength)}mm prime commercial lens at ${aperture.fStop} (${aperture.en}), ${framingText}${exposureNote}.`,
      `- Look & Color Science: ${styleDirective}`,
    ];

    if (input.strictFidelity) {
      sections.push(
        ``,
        `6. STRICT FIDELITY & ANTI-ARTIFACT RULES (MANDATORY):`,
        `- Keep 100% faithful the exact geometry, position, scale, camera perspective, colors, logos, illustrations, and printed typography of the hero packaging from the input 3D render. Do NOT move objects, alter proportions, distort, blur, or rewrite/hallucinate any letters or text.`,
        `- Do NOT invent or add any extra physical objects, garnishes, hands, or props that are not present in the input 3D render. Never convert 2D printed graphics or icons on the box surface into real 3D physical objects outside the box.`,
        `- Perfect physical edges & grounding: replace any razor-sharp 3D CG edges or synthetic outline lines with authentic physical paperboard folds (~0.5mm micro-bevel along creases, realistic subtle top tuck-lid seam and die-cut paper thickness), remove any halos around all objects, and render physically accurate soft ambient-occlusion contact shadows directly where every object meets the surface.`
      );
    }

    return sections.join('\n');
  }

  // Spanish output
  const sectionsEs = [
    `BRIEF DE FOTOPRODUCTO HIPERREALISTA (MEJORA SOBRE RENDER 3D)`,
    `Transforma el render 3D de packaging adjunto en una fotografía comercial hiperrealista tomada con cámara full-frame real, respetando estrictamente la composición, perspectiva y elementos exactos de la imagen de entrada.`,
    ``,
    `1. PACKAGING PRINCIPAL Y MATERIAL FÍSICO REAL:`,
    `- Producto: ${fmt}, dimensiones reales ${dimsTextEs}.`,
    `- Sustrato y acabado: ${mat}, con ${fin}, y ${inkClauseEs}.`,
    ``,
    `2. COMPOSICIÓN Y OBJETOS DE APOYO:`,
    `- ${propsSection}`,
    ``,
    `3. SUPERFICIE Y ENTORNO 360°:`,
    `- Superficie: Apoyado firmemente sobre ${surf}.`,
    `- Atmósfera de fondo: ${hdri} (orientación de entorno ${Math.round(input.envRotation)}°).`,
    ``,
    `4. ILUMINACIÓN Y DIRECCIÓN DE SOMBRAS:`,
    `- ${lightingText}`,
    ``,
    `5. CÁMARA, LENTE Y ESTILO FOTOGRÁFICO:`,
    `- Óptica: Tomada con lente prime comercial de ${Math.round(input.focalLength)}mm en apertura ${aperture.fStop} (${aperture.es}), ${framingText}${exposureNote}.`,
    `- Estética y color: ${styleDirective}`,
  ];

  if (input.strictFidelity) {
    sectionsEs.push(
      ``,
      `6. REGLAS ESTRICTAS DE FIDELIDAD Y ANTI-ARTEFACTOS (OBLIGATORIAS):`,
      `- Mantén 100% fieles la geometría, posición, escala, perspectiva de cámara, colores, logos, ilustraciones y tipografía impresa del packaging del render de entrada. NO muevas objetos, NO alteres proporciones ni deformes, borronees o reescribas ninguna letra o texto.`,
      `- NO inventes ni agregues objetos físicos extra, adornos ni manos que no existan en el render 3D de entrada. JAMÁS conviertas gráficos o íconos impresos en 2D sobre la caja en objetos 3D reales fuera de ella.`,
      `- Perfecciona bordes y contacto físico: reemplaza cualquier arista afilada o línea sintética de render 3D por dobleces físicos reales de cartón fino (micro-bisel de ~0.5 mm en pliegues, unión natural sutil de la tapa superior y grosor real del papel troquelado), elimina cualquier halo o contorno artificial en todos los objetos y genera sombras de contacto (ambient occlusion) físicamente exactas sobre la superficie.`
    );
  }

  return sectionsEs.join('\n');
}

/**
 * Convenience helper to copy text cleanly to clipboard with fallback for restricted contexts.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch {
    return false;
  }
}
