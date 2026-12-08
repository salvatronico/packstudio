import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import {
  usePackagingStore,
  type PresentationLightingId,
  type PresentationSceneId,
} from '../store/usePackagingStore';

interface SurfaceTextureBundle {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

interface LightingPresetConfig {
  elevationDeg: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  shadowRadius: number;
  rimColor: string;
  rimIntensity: number;
  fillColor: string;
  fillIntensity: number;
  topColor: string;
  topIntensity: number;
  bgTint: [string, string, string]; // [zenith, horizon, lower]
}

const LIGHTING_CONFIGS: Record<PresentationLightingId, LightingPresetConfig> = {
  noon: {
    elevationDeg: 65,
    sunColor: '#fffdf7',
    sunIntensity: 1.95,
    hemiSky: '#dfeeff',
    hemiGround: '#d8d2c8',
    hemiIntensity: 0.72,
    shadowRadius: 3.2,
    rimColor: '#eef6ff',
    rimIntensity: 0.45,
    fillColor: '#dcecff',
    fillIntensity: 0.65,
    topColor: '#ffffff',
    topIntensity: 0.85,
    bgTint: ['#b8d4ee', '#dce8ef', '#c9d2cc'],
  },
  'golden-hour': {
    elevationDeg: 17,
    sunColor: '#ff9e4f',
    sunIntensity: 2.35,
    hemiSky: '#ffd9b3',
    hemiGround: '#7a5c44',
    hemiIntensity: 0.52,
    shadowRadius: 2.8,
    rimColor: '#ffae52',
    rimIntensity: 2.1,
    fillColor: '#b9c8e8',
    fillIntensity: 0.42,
    topColor: '#ffe8cc',
    topIntensity: 0.48,
    bgTint: ['#d9a273', '#f2cba0', '#8d745a'],
  },
  morning: {
    elevationDeg: 35,
    sunColor: '#f2f6ff',
    sunIntensity: 1.45,
    hemiSky: '#eaf2ff',
    hemiGround: '#dedbd4',
    hemiIntensity: 0.82,
    shadowRadius: 5.2,
    rimColor: '#ffffff',
    rimIntensity: 0.55,
    fillColor: '#e9f0ff',
    fillIntensity: 0.78,
    topColor: '#f9fbff',
    topIntensity: 0.82,
    bgTint: ['#cfe0f0', '#e8eef2', '#d7dad8'],
  },
  'studio-dramatic': {
    elevationDeg: 30,
    sunColor: '#fff6ea',
    sunIntensity: 2.25,
    hemiSky: '#8c96ab',
    hemiGround: '#24252a',
    hemiIntensity: 0.28,
    shadowRadius: 2.2,
    rimColor: '#d9e7ff',
    rimIntensity: 1.85,
    fillColor: '#6f7c94',
    fillIntensity: 0.25,
    topColor: '#dbe2ee',
    topIntensity: 0.3,
    bgTint: ['#1c1e24', '#2a2d35', '#17181d'],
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

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates procedural PBR Diffuse + Bump + Roughness canvas textures for each surface
 * with zero external network dependencies.
 */
function createSurfaceTextures(sceneId: PresentationSceneId): SurfaceTextureBundle {
  const size = 512;
  const diffCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  diffCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  diffCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const dCtx = diffCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const rand = seededRand(
    sceneId === 'wood-park'
      ? 101
      : sceneId === 'concrete-urban'
        ? 202
        : sceneId === 'travertine-editorial'
          ? 303
          : 404
  );

  if (sceneId === 'wood-park') {
    const planks = 4;
    const plankH = size / planks;
    const plankTones = [
      [176, 134, 96],
      [164, 122, 85],
      [183, 141, 102],
      [170, 127, 89],
    ];

    for (let p = 0; p < planks; p++) {
      const y0 = p * plankH;
      const [br, bg, bb] = plankTones[p];
      dCtx.fillStyle = `rgb(${br},${bg},${bb})`;
      dCtx.fillRect(0, y0, size, plankH);

      bCtx.fillStyle = '#929292';
      bCtx.fillRect(0, y0, size, plankH);

      rCtx.fillStyle = '#b4b4b4';
      rCtx.fillRect(0, y0, size, plankH);

      // Organic flowing wood grain fibers
      const phase = rand() * Math.PI * 2;
      const knotX = (0.18 + rand() * 0.64) * size;
      const knotY = y0 + (0.25 + rand() * 0.5) * plankH;

      for (let i = 0; i < 68; i++) {
        const baseY = y0 + (i / 68) * plankH;
        const dark = rand() > 0.45;
        const alpha = 0.05 + rand() * 0.14;
        dCtx.strokeStyle = dark
          ? `rgba(74, 46, 24, ${alpha})`
          : `rgba(222, 184, 140, ${alpha * 0.65})`;
        dCtx.lineWidth = 0.7 + rand() * 1.9;

        bCtx.strokeStyle = dark
          ? `rgba(55, 55, 55, ${alpha * 1.4})`
          : `rgba(185, 185, 185, ${alpha})`;
        bCtx.lineWidth = dCtx.lineWidth;

        rCtx.strokeStyle = dark
          ? `rgba(220, 220, 220, ${alpha * 1.1})`
          : `rgba(145, 145, 145, ${alpha * 0.9})`;
        rCtx.lineWidth = dCtx.lineWidth;

        dCtx.beginPath();
        bCtx.beginPath();
        rCtx.beginPath();
        for (let x = 0; x <= size; x += 16) {
          const distKnot = Math.hypot(x - knotX, baseY - knotY);
          const knotPush =
            distKnot < 48 ? Math.sin((1 - distKnot / 48) * Math.PI) * 5.5 : 0;
          const wave =
            Math.sin((x / size) * Math.PI * 2 + phase + i * 0.17) * 2.2 +
            knotPush;
          const yy = Math.max(y0 + 1, Math.min(y0 + plankH - 1, baseY + wave));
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

      // Subtle plank bevel groove / seam
      dCtx.fillStyle = 'rgba(52, 33, 18, 0.52)';
      dCtx.fillRect(0, y0, size, 2.5);
      dCtx.fillStyle = 'rgba(235, 206, 170, 0.14)';
      dCtx.fillRect(0, y0 + 2.5, size, 1.5);

      bCtx.fillStyle = '#1f1f1f';
      bCtx.fillRect(0, y0, size, 3);

      rCtx.fillStyle = '#f2f2f2';
      rCtx.fillRect(0, y0, size, 3.5);
    }

    return {
      map: finalizeTexture(diffCanvas, true, 3.2, 2.4),
      bumpMap: finalizeTexture(bumpCanvas, false, 3.2, 2.4),
      roughnessMap: finalizeTexture(roughCanvas, false, 3.2, 2.4),
    };
  }

  if (sceneId === 'concrete-urban') {
    dCtx.fillStyle = '#a9adb2';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#d4d4d4';
    rCtx.fillRect(0, 0, size, size);

    // Soft concrete trowel clouds & tonal mottling
    for (let i = 0; i < 160; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const rad = 18 + rand() * 68;
      const bright = rand() > 0.5;
      const grad = dCtx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      grad.addColorStop(
        0,
        bright ? 'rgba(220,224,228,0.09)' : 'rgba(92,96,102,0.09)'
      );
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      dCtx.fillStyle = grad;
      dCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

      const rGrad = rCtx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      rGrad.addColorStop(
        0,
        bright ? 'rgba(195,195,195,0.18)' : 'rgba(245,245,245,0.18)'
      );
      rGrad.addColorStop(1, 'rgba(0,0,0,0)');
      rCtx.fillStyle = rGrad;
      rCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }

    // Fine mineral aggregate speckles & architectural air pinholes
    for (let i = 0; i < 2400; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.5 + rand() * 1.6;
      const isPore = rand() < 0.08;
      if (isPore) {
        dCtx.fillStyle = 'rgba(72,76,82,0.45)';
        bCtx.fillStyle = 'rgba(25,25,25,0.85)';
        rCtx.fillStyle = 'rgba(252,252,252,0.9)';
      } else {
        const v = Math.floor(135 + rand() * 65);
        dCtx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.22)`;
        bCtx.fillStyle = `rgba(${v},${v},${v},0.3)`;
        rCtx.fillStyle = `rgba(${195 + Math.floor(rand() * 50)},200,200,0.22)`;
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

    // Subtle architectural expansion seam
    dCtx.fillStyle = 'rgba(76, 80, 86, 0.25)';
    dCtx.fillRect(0, size * 0.5, size, 1.5);
    bCtx.fillStyle = 'rgba(40, 40, 40, 0.6)';
    bCtx.fillRect(0, size * 0.5, size, 2);

    return {
      map: finalizeTexture(diffCanvas, true, 3.0, 3.0),
      bumpMap: finalizeTexture(bumpCanvas, false, 3.0, 3.0),
      roughnessMap: finalizeTexture(roughCanvas, false, 3.0, 3.0),
    };
  }

  if (sceneId === 'travertine-editorial') {
    dCtx.fillStyle = '#e7ded0';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#8e8e8e';
    rCtx.fillRect(0, 0, size, size);

    // Sedimentary travertine / warm limestone veins
    for (let i = 0; i < 85; i++) {
      const y = rand() * size;
      const bandH = 2 + rand() * 14;
      const warm = rand() > 0.42;
      const alpha = 0.05 + rand() * 0.14;
      dCtx.fillStyle = warm
        ? `rgba(186, 165, 138, ${alpha})`
        : `rgba(248, 244, 236, ${alpha * 1.15})`;
      dCtx.beginPath();
      dCtx.moveTo(0, y);
      for (let x = 0; x <= size; x += 24) {
        const dy = Math.sin((x / size) * Math.PI * 2 + i * 0.9) * (3 + rand() * 2);
        dCtx.lineTo(x, y + dy);
      }
      dCtx.lineTo(size, y + bandH);
      dCtx.lineTo(0, y + bandH);
      dCtx.closePath();
      dCtx.fill();

      rCtx.fillStyle = warm
        ? `rgba(175, 175, 175, ${alpha * 1.4})`
        : `rgba(110, 110, 110, ${alpha * 1.1})`;
      rCtx.fillRect(0, y, size, bandH * 0.7);
    }

    // Fine elongated travertine mineral pores
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 3 + rand() * 11;
      const h = 0.7 + rand() * 1.4;
      dCtx.fillStyle = 'rgba(155, 136, 112, 0.25)';
      dCtx.fillRect(x, y, w, h);
      bCtx.fillStyle = 'rgba(42, 42, 42, 0.55)';
      bCtx.fillRect(x, y, w, h);
      rCtx.fillStyle = 'rgba(235, 235, 235, 0.7)';
      rCtx.fillRect(x, y, w, h);
    }

    return {
      map: finalizeTexture(diffCanvas, true, 2.4, 2.4),
      bumpMap: finalizeTexture(bumpCanvas, false, 2.4, 2.4),
      roughnessMap: finalizeTexture(roughCanvas, false, 2.4, 2.4),
    };
  }

  // minimal-gallery: refined architectural fine matte plaster
  dCtx.fillStyle = '#ecebe7';
  dCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 2.0;
    const v = Math.floor(225 + rand() * 24);
    dCtx.fillStyle = `rgba(${v},${v - 1},${v - 3},0.16)`;
    dCtx.fillRect(x, y, r, r);
    bCtx.fillStyle = `rgba(${120 + Math.floor(rand() * 32)},128,128,0.22)`;
    bCtx.fillRect(x, y, r, r);
  }

  return {
    map: finalizeTexture(diffCanvas, true, 3.0, 3.0),
    bumpMap: finalizeTexture(bumpCanvas, false, 3.0, 3.0),
    roughnessMap: finalizeTexture(roughCanvas, false, 3.0, 3.0),
  };
}

/**
 * Generates an out-of-focus atmospheric bokeh backdrop dome texture per scene & lighting mood.
 */
function createBackdropDomeTexture(
  sceneId: PresentationSceneId,
  lightingId: PresentationLightingId
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const cfg = LIGHTING_CONFIGS[lightingId];
  const rand = seededRand(sceneId.length * 97 + lightingId.length * 31);

  const grad = ctx.createLinearGradient(0, 0, 0, h);

  if (sceneId === 'wood-park') {
    if (lightingId === 'studio-dramatic') {
      grad.addColorStop(0, '#1e2820');
      grad.addColorStop(0.45, '#2b3828');
      grad.addColorStop(0.68, '#232820');
      grad.addColorStop(1, '#151814');
    } else if (lightingId === 'golden-hour') {
      grad.addColorStop(0, '#c89b6e');
      grad.addColorStop(0.38, '#e8c494');
      grad.addColorStop(0.58, '#8fa06b');
      grad.addColorStop(1, '#4c5b3b');
    } else {
      grad.addColorStop(0, '#bdd8ec');
      grad.addColorStop(0.36, '#dcece4');
      grad.addColorStop(0.56, '#9cb588');
      grad.addColorStop(1, '#5d7450');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Soft photographic foliage & sunlit bokeh orbs in the background horizon band
    for (let i = 0; i < 75; i++) {
      const cx = rand() * w;
      const cy = h * (0.28 + rand() * 0.42);
      const r = 18 + rand() * 72;
      const isHighlight = rand() > 0.6;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      if (isHighlight) {
        const col =
          lightingId === 'golden-hour'
            ? 'rgba(255, 224, 168, 0.24)'
            : lightingId === 'studio-dramatic'
              ? 'rgba(180, 210, 170, 0.08)'
              : 'rgba(255, 254, 240, 0.25)';
        g.addColorStop(0, col);
        g.addColorStop(0.65, col.replace(/0\.\d+\)/, '0.07)'));
        g.addColorStop(1, 'rgba(0,0,0,0)');
      } else {
        const col =
          lightingId === 'golden-hour'
            ? 'rgba(84, 108, 60, 0.22)'
            : 'rgba(72, 105, 66, 0.22)';
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  } else if (sceneId === 'concrete-urban') {
    if (lightingId === 'studio-dramatic') {
      grad.addColorStop(0, '#1b1f27');
      grad.addColorStop(0.52, '#2a303b');
      grad.addColorStop(1, '#191b20');
    } else if (lightingId === 'golden-hour') {
      grad.addColorStop(0, '#c69e82');
      grad.addColorStop(0.42, '#ebd1b7');
      grad.addColorStop(0.62, '#a79e96');
      grad.addColorStop(1, '#6f6c69');
    } else {
      grad.addColorStop(0, '#c2d6e8');
      grad.addColorStop(0.42, '#e2e9ef');
      grad.addColorStop(0.6, '#b7c1be');
      grad.addColorStop(1, '#8c9296');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Out-of-focus soft urban architecture silhouettes + park canopy hints
    for (let i = 0; i < 26; i++) {
      const bx = rand() * w;
      const bw = 36 + rand() * 84;
      const bh = 55 + rand() * 115;
      const by = h * 0.56 - bh * 0.65;
      ctx.fillStyle =
        lightingId === 'studio-dramatic'
          ? 'rgba(18, 20, 26, 0.28)'
          : 'rgba(128, 136, 146, 0.14)';
      ctx.fillRect(bx, by, bw, bh);
    }
    for (let i = 0; i < 36; i++) {
      const cx = rand() * w;
      const cy = h * (0.48 + rand() * 0.18);
      const r = 24 + rand() * 58;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(
        0,
        lightingId === 'studio-dramatic'
          ? 'rgba(65, 82, 68, 0.14)'
          : 'rgba(116, 138, 108, 0.16)'
      );
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  } else if (sceneId === 'travertine-editorial') {
    if (lightingId === 'studio-dramatic') {
      grad.addColorStop(0, '#23201e');
      grad.addColorStop(0.55, '#332e2a');
      grad.addColorStop(1, '#1e1b19');
    } else if (lightingId === 'golden-hour') {
      grad.addColorStop(0, '#e9d3ba');
      grad.addColorStop(0.52, '#f4e3cf');
      grad.addColorStop(1, '#cbb399');
    } else {
      grad.addColorStop(0, '#ebe5dc');
      grad.addColorStop(0.5, '#f3efe8');
      grad.addColorStop(1, '#dcd5c9');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else {
    // minimal-gallery
    if (lightingId === 'studio-dramatic') {
      grad.addColorStop(0, '#181a20');
      grad.addColorStop(0.5, '#252831');
      grad.addColorStop(1, '#14151a');
    } else if (lightingId === 'golden-hour') {
      grad.addColorStop(0, '#ead8c5');
      grad.addColorStop(0.5, '#f5ebe0');
      grad.addColorStop(1, '#dfd2c3');
    } else {
      grad.addColorStop(0, cfg.bgTint[0] === '#cfe0f0' ? '#e6ebf0' : '#eaedf2');
      grad.addColorStop(0.5, '#f5f6f8');
      grad.addColorStop(1, '#e4e6eb');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an alpha-cutout gobo shadow map:
 * - wood-park: organic dappled tree leaves & branches
 * - concrete-urban: architectural linear slats / railing bars
 * - travertine-editorial: classic editorial window frame & mullions
 */
function createGoboAlphaTexture(
  sceneId: PresentationSceneId
): THREE.CanvasTexture | null {
  if (sceneId === 'minimal-gallery') return null;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(sceneId === 'wood-park' ? 777 : 888);

  // Black = transparent (sunlight passes through); White = opaque shadow caster
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  if (sceneId === 'wood-park') {
    // Organic canopy border & dappled leaf clusters casting natural shadows around & across the scene
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    for (let b = 0; b < 7; b++) {
      const startX = b < 4 ? 0 : size;
      const startY = (0.1 + rand() * 0.8) * size;
      const endX = size * (0.28 + rand() * 0.44);
      const endY = (0.15 + rand() * 0.7) * size;
      ctx.lineWidth = 6 + rand() * 8;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(
        (startX + endX) * 0.5,
        startY - 30 + rand() * 60,
        endX,
        endY
      );
      ctx.stroke();

      // Leaves along the branch (leaving bright sunlight pockets in the center!)
      for (let l = 0; l < 11; l++) {
        const t = l / 10;
        const lx = startX + (endX - startX) * t + (rand() - 0.5) * 65;
        const ly = startY + (endY - startY) * t + (rand() - 0.5) * 65;
        // Keep central hero spotlight mostly open so packaging catches clean sunlight
        if (Math.hypot(lx - size * 0.5, ly - size * 0.5) < 72) continue;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.beginPath();
        ctx.ellipse(0, 0, 14 + rand() * 18, 7 + rand() * 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  } else if (sceneId === 'concrete-urban') {
    // Clean architectural linear pergola / urban balustrade shadow slats
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(size * 0.5, size * 0.5);
    ctx.rotate(-0.28);
    ctx.translate(-size * 0.5, -size * 0.5);
    for (let y = -120; y < size + 120; y += 84) {
      // Leave a wider sunlit center band for the hero packaging
      if (Math.abs(y - size * 0.5) < 55) continue;
      ctx.fillRect(-100, y, size + 200, 22);
    }
    ctx.restore();
  } else if (sceneId === 'travertine-editorial') {
    // Editorial tall window frame + cross mullions
    ctx.fillStyle = '#ffffff';
    const border = 56;
    ctx.fillRect(0, 0, size, border);
    ctx.fillRect(0, size - border, size, border);
    ctx.fillRect(0, 0, border, size);
    ctx.fillRect(size - border, 0, border, size);
    // Offset cross mullions so one crisp diagonal bar crosses behind/beside the box
    ctx.fillRect(size * 0.62, 0, 20, size);
    ctx.fillRect(0, size * 0.28, size, 18);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Invisible-to-camera Gobo Shadow Caster that projects real dappled leaves,
 * architectural slats, or window mullion shadows onto both the packaging and stage surface.
 */
function GoboShadowCaster({
  sunPos,
  sceneId,
}: {
  sunPos: [number, number, number];
  sceneId: PresentationSceneId;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const goboTex = useMemo(() => createGoboAlphaTexture(sceneId), [sceneId]);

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
 * Real-Time 3D Photoshoot Stage mounted ONLY when appScreen === 'presentation'.
 * - `presentation-lights`: directional sun, hemisphere bounce, and Lightformer IBL (kept active during AI cutout capture).
 * - `presentation-stage-env`: procedural PBR table/wall surface, bokeh backdrop dome, ContactShadows, and gobo caster
 *   (cleanly hidden during AI transparent cutout capture and fully disposed on unmount).
 */
export function PresentationStage3D() {
  const presentationScene = usePackagingStore((s) => s.presentationScene);
  const presentationLighting = usePackagingStore((s) => s.presentationLighting);
  const presentationSunAngle = usePackagingStore((s) => s.presentationSunAngle);
  const presentationLightIntensity = usePackagingStore(
    (s) => s.presentationLightIntensity
  );
  const presentationEnvShadows = usePackagingStore(
    (s) => s.presentationEnvShadows
  );

  const lightCfg = LIGHTING_CONFIGS[presentationLighting];

  const surfaceTextures = useMemo(
    () => createSurfaceTextures(presentationScene),
    [presentationScene]
  );

  const domeTexture = useMemo(
    () => createBackdropDomeTexture(presentationScene, presentationLighting),
    [presentationScene, presentationLighting]
  );

  useEffect(() => {
    return () => {
      surfaceTextures.map.dispose();
      surfaceTextures.bumpMap.dispose();
      surfaceTextures.roughnessMap.dispose();
    };
  }, [surfaceTextures]);

  useEffect(() => {
    return () => domeTexture.dispose();
  }, [domeTexture]);

  // Compute dynamic directional sun vector from lighting elevation + user's 0..360° sun angle
  const sunPos = useMemo<[number, number, number]>(() => {
    const az = THREE.MathUtils.degToRad(presentationSunAngle);
    const el = THREE.MathUtils.degToRad(lightCfg.elevationDeg);
    const dist = 11.5;
    const horiz = Math.cos(el) * dist;
    return [
      Math.sin(az) * horiz,
      Math.max(1.8, Math.sin(el) * dist),
      -Math.cos(az) * horiz,
    ];
  }, [presentationSunAngle, lightCfg.elevationDeg]);

  // Opposite rim light position for golden-hour / dramatic backlighting
  const rimPos = useMemo<[number, number, number]>(
    () => [-sunPos[0] * 0.72, Math.max(2.2, sunPos[1] * 0.55), -sunPos[2] * 0.72],
    [sunPos]
  );

  const surfaceProps = useMemo(() => {
    switch (presentationScene) {
      case 'wood-park':
        return {
          bumpScale: 0.012,
          roughness: 0.72,
          envMapIntensity: 0.35,
          edgeColor: '#7a583a',
        };
      case 'concrete-urban':
        return {
          bumpScale: 0.014,
          roughness: 0.92,
          envMapIntensity: 0.25,
          edgeColor: '#8d9298',
        };
      case 'travertine-editorial':
        return {
          bumpScale: 0.008,
          roughness: 0.58,
          envMapIntensity: 0.44,
          edgeColor: '#cfc5b5',
        };
      case 'minimal-gallery':
      default:
        return {
          bumpScale: 0.003,
          roughness: 0.88,
          envMapIntensity: 0.26,
          edgeColor: '#d9d8d3',
        };
    }
  }, [presentationScene]);

  const scaledSun = lightCfg.sunIntensity * presentationLightIntensity;
  const scaledHemi =
    lightCfg.hemiIntensity * (0.65 + presentationLightIntensity * 0.35);

  return (
    <group name="presentation-stage-root">
      {/* Dynamic Photoshoot Lighting Rig (stays ON when capturing pre-lit AI product cutout) */}
      <group name="presentation-lights">
        <hemisphereLight
          args={[lightCfg.hemiSky, lightCfg.hemiGround, scaledHemi]}
        />

        <directionalLight
          position={sunPos}
          intensity={scaledSun}
          color={lightCfg.sunColor}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-near={1}
          shadow-camera-far={38}
          shadow-camera-left={-9.5}
          shadow-camera-right={9.5}
          shadow-camera-top={9.5}
          shadow-camera-bottom={-9.5}
          shadow-bias={-0.00025}
          shadow-normalBias={0.02}
          shadow-radius={lightCfg.shadowRadius}
        />

        <Environment resolution={256} frames={1}>
          {/* Overhead sky / ceiling panel */}
          <Lightformer
            form="rect"
            intensity={lightCfg.topIntensity * presentationLightIntensity}
            position={[0, 8.5, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[18, 18, 1]}
            color={lightCfg.topColor}
          />
          {/* Key soft reflection synced with sun azimuth */}
          <Lightformer
            form="rect"
            intensity={0.95 * presentationLightIntensity}
            position={[sunPos[0] * 0.65, Math.max(3, sunPos[1] * 0.65), sunPos[2] * 0.65]}
            target={[0, 0.5, 0]}
            scale={[10, 7, 1]}
            color={lightCfg.sunColor}
          />
          {/* Sculptural Rim / Backlight (especially rich in Golden Hour & Dramatic) */}
          <Lightformer
            form="rect"
            intensity={lightCfg.rimIntensity * presentationLightIntensity}
            position={rimPos}
            target={[0, 0.6, 0]}
            scale={[11, 5.5, 1]}
            color={lightCfg.rimColor}
          />
          {/* Soft opposing fill bounce */}
          <Lightformer
            form="rect"
            intensity={lightCfg.fillIntensity * presentationLightIntensity}
            position={[-sunPos[2] * 0.6, 4.0, sunPos[0] * 0.6]}
            target={[0, 0.5, 0]}
            scale={[12, 7, 1]}
            color={lightCfg.fillColor}
          />
          {/* Ground bounce */}
          <Lightformer
            form="rect"
            intensity={0.34}
            position={[0, -4.5, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[20, 20, 1]}
            color={lightCfg.hemiGround}
          />
        </Environment>
      </group>

      {/* Stage Surface, Atmospheric Bokeh Dome, Contact Shadows & Gobo Shadows (hidden during AI cutout) */}
      <group name="presentation-stage-env">
        {/* Out-of-Focus Atmospheric Backdrop Sphere */}
        <mesh scale={[55, 55, 55]}>
          <sphereGeometry args={[1, 48, 32]} />
          <meshBasicMaterial
            map={domeTexture}
            side={THREE.BackSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        {/* Primary Table / Wall / Plinth Surface with Top Plane Flush at y = 0 */}
        <mesh position={[0, -0.22, 0]} receiveShadow>
          <boxGeometry
            args={
              presentationScene === 'concrete-urban'
                ? [16, 0.44, 9.2]
                : presentationScene === 'wood-park'
                  ? [18, 0.44, 11.5]
                  : [24, 0.44, 24]
            }
          />
          <meshStandardMaterial
            map={surfaceTextures.map}
            bumpMap={surfaceTextures.bumpMap}
            bumpScale={surfaceProps.bumpScale}
            roughnessMap={surfaceTextures.roughnessMap}
            roughness={surfaceProps.roughness}
            metalness={0}
            envMapIntensity={surfaceProps.envMapIntensity}
          />
        </mesh>

        {/* Subtle beveled architectural trim lip on urban concrete parapet */}
        {presentationScene === 'concrete-urban' && (
          <mesh position={[0, -0.02, -4.62]} receiveShadow>
            <boxGeometry args={[16.04, 0.04, 0.06]} />
            <meshStandardMaterial
              color={surfaceProps.edgeColor}
              roughness={0.92}
              metalness={0}
            />
          </mesh>
        )}

        {/* Grounded Photographic Contact Shadows on y = 0 */}
        <ContactShadows
          position={[0, 0.001, 0]}
          opacity={presentationLighting === 'studio-dramatic' ? 0.62 : 0.44}
          scale={12}
          blur={presentationLighting === 'noon' ? 1.8 : 2.35}
          far={4.2}
          resolution={512}
          color={
            presentationLighting === 'golden-hour' ? '#2c1e12' : '#181c24'
          }
        />

        {/* Real-Time Environment Gobo Shadows (dappled leaves / slats / window frame) */}
        {presentationEnvShadows && (
          <GoboShadowCaster sunPos={sunPos} sceneId={presentationScene} />
        )}
      </group>
    </group>
  );
}
