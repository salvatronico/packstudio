import * as THREE from 'three';
import type { DielineLayout, DielinePanelSpec } from '../packaging/types';
import { panelLocalToGlobal2D } from '../packaging/sharedGeometry';

export type InkMode = 'opaque' | 'direct';

function computeCanvasSize(
  widthMm: number,
  heightMm: number,
  maxSidePx: number
): { cw: number; ch: number; scale: number } {
  const scale = maxSidePx / Math.max(widthMm, heightMm);
  return {
    cw: Math.max(256, Math.round(widthMm * scale)),
    ch: Math.max(256, Math.round(heightMm * scale)),
    scale,
  };
}

function tracePanelContour(
  ctx: CanvasRenderingContext2D,
  panel: DielinePanelSpec,
  scale: number
) {
  ctx.beginPath();
  panel.contourLocal.forEach((pt, idx) => {
    const g = panelLocalToGlobal2D(panel, pt);
    const gx = g.x * scale;
    const gy = g.y * scale;
    if (idx === 0) ctx.moveTo(gx, gy);
    else ctx.lineTo(gx, gy);
  });
  ctx.closePath();
}

/**
 * Format-agnostic UV Guide / Checker CanvasTexture aligned 1:1 with any DielineLayout.
 */
export function createGuideTexture(
  layout: DielineLayout,
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const { boundingBox, panelList } = layout;
  const { cw, ch, scale } = computeCanvasSize(
    boundingBox.width,
    boundingBox.height,
    2048
  );

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, cw, ch);

  // Subtle 10mm alignment grid across the full dieline
  const gridStepPx = 10 * scale;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = Math.max(1, scale * 0.16);
  ctx.beginPath();
  for (let x = 0; x <= cw; x += gridStepPx) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ch);
  }
  for (let y = 0; y <= ch; y += gridStepPx) {
    ctx.moveTo(0, y);
    ctx.lineTo(cw, y);
  }
  ctx.stroke();

  // Fill each panel with soft color coding + orientation arrow + dimensions
  for (const panel of panelList) {
    const guide = panel.guide;
    const accent = guide.accentHex;

    ctx.save();
    tracePanelContour(ctx, panel, scale);
    ctx.fillStyle = guide.fillHex;
    ctx.fill();
    ctx.clip();

    if (!guide.subtle) {
      const margin = 4 * scale;
      const rx = panel.rect.x * scale + margin;
      const ry = panel.rect.y * scale + margin;
      const rw = Math.max(0, panel.rect.w * scale - margin * 2);
      const rh = Math.max(0, panel.rect.h * scale - margin * 2);
      if (rw > 8 && rh > 8) {
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
        ctx.lineWidth = Math.max(1, scale * 0.22);
        ctx.setLineDash([scale * 2.2, scale * 1.8]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);
      }
    }

    const cx = (panel.rect.x + panel.rect.w / 2) * scale;
    const cy = (panel.rect.y + panel.rect.h / 2) * scale;
    const rotDeg = guide.rotationDeg ?? 0;
    const isRot90 = Math.abs(rotDeg) === 90;
    const textSpanW = (isRot90 ? panel.rect.h : panel.rect.w) * scale;
    const textSpanH = (isRot90 ? panel.rect.w : panel.rect.h) * scale;
    const minSide = Math.min(textSpanW, textSpanH);

    ctx.translate(cx, cy);
    if (rotDeg !== 0) {
      ctx.rotate((rotDeg * Math.PI) / 180);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (!guide.subtle) {
      const byWidth = (textSpanW * 0.78) / Math.max(5, guide.title.length * 0.62);
      const fontSize = Math.max(12, Math.min(minSide * 0.145, byWidth, 56));
      const subSize = Math.max(10, fontSize * 0.56);

      if (guide.showArrow) {
        const arrowLen = fontSize * 1.15;
        const head = arrowLen * 0.36;
        const yBot = -fontSize * 0.72;
        const yTop = yBot - arrowLen;

        ctx.strokeStyle = accent;
        ctx.lineWidth = Math.max(2, fontSize * 0.085);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(0, yBot);
        ctx.lineTo(0, yTop);
        ctx.moveTo(-head, yTop + head);
        ctx.lineTo(0, yTop);
        ctx.lineTo(head, yTop + head);
        ctx.stroke();
      }

      ctx.fillStyle = accent;
      ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
      ctx.fillText(guide.title, 0, fontSize * 0.28);

      ctx.fillStyle = '#475569';
      ctx.font = `600 ${subSize}px Inter, system-ui, sans-serif`;
      ctx.fillText(
        `${Math.round(textSpanW / scale)} × ${Math.round(textSpanH / scale)} mm`,
        0,
        fontSize * 1.25
      );
    } else if (panel.artworkRole === 'glue') {
      ctx.rotate(-Math.PI / 2);
      const fs = Math.max(10, Math.min(panel.rect.w * scale * 0.32, 26));
      ctx.fillStyle = accent;
      ctx.font = `700 ${fs}px Inter, system-ui, sans-serif`;
      ctx.fillText(guide.title, 0, 0);
    } else {
      const fs = Math.max(9, Math.min(minSide * 0.26, 22));
      ctx.fillStyle = accent;
      ctx.font = `600 ${fs}px Inter, system-ui, sans-serif`;
      ctx.fillText(guide.title, 0, 0);
    }

    ctx.restore();
  }

  // Dashed blue crease lines
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = Math.max(1.5, scale * 0.4);
  ctx.setLineDash([scale * 2.8, scale * 2.0]);
  for (const panel of panelList) {
    for (const [a, b] of panel.creaseLinesLocal) {
      const ga = panelLocalToGlobal2D(panel, a);
      const gb = panelLocalToGlobal2D(panel, b);
      ctx.beginPath();
      ctx.moveTo(ga.x * scale, ga.y * scale);
      ctx.lineTo(gb.x * scale, gb.y * scale);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);

  // Crisp cut outlines
  ctx.strokeStyle = '#e11d48';
  ctx.lineWidth = Math.max(1.8, scale * 0.45);
  for (const panel of panelList) {
    for (const poly of panel.cutPolylinesLocal) {
      if (poly.length < 2) continue;
      ctx.beginPath();
      poly.forEach((pt, idx) => {
        const g = panelLocalToGlobal2D(panel, pt);
        const gx = g.x * scale;
        const gy = g.y * scale;
        if (idx === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      });
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Format-agnostic procedural editorial packaging design ("ATELIER VERDE")
 * automatically adapting to Tuck End, Mailer Box, Sleeve, and any future registered format.
 */
export function createSampleArtworkCanvas(
  layout: DielineLayout
): HTMLCanvasElement {
  const { boundingBox, panelList, input } = layout;
  const { cw, ch, scale } = computeCanvasSize(
    boundingBox.width,
    boundingBox.height,
    2048
  );

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  const cream = '#f4f0e8';
  const forest = '#1b3a2f';
  const sage = '#4e6e5d';
  const terracotta = '#c86d4b';
  const ink = '#171918';
  const mutedInk = '#5a615c';

  ctx.fillStyle = cream;
  ctx.fillRect(0, 0, cw, ch);

  const drawPanel = (
    panel: DielinePanelSpec,
    fn: (w: number, h: number) => void
  ) => {
    const r = panel.rect;
    const x = r.x * scale;
    const y = r.y * scale;
    const rw = r.w * scale;
    const rh = r.h * scale;
    const rotDeg = panel.guide.rotationDeg ?? 0;
    const isRot90 = Math.abs(rotDeg) === 90;
    const w = isRot90 ? rh : rw;
    const h = isRot90 ? rw : rh;

    ctx.save();
    tracePanelContour(ctx, panel, scale);
    ctx.clip();

    ctx.translate(x + rw / 2, y + rh / 2);
    if (rotDeg !== 0) {
      ctx.rotate((rotDeg * Math.PI) / 180);
    }
    ctx.translate(-w / 2, -h / 2);

    fn(w, h);
    ctx.restore();
  };

  for (const panel of panelList) {
    if (panel.artworkRole === 'hero') {
      drawPanel(panel, (w, h) => {
        const minS = Math.min(w, h);
        const cx = w / 2;
        const bandY = h * 0.68;

        ctx.fillStyle = forest;
        ctx.fillRect(0, bandY, w, h - bandY);
        ctx.fillStyle = terracotta;
        ctx.fillRect(0, bandY - Math.max(2, scale * 1.4), w, Math.max(2, scale * 1.4));

        // Minimal botanical emblem
        const emblemY = h * 0.24;
        const rOuter = minS * 0.15;
        ctx.strokeStyle = forest;
        ctx.lineWidth = Math.max(2, minS * 0.012);
        ctx.beginPath();
        ctx.arc(cx, emblemY, rOuter, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = terracotta;
        ctx.beginPath();
        ctx.arc(cx, emblemY - rOuter * 0.18, rOuter * 0.26, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = forest;
        ctx.beginPath();
        ctx.moveTo(cx, emblemY - rOuter * 0.55);
        ctx.lineTo(cx, emblemY + rOuter * 0.65);
        ctx.moveTo(cx - rOuter * 0.42, emblemY + rOuter * 0.25);
        ctx.quadraticCurveTo(cx, emblemY + rOuter * 0.48, cx + rOuter * 0.42, emblemY + rOuter * 0.25);
        ctx.stroke();

        // Wordmark
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = ink;
        const titleFs = Math.max(16, minS * 0.115);
        ctx.font = `700 ${titleFs}px Inter, system-ui, sans-serif`;
        ctx.fillText('ATELIER', cx, h * 0.46);
        ctx.fillStyle = sage;
        ctx.font = `400 ${titleFs * 0.82}px Inter, system-ui, sans-serif`;
        ctx.fillText('V E R D E', cx, h * 0.55);

        ctx.fillStyle = cream;
        const subFs = Math.max(11, minS * 0.056);
        ctx.font = `600 ${subFs}px Inter, system-ui, sans-serif`;
        ctx.fillText('N° 04 · BOTANICAL EDITION', cx, h * 0.79);

        ctx.fillStyle = 'rgba(244, 240, 232, 0.7)';
        ctx.font = `400 ${subFs * 0.8}px Inter, system-ui, sans-serif`;
        ctx.fillText('SMALL BATCH · RECYCLABLE BOARD', cx, h * 0.89);
      });
    } else if (panel.artworkRole === 'back') {
      drawPanel(panel, (w, h) => {
        const minS = Math.min(w, h);
        const cx = w / 2;
        const padX = w * 0.14;

        if (h >= w * 0.7) {
          const bandY = h * 0.68;
          ctx.fillStyle = forest;
          ctx.fillRect(0, bandY, w, h - bandY);
          ctx.fillStyle = terracotta;
          ctx.fillRect(0, bandY - Math.max(2, scale * 1.4), w, Math.max(2, scale * 1.4));

          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          const headFs = Math.max(11, minS * 0.058);
          ctx.fillStyle = forest;
          ctx.font = `700 ${headFs}px Inter, system-ui, sans-serif`;
          ctx.fillText('FORMULATION NOTES', padX, h * 0.11);

          ctx.fillStyle = mutedInk;
          const lineH = Math.max(3, minS * 0.015);
          [0.72, 0.68, 0.71, 0.54, 0, 0.66, 0.7, 0.48].forEach((ratio, idx) => {
            if (ratio === 0) return;
            ctx.fillRect(padX, h * 0.2 + idx * lineH * 2.5, w * ratio, lineH);
          });

          // Crisp barcode
          const bcW = w * 0.58;
          const bcH = h * 0.14;
          const bcX = cx - bcW / 2;
          const bcY = h * 0.75;
          ctx.fillStyle = cream;
          ctx.fillRect(bcX - 8, bcY - 6, bcW + 16, bcH + 18);
          ctx.fillStyle = ink;
          const bars = [2, 1, 3, 1, 1, 2, 1, 4, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2];
          const totalU = bars.reduce((a, b) => a + b + 1, 0);
          let cursor = bcX;
          bars.forEach((u) => {
            const bw = (u / totalU) * bcW;
            ctx.fillRect(cursor, bcY, bw, bcH * 0.82);
            cursor += bw + (1 / totalU) * bcW;
          });
          ctx.textAlign = 'center';
          ctx.font = `600 ${Math.max(9, minS * 0.04)}px monospace`;
          ctx.fillText('8 429104 004128', cx, bcY + bcH * 0.88);
        } else {
          // Horizontal back wall (e.g. Mailer Box)
          ctx.fillStyle = forest;
          ctx.fillRect(0, 0, w, h);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = cream;
          ctx.font = `600 ${Math.max(12, h * 0.24)}px Inter, system-ui, sans-serif`;
          ctx.fillText('ATELIER VERDE · CRAFTED PACKAGING', cx, h * 0.5);
        }
      });
    } else if (panel.artworkRole === 'top') {
      drawPanel(panel, (w, h) => {
        ctx.fillStyle = forest;
        ctx.fillRect(0, 0, w, h);
        const minS = Math.min(w, h);
        const cx = w / 2;
        const cy = h / 2;

        const inset = minS * 0.14;
        ctx.strokeStyle = 'rgba(244, 240, 232, 0.35)';
        ctx.lineWidth = Math.max(1.5, minS * 0.015);
        ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = cream;
        ctx.font = `700 ${Math.max(14, minS * 0.25)}px Inter, system-ui, sans-serif`;
        ctx.fillText('AV', cx, cy - minS * 0.05);

        ctx.fillStyle = terracotta;
        ctx.font = `600 ${Math.max(9, minS * 0.1)}px Inter, system-ui, sans-serif`;
        ctx.fillText('EST. 2026', cx, cy + minS * 0.22);
      });
    } else if (panel.artworkRole === 'bottom') {
      drawPanel(panel, (w, h) => {
        ctx.fillStyle = forest;
        ctx.fillRect(0, 0, w, h);
        const minS = Math.min(w, h);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(244, 240, 232, 0.72)';
        ctx.font = `600 ${Math.max(10, minS * 0.11)}px Inter, system-ui, sans-serif`;
        ctx.fillText('FSC · 100% RECYCLABLE', w / 2, h * 0.44);
        ctx.fillStyle = 'rgba(244, 240, 232, 0.48)';
        ctx.font = `500 ${Math.max(9, minS * 0.085)}px Inter, system-ui, sans-serif`;
        ctx.fillText(
          `${Math.round(input.width)} × ${Math.round(input.height)} × ${Math.round(input.depth)} mm`,
          w / 2,
          h * 0.6
        );
      });
    } else if (panel.artworkRole === 'sideLeft' || panel.artworkRole === 'sideRight') {
      drawPanel(panel, (w, h) => {
        const minS = Math.min(w, h);
        if (h > w) {
          // Tall vertical side (Tuck End)
          const bandY = h * 0.68;
          ctx.fillStyle = forest;
          ctx.fillRect(0, bandY, w, h - bandY);
          ctx.fillStyle = terracotta;
          ctx.fillRect(0, bandY - Math.max(2, scale * 1.4), w, Math.max(2, scale * 1.4));

          ctx.save();
          ctx.translate(w / 2, h * 0.34);
          ctx.rotate(panel.artworkRole === 'sideLeft' ? -Math.PI / 2 : Math.PI / 2);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = panel.artworkRole === 'sideLeft' ? forest : mutedInk;
          ctx.font = `600 ${Math.max(10, minS * 0.15)}px Inter, system-ui, sans-serif`;
          ctx.fillText(
            panel.artworkRole === 'sideLeft'
              ? 'ATELIER VERDE · STUDIO'
              : '100% NATURAL · VEGAN',
            0,
            0
          );
          ctx.restore();

          if (panel.artworkRole === 'sideLeft') {
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = cream;
            ctx.font = `700 ${Math.max(10, minS * 0.15)}px Inter, system-ui, sans-serif`;
            ctx.fillText('N° 04', w / 2, h * 0.84);
          } else {
            ctx.fillStyle = terracotta;
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.84, Math.max(5, minS * 0.12), 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Horizontal side wall (Mailer Box / Sleeve)
          ctx.fillStyle = cream;
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = forest;
          ctx.fillRect(0, h * 0.72, w, h * 0.28);
          ctx.fillStyle = terracotta;
          ctx.fillRect(0, h * 0.72 - Math.max(2, scale * 1.1), w, Math.max(2, scale * 1.1));

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = forest;
          ctx.font = `600 ${Math.max(10, minS * 0.24)}px Inter, system-ui, sans-serif`;
          ctx.fillText(
            panel.artworkRole === 'sideLeft'
              ? 'ATELIER VERDE · STUDIO'
              : '100% NATURAL · CRAFT',
            w / 2,
            h * 0.38
          );
        }
      });
    } else if (panel.artworkRole === 'flap') {
      drawPanel(panel, (w, h) => {
        ctx.fillStyle = forest;
        ctx.fillRect(0, 0, w, h);
      });
    }
  }

  return canvas;
}

/**
 * Composites a source artwork canvas/image onto the chosen cardboard substrate:
 * - 'opaque': fills transparent areas with substrate texture, preserves 100% faithful artwork colors.
 * - 'direct': realistic luminous offset-ink simulation on paperboard/Kraft.
 */
export function compositeArtworkToTexture(opts: {
  source: HTMLCanvasElement | HTMLImageElement;
  width: number;
  height: number;
  inkMode: InkMode;
  substrateColorHex: string;
  substrateTileImage?: HTMLCanvasElement | HTMLImageElement;
  maxAnisotropy: number;
}): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = opts.width;
  canvas.height = opts.height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (opts.substrateTileImage) {
    const pattern = ctx.createPattern(opts.substrateTileImage, 'repeat');
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, opts.width, opts.height);
    } else {
      ctx.fillStyle = opts.substrateColorHex;
      ctx.fillRect(0, 0, opts.width, opts.height);
    }
  } else {
    ctx.fillStyle = opts.substrateColorHex;
    ctx.fillRect(0, 0, opts.width, opts.height);
  }

  if (opts.inkMode === 'opaque') {
    ctx.drawImage(opts.source, 0, 0, opts.width, opts.height);
  } else {
    const artCanvas = document.createElement('canvas');
    artCanvas.width = opts.width;
    artCanvas.height = opts.height;
    const artCtx = artCanvas.getContext('2d')!;
    artCtx.imageSmoothingEnabled = true;
    artCtx.imageSmoothingQuality = 'high';
    artCtx.drawImage(opts.source, 0, 0, opts.width, opts.height);

    const subImg = ctx.getImageData(0, 0, opts.width, opts.height);
    const artImg = artCtx.getImageData(0, 0, opts.width, opts.height);
    const sData = subImg.data;
    const aData = artImg.data;

    const baseCol = new THREE.Color(opts.substrateColorHex);
    const baseLuma = 0.299 * baseCol.r + 0.587 * baseCol.g + 0.114 * baseCol.b;
    const isDarkBoard = baseLuma < 0.25;

    for (let i = 0; i < sData.length; i += 4) {
      const alpha = aData[i + 3] / 255;
      if (alpha <= 0.004) continue;

      const sr = sData[i] / 255;
      const sg = sData[i + 1] / 255;
      const sb = sData[i + 2] / 255;

      const ar = aData[i] / 255;
      const ag = aData[i + 1] / 255;
      const ab = aData[i + 2] / 255;

      const minChan = Math.min(ar, ag, ab);
      const artLuma = 0.299 * ar + 0.587 * ag + 0.114 * ab;
      const inkDensity = Math.min(1, Math.max(0, 1 - minChan * 0.88 - artLuma * 0.12));

      let rr: number;
      let rg: number;
      let rb: number;

      if (isDarkBoard) {
        const inkMix = 0.52 * alpha;
        rr = sr * (1 - inkMix) + (sr * 0.35 + ar * 0.72) * inkMix;
        rg = sg * (1 - inkMix) + (sg * 0.35 + ag * 0.72) * inkMix;
        rb = sb * (1 - inkMix) + (sb * 0.35 + ab * 0.72) * inkMix;
      } else {
        const lift = 0.36 * inkDensity;
        const lr = sr + (1 - sr) * lift;
        const lg = sg + (1 - sg) * lift;
        const lb = sb + (1 - sb) * lift;

        const mulR = lr * ar;
        const mulG = lg * ag;
        const mulB = lb * ab;

        const pigmentLift = 0.2 * inkDensity;
        const outR = mulR * (1 - pigmentLift) + ar * pigmentLift;
        const outG = mulG * (1 - pigmentLift) + ag * pigmentLift;
        const outB = mulB * (1 - pigmentLift) + ab * pigmentLift;

        rr = sr * (1 - alpha) + outR * alpha;
        rg = sg * (1 - alpha) + outG * alpha;
        rb = sb * (1 - alpha) + outB * alpha;
      }

      sData[i] = Math.min(255, Math.max(0, Math.round(rr * 255)));
      sData[i + 1] = Math.min(255, Math.max(0, Math.round(rg * 255)));
      sData[i + 2] = Math.min(255, Math.max(0, Math.round(rb * 255)));
    }

    ctx.putImageData(subImg, 0, 0);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = opts.maxAnisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createSampleArtworkTexture(opts: {
  layout: DielineLayout;
  inkMode: InkMode;
  substrateColorHex: string;
  substrateTileImage?: HTMLCanvasElement;
  maxAnisotropy?: number;
}): { texture: THREE.CanvasTexture; previewDataUrl: string } {
  const rawCanvas = createSampleArtworkCanvas(opts.layout);
  const texture = compositeArtworkToTexture({
    source: rawCanvas,
    width: rawCanvas.width,
    height: rawCanvas.height,
    inkMode: opts.inkMode,
    substrateColorHex: opts.substrateColorHex,
    substrateTileImage: opts.substrateTileImage,
    maxAnisotropy: opts.maxAnisotropy ?? 8,
  });

  const thumbCanvas = document.createElement('canvas');
  const thumbMax = 320;
  const ratio = thumbMax / Math.max(rawCanvas.width, rawCanvas.height);
  thumbCanvas.width = Math.max(64, Math.round(rawCanvas.width * ratio));
  thumbCanvas.height = Math.max(64, Math.round(rawCanvas.height * ratio));
  const tCtx = thumbCanvas.getContext('2d')!;
  tCtx.drawImage(rawCanvas, 0, 0, thumbCanvas.width, thumbCanvas.height);

  return {
    texture,
    previewDataUrl: thumbCanvas.toDataURL('image/png'),
  };
}

function prepareSvgForRaster(
  svgText: string,
  fallbackAspect: number
): { blobUrl: string; aspect: number } {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, 'image/svg+xml');
  const svgEl = doc.documentElement;

  let aspect = fallbackAspect;
  const vb = svgEl.getAttribute('viewBox');
  if (vb) {
    const parts = vb
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      aspect = parts[2] / parts[3];
    }
  }

  const maxDim = 3072;
  const wPx = aspect >= 1 ? maxDim : Math.round(maxDim * aspect);
  const hPx = aspect >= 1 ? Math.round(maxDim / aspect) : maxDim;

  svgEl.setAttribute('width', `${wPx}`);
  svgEl.setAttribute('height', `${hPx}`);
  if (!svgEl.getAttribute('xmlns')) {
    svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  const serialized = new XMLSerializer().serializeToString(svgEl);
  const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  return {
    blobUrl: URL.createObjectURL(blob),
    aspect,
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function buildUploadedArtworkTexture(opts: {
  url: string;
  isSvg: boolean;
  svgText?: string;
  dielineAspect: number;
  inkMode: InkMode;
  substrateColorHex: string;
  substrateTileImage?: HTMLCanvasElement;
  maxAnisotropy: number;
}): Promise<THREE.CanvasTexture> {
  let tempBlobUrl: string | null = null;

  try {
    let imgSrc = opts.url;
    let targetAspect = opts.dielineAspect;

    if (opts.isSvg && opts.svgText) {
      const prepared = prepareSvgForRaster(opts.svgText, opts.dielineAspect);
      tempBlobUrl = prepared.blobUrl;
      imgSrc = prepared.blobUrl;
      targetAspect = prepared.aspect;
    }

    const img = await loadImage(imgSrc);
    const naturalW = img.naturalWidth || img.width || 2048;
    const naturalH = img.naturalHeight || img.height || Math.round(2048 / targetAspect);

    const maxAllowed = opts.isSvg ? 3072 : 4096;
    const scale = Math.min(1, maxAllowed / Math.max(naturalW, naturalH));
    const finalScale = opts.isSvg
      ? Math.max(scale, 2048 / Math.max(naturalW, naturalH))
      : scale;

    const cw = Math.min(maxAllowed, Math.max(256, Math.round(naturalW * finalScale)));
    const ch = Math.min(maxAllowed, Math.max(256, Math.round(naturalH * finalScale)));

    return compositeArtworkToTexture({
      source: img,
      width: cw,
      height: ch,
      inkMode: opts.inkMode,
      substrateColorHex: opts.substrateColorHex,
      substrateTileImage: opts.substrateTileImage,
      maxAnisotropy: opts.maxAnisotropy,
    });
  } finally {
    if (tempBlobUrl) {
      URL.revokeObjectURL(tempBlobUrl);
    }
  }
}
