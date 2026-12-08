import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import {
  usePackagingStore,
  type PresentationHdriPreset,
  type PresentationLightingId,
  type PresentationSurfaceId,
} from '../store/usePackagingStore';
import { MM_TO_UNITS } from '../packaging/sharedGeometry';
import { PresentationProps3D } from './PresentationProps3D';

interface SurfaceTextureBundle {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

interface LightingPresetConfig {
  elevationDeg: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  envMultiplier: number;
  shadowRadius: number;
  rimColor: string;
  rimIntensity: number;
}

const LIGHTING_CONFIGS: Record<PresentationLightingId, LightingPresetConfig> = {
  noon: {
    elevationDeg: 62,
    sunColor: '#fffdf7',
    sunIntensity: 2.35,
    hemiSky: '#dfeeff',
    hemiGround: '#d8d2c8',
    hemiIntensity: 0.36,
    envMultiplier: 0.72,
    shadowRadius: 2.5,
    rimColor: '#eef6ff',
    rimIntensity: 0.4,
  },
  'golden-hour': {
    elevationDeg: 18,
    sunColor: '#ff9d4c',
    sunIntensity: 2.85,
    hemiSky: '#ffd9b3',
    hemiGround: '#6e523c',
    hemiIntensity: 0.28,
    envMultiplier: 0.58,
    shadowRadius: 3.1,
    rimColor: '#ffae52',
    rimIntensity: 1.65,
  },
  morning: {
    elevationDeg: 34,
    sunColor: '#f2f6ff',
    sunIntensity: 1.9,
    hemiSky: '#eaf2ff',
    hemiGround: '#dedbd4',
    hemiIntensity: 0.46,
    envMultiplier: 0.78,
    shadowRadius: 3.8,
    rimColor: '#ffffff',
    rimIntensity: 0.5,
  },
  'studio-dramatic': {
    elevationDeg: 28,
    sunColor: '#fff6ea',
    sunIntensity: 2.75,
    hemiSky: '#7d889e',
    hemiGround: '#1c1e24',
    hemiIntensity: 0.16,
    envMultiplier: 0.34,
    shadowRadius: 2.2,
    rimColor: '#d9e7ff',
    rimIntensity: 1.55,
  },
};

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Computes a crisp tangent-space RGB normal map from a grayscale height canvas
 * using a seamless 3×3 Sobel gradient kernel (wrapping at tile borders).
 */
function heightCanvasToNormalCanvas(
  heightCanvas: HTMLCanvasElement,
  strength: number
): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = (x + w) % w;
    const wy = (y + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

function finalizeSurfaceTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeat: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-resolution 1024×1024 procedural PBR Albedo + Sobel NormalMap + RoughnessMap generators
 * calibrated to real-world millimeter proportion with max GPU anisotropic filtering.
 */
function createHighResSurfaceTextures(
  surfaceId: PresentationSurfaceId,
  maxAnisotropy: number
): SurfaceTextureBundle {
  const size = 1024;
  const diffCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  diffCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  diffCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const dCtx = diffCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const seedMap: Record<PresentationSurfaceId, number> = {
    'wood-oak': 111,
    'wood-walnut': 222,
    'concrete-raw': 333,
    travertine: 444,
    terrazzo: 555,
    'studio-matte': 666,
  };
  const rand = seededRand(seedMap[surfaceId]);

  if (surfaceId === 'wood-oak' || surfaceId === 'wood-walnut') {
    const isWalnut = surfaceId === 'wood-walnut';
    const planks = 5;
    const plankH = size / planks;
    const tones = isWalnut
      ? [
          [92, 62, 44],
          [82, 54, 38],
          [98, 67, 48],
          [86, 57, 40],
          [94, 63, 45],
        ]
      : [
          [184, 144, 104],
          [172, 132, 93],
          [192, 152, 111],
          [178, 138, 98],
          [186, 146, 106],
        ];

    for (let p = 0; p < planks; p++) {
      const y0 = p * plankH;
      const [br, bg, bb] = tones[p];
      dCtx.fillStyle = `rgb(${br},${bg},${bb})`;
      dCtx.fillRect(0, y0, size, plankH);

      bCtx.fillStyle = '#929292';
      bCtx.fillRect(0, y0, size, plankH);

      rCtx.fillStyle = isWalnut ? '#9c9c9c' : '#b2b2b2';
      rCtx.fillRect(0, y0, size, plankH);

      const phase = rand() * Math.PI * 2;
      const knotX = (0.14 + rand() * 0.72) * size;
      const knotY = y0 + (0.25 + rand() * 0.5) * plankH;
      const hasKnot = rand() > 0.35;

      // Fine high-density organic wood fibers + crisp micro-pores
      for (let i = 0; i < 165; i++) {
        const baseY = y0 + (i / 165) * plankH;
        const dark = rand() > 0.4;
        const alpha = 0.055 + rand() * 0.16;
        dCtx.strokeStyle = dark
          ? isWalnut
            ? `rgba(28, 16, 9, ${alpha * 1.25})`
            : `rgba(74, 46, 22, ${alpha * 1.15})`
          : isWalnut
            ? `rgba(154, 110, 76, ${alpha * 0.72})`
            : `rgba(235, 204, 164, ${alpha * 0.72})`;
        dCtx.lineWidth = 0.65 + rand() * 1.9;

        bCtx.strokeStyle = dark
          ? `rgba(38, 38, 38, ${alpha * 1.65})`
          : `rgba(196, 196, 196, ${alpha * 1.05})`;
        bCtx.lineWidth = dCtx.lineWidth;

        rCtx.strokeStyle = dark
          ? `rgba(228, 228, 228, ${alpha * 1.3})`
          : `rgba(116, 116, 116, ${alpha * 1.1})`;
        rCtx.lineWidth = dCtx.lineWidth;

        dCtx.beginPath();
        bCtx.beginPath();
        rCtx.beginPath();
        for (let x = 0; x <= size; x += 16) {
          const distKnot = Math.hypot(x - knotX, baseY - knotY);
          const knotPush =
            hasKnot && distKnot < 76
              ? Math.sin((1 - distKnot / 76) * Math.PI) * 9.5
              : 0;
          const wave =
            Math.sin((x / size) * Math.PI * 2 + phase + i * 0.15) * 2.8 +
            Math.sin((x / size) * Math.PI * 4 + i * 0.09) * 1.1 +
            knotPush;
          const yy = Math.max(y0 + 2, Math.min(y0 + plankH - 2, baseY + wave));
          if (x === 0) {
            dCtx.moveTo(x, yy);
            bCtx.moveTo(x, yy);
            rCtx.moveTo(x, yy);
          } else {
            dCtx.lineTo(x, yy);
            bCtx.lineTo(x, yy);
            rCtx.lineTo(x, yy);
          }
        }
        dCtx.stroke();
        bCtx.stroke();
        rCtx.stroke();
      }

      // Subtle micro-vessel wood pores along the grain (soft alpha so zero specular aliasing)
      for (let i = 0; i < 240; i++) {
        const px = rand() * (size - 20);
        const py = y0 + 6 + rand() * (plankH - 12);
        const plen = 6 + rand() * 18;
        dCtx.fillStyle = isWalnut
          ? 'rgba(28, 16, 9, 0.24)'
          : 'rgba(78, 50, 26, 0.18)';
        dCtx.fillRect(px, py, plen, 1.5);
        bCtx.fillStyle = 'rgba(74, 74, 74, 0.28)';
        bCtx.fillRect(px, py, plen, 1.6);
        rCtx.fillStyle = 'rgba(225, 225, 225, 0.32)';
        rCtx.fillRect(px, py, plen, 1.6);
      }

      // Subtle dark wood knot core
      if (hasKnot) {
        const kGrad = dCtx.createRadialGradient(knotX, knotY, 2, knotX, knotY, 16);
        kGrad.addColorStop(
          0,
          isWalnut ? 'rgba(26, 15, 9, 0.76)' : 'rgba(72, 45, 22, 0.58)'
        );
        kGrad.addColorStop(1, 'rgba(0,0,0,0)');
        dCtx.fillStyle = kGrad;
        dCtx.beginPath();
        dCtx.ellipse(knotX, knotY, 18, 9, 0.08, 0, Math.PI * 2);
        dCtx.fill();
      }

      // Chamfered plank bevel groove
      dCtx.fillStyle = isWalnut
        ? 'rgba(18, 10, 6, 0.82)'
        : 'rgba(48, 30, 15, 0.66)';
      dCtx.fillRect(0, y0, size, 3.5);
      dCtx.fillStyle = isWalnut
        ? 'rgba(162, 120, 88, 0.18)'
        : 'rgba(244, 218, 182, 0.2)';
      dCtx.fillRect(0, y0 + 3.5, size, 2);

      bCtx.fillStyle = '#303030';
      bCtx.fillRect(0, y0, size, 4.5);

      rCtx.fillStyle = '#f2f2f2';
      rCtx.fillRect(0, y0, size, 5);
    }

    const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 1.15);
    return {
      map: finalizeSurfaceTex(diffCanvas, true, 0.52, maxAnisotropy),
      normalMap: finalizeSurfaceTex(normalCanvas, false, 0.52, maxAnisotropy),
      roughnessMap: finalizeSurfaceTex(roughCanvas, false, 0.52, maxAnisotropy),
    };
  }

  if (surfaceId === 'concrete-raw') {
    dCtx.fillStyle = '#abaeb3';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#d8d8d8';
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 240; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const rad = 28 + rand() * 110;
      const bright = rand() > 0.48;
      const grad = dCtx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      grad.addColorStop(
        0,
        bright ? 'rgba(226,229,233,0.09)' : 'rgba(86,90,96,0.095)'
      );
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      dCtx.fillStyle = grad;
      dCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

      const rGrad = rCtx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      rGrad.addColorStop(
        0,
        bright ? 'rgba(188,188,188,0.2)' : 'rgba(248,248,248,0.2)'
      );
      rGrad.addColorStop(1, 'rgba(0,0,0,0)');
      rCtx.fillStyle = rGrad;
      rCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }

    for (let i = 0; i < 5500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.6 + rand() * 2.2;
      const isPore = rand() < 0.085;
      if (isPore) {
        dCtx.fillStyle = 'rgba(66,70,76,0.5)';
        bCtx.fillStyle = 'rgba(20,20,20,0.88)';
        rCtx.fillStyle = 'rgba(255,255,255,0.92)';
      } else {
        const v = Math.floor(132 + rand() * 72);
        dCtx.fillStyle = `rgba(${v},${v + 1},${v + 3},0.22)`;
        bCtx.fillStyle = `rgba(${v},${v},${v},0.3)`;
        rCtx.fillStyle = `rgba(${195 + Math.floor(rand() * 55)},200,200,0.22)`;
      }
      dCtx.beginPath();
      dCtx.arc(x, y, r, 0, Math.PI * 2);
      dCtx.fill();
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
      rCtx.beginPath();
      rCtx.arc(x, y, r, 0, Math.PI * 2);
      rCtx.fill();
    }

    dCtx.fillStyle = 'rgba(72, 76, 82, 0.28)';
    dCtx.fillRect(0, size * 0.5, size, 2);
    bCtx.fillStyle = 'rgba(32, 32, 32, 0.65)';
    bCtx.fillRect(0, size * 0.5, size, 3);

    const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 1.45);
    return {
      map: finalizeSurfaceTex(diffCanvas, true, 0.62, maxAnisotropy),
      normalMap: finalizeSurfaceTex(normalCanvas, false, 0.62, maxAnisotropy),
      roughnessMap: finalizeSurfaceTex(roughCanvas, false, 0.62, maxAnisotropy),
    };
  }

  if (surfaceId === 'travertine') {
    dCtx.fillStyle = '#e8dfd2';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#929292';
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 130; i++) {
      const y = rand() * size;
      const bandH = 3 + rand() * 22;
      const warm = rand() > 0.42;
      const alpha = 0.045 + rand() * 0.14;
      dCtx.fillStyle = warm
        ? `rgba(184, 162, 134, ${alpha})`
        : `rgba(250, 246, 238, ${alpha * 1.15})`;
      dCtx.beginPath();
      dCtx.moveTo(0, y);
      for (let x = 0; x <= size; x += 32) {
        const dy =
          Math.sin((x / size) * Math.PI * 2 + i * 0.85) * (4 + rand() * 3);
        dCtx.lineTo(x, y + dy);
      }
      dCtx.lineTo(size, y + bandH);
      dCtx.lineTo(0, y + bandH);
      dCtx.closePath();
      dCtx.fill();

      rCtx.fillStyle = warm
        ? `rgba(182, 182, 182, ${alpha * 1.4})`
        : `rgba(105, 105, 105, ${alpha * 1.1})`;
      rCtx.fillRect(0, y, size, bandH * 0.7);
    }

    for (let i = 0; i < 900; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 4 + rand() * 18;
      const h = 1.0 + rand() * 2.2;
      dCtx.fillStyle = 'rgba(150, 130, 106, 0.28)';
      dCtx.fillRect(x, y, w, h);
      bCtx.fillStyle = 'rgba(38, 38, 38, 0.62)';
      bCtx.fillRect(x, y, w, h);
      rCtx.fillStyle = 'rgba(240, 240, 240, 0.75)';
      rCtx.fillRect(x, y, w, h);
    }

    const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 1.1);
    return {
      map: finalizeSurfaceTex(diffCanvas, true, 0.55, maxAnisotropy),
      normalMap: finalizeSurfaceTex(normalCanvas, false, 0.55, maxAnisotropy),
      roughnessMap: finalizeSurfaceTex(roughCanvas, false, 0.55, maxAnisotropy),
    };
  }

  if (surfaceId === 'terrazzo') {
    dCtx.fillStyle = '#ece9e3';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#8e8e8e';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b4b4b4';
    rCtx.fillRect(0, 0, size, size);

    const chipPalette = [
      '#c7b59e',
      '#8f958f',
      '#505358',
      '#d9c6b0',
      '#b68468',
      '#f7f5f0',
      '#9b8c7c',
    ];

    // Scattered irregular polygonal mineral terrazzo flecks
    for (let i = 0; i < 1200; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const sides = 4 + Math.floor(rand() * 4);
      const rad = 2.5 + Math.pow(rand(), 1.8) * 18;
      const color = chipPalette[Math.floor(rand() * chipPalette.length)];

      dCtx.fillStyle = color;
      rCtx.fillStyle = rand() > 0.4 ? '#787878' : '#d2d2d2';
      bCtx.fillStyle = rand() > 0.5 ? '#9c9c9c' : '#808080';

      const verts: Array<[number, number]> = [];
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2 + rand() * 0.45;
        const rr = rad * (0.55 + rand() * 0.55);
        verts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }

      const drawPoly = (ctx: CanvasRenderingContext2D) => {
        ctx.beginPath();
        verts.forEach(([vx, vy], idx) => {
          if (idx === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        });
        ctx.closePath();
        ctx.fill();
      };
      drawPoly(dCtx);
      drawPoly(rCtx);
      drawPoly(bCtx);
    }

    const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 1.5);
    return {
      map: finalizeSurfaceTex(diffCanvas, true, 0.62, maxAnisotropy),
      normalMap: finalizeSurfaceTex(normalCanvas, false, 0.62, maxAnisotropy),
      roughnessMap: finalizeSurfaceTex(roughCanvas, false, 0.62, maxAnisotropy),
    };
  }

  // studio-matte: refined fine architectural plaster
  dCtx.fillStyle = '#ecebe8';
  dCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dedede';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 2.4;
    const v = Math.floor(226 + rand() * 22);
    dCtx.fillStyle = `rgba(${v},${v - 1},${v - 2},0.16)`;
    dCtx.fillRect(x, y, r, r);
    bCtx.fillStyle = `rgba(${118 + Math.floor(rand() * 36)},128,128,0.22)`;
    bCtx.fillRect(x, y, r, r);
  }

  const normalCanvas = heightCanvasToNormalCanvas(bumpCanvas, 0.9);
  return {
    map: finalizeSurfaceTex(diffCanvas, true, 0.55, maxAnisotropy),
    normalMap: finalizeSurfaceTex(normalCanvas, false, 0.55, maxAnisotropy),
    roughnessMap: finalizeSurfaceTex(roughCanvas, false, 0.55, maxAnisotropy),
  };
}

