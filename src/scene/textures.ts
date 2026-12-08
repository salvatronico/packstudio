import * as THREE from 'three';
import { MATERIAL_CONFIGS, type MaterialType } from '../store/usePackagingStore';

export interface PaperTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface CardboardMaterialTextures {
  exterior: PaperTextureSet;
  interior: PaperTextureSet;
  edgeHex: string;
}

const textureCache = new Map<MaterialType, CardboardMaterialTextures>();

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generatePaperSet(opts: {
  hex: string;
  grainIntensity: number;
  fiberCount: number;
  fiberDarkRgba: string;
  fiberLightRgba: string;
  bumpAmp: number;
  roughnessMin: number;
  roughnessMax: number;
  seed: number;
  repeat: number;
}): PaperTextureSet {
  const size = 512;
  const rand = mulberry32(opts.seed);

  // 1. Albedo / diffuse canvas
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const baseColor = new THREE.Color(opts.hex);
  const rBase = Math.round(baseColor.r * 255);
  const gBase = Math.round(baseColor.g * 255);
  const bBase = Math.round(baseColor.b * 255);

  ctx.fillStyle = opts.hex;
  ctx.fillRect(0, 0, size, size);

  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;
  const variance = opts.grainIntensity * 255;

  // 2. Bump canvas
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);
  const bData = bImg.data;

  // 3. Roughness map canvas (subtle fibrous specular breakup so board never looks plastic)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);
  const rData = rImg.data;

  const rLo = opts.roughnessMin * 255;
  const rSpan = (opts.roughnessMax - opts.roughnessMin) * 255;

  for (let i = 0; i < data.length; i += 4) {
    const n1 = rand() - 0.5;
    const n2 = rand();

    // Diffuse micro-grain
    const dv = n1 * variance;
    data[i] = Math.min(255, Math.max(0, rBase + dv));
    data[i + 1] = Math.min(255, Math.max(0, gBase + dv * 0.96));
    data[i + 2] = Math.min(255, Math.max(0, bBase + dv * 0.88));
    data[i + 3] = 255;

    // Bump micro-relief
    const bv = Math.min(255, Math.max(0, 128 + n1 * opts.bumpAmp));
    bData[i] = bv;
    bData[i + 1] = bv;
    bData[i + 2] = bv;
    bData[i + 3] = 255;

    // Roughness micro-variation
    const rv = Math.min(255, Math.max(0, rLo + n2 * rSpan));
    rData[i] = rv;
    rData[i + 1] = rv;
    rData[i + 2] = rv;
    rData[i + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Add subtle paper pulp fibers on both diffuse, bump, and roughness
  ctx.lineWidth = 0.9;
  bCtx.lineWidth = 0.8;
  rCtx.lineWidth = 1.0;

  for (let i = 0; i < opts.fiberCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 11;
    const angle = rand() * Math.PI * 2;
    const x2 = x + Math.cos(angle) * len;
    const y2 = y + Math.sin(angle) * len;
    const isDark = rand() > 0.45;

    ctx.strokeStyle = isDark ? opts.fiberDarkRgba : opts.fiberLightRgba;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    bCtx.strokeStyle = isDark ? 'rgba(95,95,95,0.22)' : 'rgba(170,170,170,0.22)';
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();

    rCtx.strokeStyle = isDark ? 'rgba(245,245,245,0.18)' : 'rgba(180,180,180,0.14)';
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x2, y2);
    rCtx.stroke();
  }

  const configureTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat, opts.repeat);
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.anisotropy = isColor ? 8 : 4;
    return tex;
  };

  return {
    map: configureTex(colorCanvas, true),
    bumpMap: configureTex(bumpCanvas, false),
    roughnessMap: configureTex(roughCanvas, false),
  };
}

export function getCardboardTextures(
  material: MaterialType
): CardboardMaterialTextures {
  const cached = textureCache.get(material);
  if (cached) return cached;

  const cfg = MATERIAL_CONFIGS[material];

  // Exterior textures (mapped over unified dieline UV [0..1] -> repeat 3 for crisp fiber scale)
  const exterior = generatePaperSet({
    hex: cfg.colorHex,
    grainIntensity: cfg.grainIntensity,
    fiberCount: material === 'kraft' ? 1100 : 380,
    fiberDarkRgba:
      material === 'kraft'
        ? 'rgba(84, 56, 28, 0.16)'
        : material === 'black-cardboard'
          ? 'rgba(8, 8, 10, 0.18)'
          : 'rgba(185, 180, 170, 0.11)',
    fiberLightRgba:
      material === 'kraft'
        ? 'rgba(230, 202, 165, 0.11)'
        : material === 'black-cardboard'
          ? 'rgba(88, 92, 100, 0.08)'
          : 'rgba(255, 255, 255, 0.14)',
    bumpAmp: material === 'kraft' ? 54 : 26,
    roughnessMin: 0.88,
    roughnessMax: 1.0,
    seed: material === 'kraft' ? 4201 : material === 'black-cardboard' ? 9107 : 1337,
    repeat: 3,
  });

  // Interior raw/uncoated cardboard reverse side so inside vs outside is immediately clear
  const interiorHex =
    material === 'kraft'
      ? '#a6825c'
      : material === 'black-cardboard'
        ? '#5b564f' // Uncoated greyboard / natural reverse inside luxury black board
        : '#dfd8ca'; // Warm natural uncoated pulp reverse inside white carton

  const interior = generatePaperSet({
    hex: interiorHex,
    grainIntensity: 0.095,
    fiberCount: 950,
    fiberDarkRgba: 'rgba(72, 54, 36, 0.14)',
    fiberLightRgba: 'rgba(235, 224, 204, 0.1)',
    bumpAmp: 46,
    roughnessMin: 0.9,
    roughnessMax: 1.0,
    seed: material === 'kraft' ? 7711 : material === 'black-cardboard' ? 8821 : 5531,
    repeat: 1,
  });

  const result: CardboardMaterialTextures = {
    exterior,
    interior,
    edgeHex: cfg.edgeHex,
  };

  textureCache.set(material, result);
  return result;
}