/**
 * Generates an alpha-cutout gobo shadow map tuned to the active 360° HDRI environment.
 */
function createGoboAlphaTexture(
  hdri: PresentationHdriPreset
): THREE.CanvasTexture | null {
  if (hdri === 'studio') return null;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(
    hdri === 'park' || hdri === 'forest' ? 777 : hdri === 'city' ? 888 : 999
  );

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  if (hdri === 'park' || hdri === 'forest' || hdri === 'sunset') {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    const branchCount = hdri === 'forest' ? 9 : 6;
    for (let b = 0; b < branchCount; b++) {
      const startX = b % 2 === 0 ? 0 : size;
      const startY = (0.1 + rand() * 0.8) * size;
      const endX = size * (0.28 + rand() * 0.44);
      const endY = (0.15 + rand() * 0.7) * size;
      ctx.lineWidth = 5 + rand() * 7;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(
        (startX + endX) * 0.5,
        startY - 30 + rand() * 60,
        endX,
        endY
      );
      ctx.stroke();

      for (let l = 0; l < 11; l++) {
        const t = l / 10;
        const lx = startX + (endX - startX) * t + (rand() - 0.5) * 65;
        const ly = startY + (endY - startY) * t + (rand() - 0.5) * 65;
        if (Math.hypot(lx - size * 0.5, ly - size * 0.5) < 76) continue;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.beginPath();
        ctx.ellipse(0, 0, 14 + rand() * 18, 7 + rand() * 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  } else if (hdri === 'city') {
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(size * 0.5, size * 0.5);
    ctx.rotate(-0.28);
    ctx.translate(-size * 0.5, -size * 0.5);
    for (let y = -120; y < size + 120; y += 88) {
      if (Math.abs(y - size * 0.5) < 58) continue;
      ctx.fillRect(-100, y, size + 200, 20);
    }
    ctx.restore();
  } else if (hdri === 'lobby') {
    ctx.fillStyle = '#ffffff';
    const border = 52;
    ctx.fillRect(0, 0, size, border);
    ctx.fillRect(0, size - border, size, border);
    ctx.fillRect(0, 0, border, size);
    ctx.fillRect(size - border, 0, border, size);
    ctx.fillRect(size * 0.64, 0, 18, size);
    ctx.fillRect(0, size * 0.28, size, 16);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function GoboShadowCaster({
  sunPos,
  hdri,
}: {
  sunPos: [number, number, number];
  hdri: PresentationHdriPreset;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const goboTex = useMemo(() => createGoboAlphaTexture(hdri), [hdri]);

  const { invisibleMat, depthMat } = useMemo(() => {
    const invis = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const depth = goboTex
      ? new THREE.MeshDepthMaterial({
          depthPacking: THREE.RGBADepthPacking,
          alphaMap: goboTex,
          alphaTest: 0.5,
          side: THREE.DoubleSide,
        })
      : null;
    return { invisibleMat: invis, depthMat: depth };
  }, [goboTex]);

  useEffect(() => {
    return () => {
      goboTex?.dispose();
      invisibleMat.dispose();
      depthMat?.dispose();
    };
  }, [goboTex, invisibleMat, depthMat]);

  const goboPos: [number, number, number] = [
    sunPos[0] * 0.42,
    Math.max(1.2, sunPos[1] * 0.42),
    sunPos[2] * 0.42,
  ];

  useEffect(() => {
    if (meshRef.current) {
      meshRef.current.lookAt(0, 0.35, 0);
    }
  }, [goboPos[0], goboPos[1], goboPos[2]]);

  if (!goboTex || !depthMat) return null;

  return (
    <mesh
      ref={meshRef}
      position={goboPos}
      castShadow
      receiveShadow={false}
      material={invisibleMat}
      customDepthMaterial={depthMat}
    >
      <planeGeometry args={[12, 12]} />
    </mesh>
  );
}

/**
 * Safe Lightformer fallback used while the 360° HDRI loads or if offline.
 */
function FallbackLightformerEnvironment({
  lightCfg,
  sunPos,
  intensityScale,
}: {
  lightCfg: LightingPresetConfig;
  sunPos: [number, number, number];
  intensityScale: number;
}) {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer
        form="rect"
        intensity={0.85 * intensityScale}
        position={[0, 8.5, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[18, 18, 1]}
        color="#fafbfd"
      />
      <Lightformer
        form="rect"
        intensity={1.1 * intensityScale}
        position={[sunPos[0] * 0.65, Math.max(3, sunPos[1] * 0.65), sunPos[2] * 0.65]}
        target={[0, 0.5, 0]}
        scale={[10, 7, 1]}
        color={lightCfg.sunColor}
      />
      <Lightformer
        form="rect"
        intensity={lightCfg.rimIntensity * intensityScale}
        position={[-sunPos[0] * 0.7, 3.5, -sunPos[2] * 0.7]}
        target={[0, 0.5, 0]}
        scale={[11, 5.5, 1]}
        color={lightCfg.rimColor}
      />
    </Environment>
  );
}

class HdriErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode; resetKey: string },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

/**
 * Physical Beveled Table / Architectural Concrete Wall / Editorial Pedestal
 * with its top plane positioned flush at EXACTLY y = 0 so packaging and props rest cleanly on top
 * while revealing a realistic chamfered physical edge against the 360° bokeh HDRI background.
 */
function BeveledPhysicalTable({
  surfaceId,
  width,
  depth,
  textures,
}: {
  surfaceId: PresentationSurfaceId;
  width: number;
  depth: number;
  textures: SurfaceTextureBundle;
}) {
  const thickness =
    surfaceId === 'concrete-raw'
      ? 0.42
      : surfaceId === 'travertine' || surfaceId === 'terrazzo'
        ? 0.3
        : 0.24;
  const bevel = surfaceId === 'studio-matte' ? 0.018 : 0.032;

  const geometry = useMemo(() => {
    const hw = width * 0.5;
    const hd = depth * 0.5;
    const r = Math.min(0.18, width * 0.02);

    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hd);
    shape.lineTo(hw - r, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
    shape.lineTo(hw, hd - r);
    shape.quadraticCurveTo(hw, hd, hw - r, hd);
    shape.lineTo(-hw + r, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
    shape.lineTo(-hw, -hd + r);
    shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 4,
      curveSegments: 12,
    });

    // Rotate from XY extrusion (+Z depth) onto XZ plane (-Y depth) with top surface flush at y = 0
    geo.rotateX(Math.PI / 2);
    geo.translate(0, -bevel, 0);
    geo.computeVertexNormals();
    return geo;
  }, [width, depth, thickness, bevel]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  const materialTuning = useMemo(() => {
    switch (surfaceId) {
      case 'wood-oak':
        return {
          normalScale: new THREE.Vector2(0.45, 0.45),
          roughness: 0.78,
          envMapIntensity: 0.36,
        };
      case 'wood-walnut':
        return {
          normalScale: new THREE.Vector2(0.5, 0.5),
          roughness: 0.7,
          envMapIntensity: 0.42,
        };
      case 'concrete-raw':
        return {
          normalScale: new THREE.Vector2(0.65, 0.65),
          roughness: 0.94,
          envMapIntensity: 0.24,
        };
      case 'travertine':
        return {
          normalScale: new THREE.Vector2(0.48, 0.48),
          roughness: 0.64,
          envMapIntensity: 0.4,
        };
      case 'terrazzo':
        return {
          normalScale: new THREE.Vector2(0.32, 0.32),
          roughness: 0.54,
          envMapIntensity: 0.46,
        };
      case 'studio-matte':
      default:
        return {
          normalScale: new THREE.Vector2(0.2, 0.2),
          roughness: 0.9,
          envMapIntensity: 0.26,
        };
    }
  }, [surfaceId]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial
        map={textures.map}
        normalMap={textures.normalMap}
        normalScale={materialTuning.normalScale}
        roughnessMap={textures.roughnessMap}
        roughness={materialTuning.roughness}
        metalness={0}
        envMapIntensity={materialTuning.envMapIntensity}
      />
    </mesh>
  );
}

/**
 * Hyper-Realistic 3D Photoshoot Stage mounted ONLY when appScreen === 'presentation'.
 * - Real 360° HDRI photographic backgrounds with live Bokeh blur, 360° rotation, and intensity
 * - 1024px procedural PBR physical beveled tables / walls / pedestals
 * - 6 collision-free parametric 3D decorative props
 * - Multi-layer directional shadows + gobo shadow projection + dense ContactShadows
 * Cleanly unmounts and resets scene HDRI properties on return to Studio/Home.
 */
export function PresentationStage3D() {
  const dimensions = usePackagingStore((s) => s.dimensions);
  const presentationHdri = usePackagingStore((s) => s.presentationHdri);
  const presentationSurface = usePackagingStore((s) => s.presentationSurface);
  const presentationBokeh = usePackagingStore((s) => s.presentationBokeh);
  const presentationEnvRotation = usePackagingStore(
    (s) => s.presentationEnvRotation
  );
  const presentationBgIntensity = usePackagingStore(
    (s) => s.presentationBgIntensity
  );
  const presentationLighting = usePackagingStore((s) => s.presentationLighting);
  const presentationSunAngle = usePackagingStore((s) => s.presentationSunAngle);
  const presentationLightIntensity = usePackagingStore(
    (s) => s.presentationLightIntensity
  );
  const presentationEnvShadows = usePackagingStore(
    (s) => s.presentationEnvShadows
  );
  const presentationProps = usePackagingStore((s) => s.presentationProps);

  const { scene, gl } = useThree();
  const dirLightRef = useRef<THREE.DirectionalLight>(null);

  const maxAnisotropy = useMemo(
    () => Math.min(16, gl.capabilities.getMaxAnisotropy()),
    [gl]
  );

  // Disable Studio distance fog while in Presentation Mode so the 360° HDRI renders crisp,
  // and cleanly reset HDRI background properties when exiting Presentation Mode.
  useEffect(() => {
    scene.fog = null;
    return () => {
      scene.backgroundBlurriness = 0;
      scene.backgroundIntensity = 1;
      scene.backgroundRotation.set(0, 0, 0);
      scene.environmentRotation.set(0, 0, 0);
    };
  }, [scene]);

  const lightCfg = LIGHTING_CONFIGS[presentationLighting];

  const surfaceTextures = useMemo(
    () => createHighResSurfaceTextures(presentationSurface, maxAnisotropy),
    [presentationSurface, maxAnisotropy]
  );

  useEffect(() => {
    return () => {
      surfaceTextures.map.dispose();
      surfaceTextures.normalMap.dispose();
      surfaceTextures.roughnessMap.dispose();
    };
  }, [surfaceTextures]);

  const sunPos = useMemo<[number, number, number]>(() => {
    const az = THREE.MathUtils.degToRad(presentationSunAngle);
    const el = THREE.MathUtils.degToRad(lightCfg.elevationDeg);
    const dist = 10.5;
    const horiz = Math.cos(el) * dist;
    return [
      Math.sin(az) * horiz,
      Math.max(1.6, Math.sin(el) * dist),
      -Math.cos(az) * horiz,
    ];
  }, [presentationSunAngle, lightCfg.elevationDeg]);

  const envRotation = useMemo(
    () => new THREE.Euler(0, THREE.MathUtils.degToRad(presentationEnvRotation), 0),
    [presentationEnvRotation]
  );

  const hasActiveProps = useMemo(
    () => Object.values(presentationProps).some(Boolean),
    [presentationProps]
  );

  // Calibrate shadow camera frustum tightly to the active packaging + props so 2048×2048 shadow map has maximum sharpness
  const shadowExtent = useMemo(() => {
    const bw = dimensions.width * MM_TO_UNITS;
    const bh = dimensions.height * MM_TO_UNITS;
    const bd = dimensions.depth * MM_TO_UNITS;
    const maxSpan = Math.max(bw, bh, bd);
    return Math.min(5.6, Math.max(1.8, maxSpan * 1.9 + (hasActiveProps ? 1.85 : 0.95)));
  }, [dimensions.width, dimensions.height, dimensions.depth, hasActiveProps]);

  useEffect(() => {
    const light = dirLightRef.current;
    if (!light) return;
    light.shadow.camera.left = -shadowExtent;
    light.shadow.camera.right = shadowExtent;
    light.shadow.camera.top = shadowExtent;
    light.shadow.camera.bottom = -shadowExtent;
    light.shadow.camera.near = 0.5;
    light.shadow.camera.far = 26;
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.needsUpdate = true;
  }, [shadowExtent, sunPos, presentationLighting]);

  // Grounded tabletop proportions so the beveled edge sits close to the 360° background (no distant floating island)
  const tableSize = useMemo(() => {
    const bw = dimensions.width * MM_TO_UNITS;
    const bd = dimensions.depth * MM_TO_UNITS;
    const minW = presentationSurface === 'studio-matte' ? 9.6 : 7.0;
    const minD = presentationSurface === 'studio-matte' ? 7.2 : 3.6;
    return {
      width: Math.max(minW, bw * 4.0 + 3.2),
      depth: Math.max(minD, bd * 2.8 + 2.0),
    };
  }, [dimensions.width, dimensions.depth, presentationSurface]);

  const scaledSun = lightCfg.sunIntensity * presentationLightIntensity;
  const scaledHemi =
    lightCfg.hemiIntensity * (0.65 + presentationLightIntensity * 0.35);
  const envIntensity = lightCfg.envMultiplier * presentationLightIntensity;

  const fallbackEnv = (
    <FallbackLightformerEnvironment
      lightCfg={lightCfg}
      sunPos={sunPos}
      intensityScale={presentationLightIntensity}
    />
  );

  // Direct crisp 360° HDRI mapping (0.00 = razor sharp, 0.08 default = natural crisp photographic DOF, up to 0.65)
  const perceptualBlur = presentationBokeh * 0.3;

  return (
    <group name="presentation-stage-root">
      {/* Real 360° Photographic HDRI Environment & Dynamic Sunlight Rig */}
      <group name="presentation-lights">
        <hemisphereLight
          args={[lightCfg.hemiSky, lightCfg.hemiGround, scaledHemi]}
        />

        <directionalLight
          ref={dirLightRef}
          position={sunPos}
          intensity={scaledSun}
          color={lightCfg.sunColor}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-near={0.5}
          shadow-camera-far={26}
          shadow-camera-left={-shadowExtent}
          shadow-camera-right={shadowExtent}
          shadow-camera-top={shadowExtent}
          shadow-camera-bottom={-shadowExtent}
          shadow-bias={-0.00015}
          shadow-normalBias={0.007}
          shadow-radius={lightCfg.shadowRadius}
        />

        <HdriErrorBoundary fallback={fallbackEnv} resetKey={presentationHdri}>
          <Suspense fallback={fallbackEnv}>
            <Environment
              preset={presentationHdri}
              background
              backgroundBlurriness={perceptualBlur}
              backgroundIntensity={presentationBgIntensity}
              backgroundRotation={envRotation}
              environmentRotation={envRotation}
              environmentIntensity={envIntensity}
            />
          </Suspense>
        </HdriErrorBoundary>
      </group>

      {/* Physical Beveled Table, Decorative 3D Props, Contact Shadows & Gobo Caster (hidden during Cutout PNG) */}
      <group name="presentation-stage-env">
        <BeveledPhysicalTable
          surfaceId={presentationSurface}
          width={tableSize.width}
          depth={tableSize.depth}
          textures={surfaceTextures}
        />

        {/* 6 Collision-Free Parametric Decorative 3D Props */}
        <PresentationProps3D />

        {/* Subtle Contact Shadows grounding the immediate base of hero packaging + props without overpowering real directional cast shadows */}
        <ContactShadows
          position={[0, 0.0012, 0]}
          opacity={presentationLighting === 'studio-dramatic' ? 0.48 : 0.36}
          scale={Math.max(8, tableSize.width * 1.05)}
          blur={presentationLighting === 'noon' ? 1.65 : 2.1}
          far={2.6}
          resolution={512}
          color={
            presentationLighting === 'golden-hour' ? '#26170d' : '#141820'
          }
        />

        {/* Real-Time Environment Gobo Shadows (dappled leaves / slats / window frame) */}
        {presentationEnvShadows && (
          <GoboShadowCaster sunPos={sunPos} hdri={presentationHdri} />
        )}
      </group>
    </group>
  );
}
