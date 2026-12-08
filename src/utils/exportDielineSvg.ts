import type {
  DielineLayout,
  DielinePanelSpec,
  PackagingDimensions,
  PackagingFormatId,
  Point2D,
} from '../packaging/types';
import { getPackagingFormat } from '../packaging/registry';
import { panelLocalToGlobal2D } from '../packaging/sharedGeometry';

function fmt(n: number): string {
  return Number(n.toFixed(3)).toString();
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function toGlobal(panel: DielinePanelSpec, pt: Point2D): Point2D {
  return panelLocalToGlobal2D(panel, pt);
}

function polylineToPathD(points: Point2D[]): string {
  if (points.length < 2) return '';
  const head = `M ${fmt(points[0].x)} ${fmt(points[0].y)}`;
  const rest = points
    .slice(1)
    .map((p) => `L ${fmt(p.x)} ${fmt(p.y)}`)
    .join(' ');
  return `${head} ${rest}`;
}

/**
 * Format-agnostic 1:1 millimeter SVG dieline generator.
 * Works automatically for every PackagingFormat registered in src/packaging/registry.ts.
 *
 * Clean 4-layer Illustrator/Figma structure:
 *  - <g id="face-guides">: interior face labels, directional arrows, and per-face dimensions
 *  - <g id="info-panel">:  compact technical block placed strictly inside layout.infoRect
 *  - <g id="fold-lines">:  dashed blue crease / fold lines
 *  - <g id="cut-lines">:   solid outer die-cut contours
 */
export function generateDielineSvgFromLayout(layout: DielineLayout): string {
  const { boundingBox, panelList, infoRect } = layout;
  const W = layout.input.width;
  const H = layout.input.height;
  const D = layout.input.depth;

  const cutPaths: string[] = [];
  const foldLines: string[] = [];
  const faceGuideElements: string[] = [];
  const seenCreases = new Set<string>();

  for (const panel of panelList) {
    // 1. Cut paths (outer edges + interior cutout holes)
    for (const poly of panel.cutPolylinesLocal) {
      const globalPoly = poly.map((pt) => toGlobal(panel, pt));
      const d = polylineToPathD(globalPoly);
      if (d) {
        cutPaths.push(`    <path id="cut-${panel.id}" d="${d}" />`);
      }
    }
    if (panel.holesLocal) {
      panel.holesLocal.forEach((hole, idx) => {
        const closed = [...hole, hole[0]].map((pt) => toGlobal(panel, pt));
        const d = polylineToPathD(closed);
        if (d) {
          cutPaths.push(`    <path id="cut-${panel.id}-hole-${idx}" d="${d} Z" />`);
        }
      });
    }

    // 2. Deduplicated fold lines
    for (const [a, b] of panel.creaseLinesLocal) {
      const ga = toGlobal(panel, a);
      const gb = toGlobal(panel, b);
      const key1 = `${fmt(ga.x)},${fmt(ga.y)}-${fmt(gb.x)},${fmt(gb.y)}`;
      const key2 = `${fmt(gb.x)},${fmt(gb.y)}-${fmt(ga.x)},${fmt(ga.y)}`;
      if (seenCreases.has(key1) || seenCreases.has(key2)) continue;
      seenCreases.add(key1);
      foldLines.push(
        `    <line x1="${fmt(ga.x)}" y1="${fmt(ga.y)}" x2="${fmt(gb.x)}" y2="${fmt(gb.y)}" />`
      );
    }

    // 3. Per-face interior guides (<g id="face-guides">)
    const guide = panel.guide;
    const cx = panel.rect.x + panel.rect.w / 2;
    const cy = panel.rect.y + panel.rect.h / 2;
    const rotDeg = guide.rotationDeg ?? 0;
    const isRotated90 = Math.abs(rotDeg) === 90;
    const textSpanW = isRotated90 ? panel.rect.h : panel.rect.w;
    const textSpanH = isRotated90 ? panel.rect.w : panel.rect.h;
    const minSide = Math.min(textSpanW, textSpanH);

    if (!guide.subtle) {
      const byWidth = (textSpanW * 0.78) / Math.max(5, guide.title.length * 0.62);
      const fontSize = clamp(Math.min(minSide * 0.14, byWidth), 2.5, 8.2);
      const subFontSize = Math.max(2.0, fontSize * 0.62);
      const arrowH = fontSize * 1.15;
      const transform =
        rotDeg !== 0
          ? ` transform="rotate(${rotDeg} ${fmt(cx)} ${fmt(cy)})"`
          : '';

      const dimText = `${Math.round(textSpanW)} × ${Math.round(textSpanH)} mm`;

      faceGuideElements.push(`    <g id="guide-${panel.id}"${transform}>`);
      if (guide.showArrow) {
        const ayTop = cy - fontSize * 1.55;
        const ayBot = ayTop + arrowH;
        const head = arrowH * 0.34;
        faceGuideElements.push(
          `      <path d="M ${fmt(cx)} ${fmt(ayBot)} L ${fmt(cx)} ${fmt(ayTop)} M ${fmt(cx - head)} ${fmt(ayTop + head)} L ${fmt(cx)} ${fmt(ayTop)} L ${fmt(cx + head)} ${fmt(ayTop + head)}" fill="none" stroke="#64748B" stroke-width="0.4" stroke-linecap="round" stroke-linejoin="round" />`
        );
      }
      faceGuideElements.push(
        `      <text x="${fmt(cx)}" y="${fmt(cy + fontSize * 0.35)}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${fmt(fontSize)}" font-weight="700" fill="#475569" letter-spacing="0.35">${guide.title}</text>`
      );
      faceGuideElements.push(
        `      <text x="${fmt(cx)}" y="${fmt(cy + fontSize * 1.45)}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${fmt(subFontSize)}" font-weight="500" fill="#94A3B8">${dimText}</text>`
      );
      faceGuideElements.push(`    </g>`);
    } else if (panel.artworkRole === 'glue') {
      const fontSize = clamp(panel.rect.w * 0.3, 2.1, 4.2);
      faceGuideElements.push(
        `    <text id="guide-${panel.id}" x="${fmt(cx)}" y="${fmt(cy)}" text-anchor="middle" dominant-baseline="middle" transform="rotate(-90 ${fmt(cx)} ${fmt(cy)})" font-family="Inter, Arial, sans-serif" font-size="${fmt(fontSize)}" font-weight="600" fill="#94A3B8" letter-spacing="0.4">${guide.title}</text>`
      );
    } else if (panel.rect.h >= 11 && panel.rect.w >= 18) {
      const fontSize = clamp(Math.min(panel.rect.h * 0.24, panel.rect.w * 0.12), 1.9, 3.6);
      const rot =
        rotDeg !== 0
          ? ` transform="rotate(${rotDeg} ${fmt(cx)} ${fmt(cy)})"`
          : '';
      faceGuideElements.push(
        `    <text id="guide-${panel.id}" x="${fmt(cx)}" y="${fmt(cy)}" text-anchor="middle" dominant-baseline="middle"${rot} font-family="Inter, Arial, sans-serif" font-size="${fmt(fontSize)}" font-weight="500" fill="#94A3B8" letter-spacing="0.3">${guide.title}</text>`
      );
    }
  }

  // 4. Compact single-column right-aligned technical info block strictly inside layout.infoRect
  const padRight = clamp(infoRect.w * 0.06, 2.5, 5.5);
  const padLeft = clamp(infoRect.w * 0.08, 3.0, 6.5);
  const padTop = clamp(infoRect.h * 0.09, 2.5, 6.0);
  const padBottom = clamp(infoRect.h * 0.12, 3.0, 7.5);

  const availW = Math.max(16, infoRect.w - padLeft - padRight);
  const availH = Math.max(14, infoRect.h - padTop - padBottom);

  const baseFont = clamp(Math.min(availW / 21.5, availH / 11.2), 1.35, 3.8);
  const titleFont = baseFont * 1.08;
  const metaFont = baseFont * 0.84;
  const legendFont = baseFont * 0.8;
  const noteFont = baseFont * 0.74;

  const anchorX =
    infoRect.align === 'right'
      ? infoRect.x + infoRect.w - padRight
      : infoRect.x + padLeft;
  const textAnchor = infoRect.align === 'right' ? 'end' : 'start';
  let cursorY = infoRect.y + padTop + titleFont;

  const infoLines: string[] = [];
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(titleFont)}" font-weight="700" fill="#334155">PackStudio · ${layout.formatTitle}</text>`
  );
  cursorY += baseFont * 1.45;
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(metaFont)}" fill="#475569">Caja: ${W} × ${H} × ${D} mm · Grosor: ${layout.input.thickness.toFixed(2)} mm</text>`
  );
  cursorY += baseFont * 1.25;
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(metaFont)}" fill="#64748B">Pliego: ${boundingBox.width.toFixed(1)} × ${boundingBox.height.toFixed(1)} mm (Escala 1:1)</text>`
  );
  cursorY += baseFont * 1.4;
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(legendFont)}" font-weight="600"><tspan fill="#E11D48">— Corte</tspan><tspan fill="#94A3B8">   ·   </tspan><tspan fill="#2563EB">- - Hendido</tspan></text>`
  );
  cursorY += baseFont * 1.5;
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(noteFont)}" fill="#94A3B8">Oculta las capas 'face-guides',</text>`
  );
  cursorY += baseFont * 1.1;
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(noteFont)}" fill="#94A3B8">'info-panel', 'cut-lines' y 'fold-lines'</text>`
  );
  cursorY += baseFont * 1.1;
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(noteFont)}" fill="#94A3B8">antes de exportar tu arte final.</text>`
  );

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg
  xmlns="http://www.w3.org/2000/svg"
  width="${boundingBox.width.toFixed(2)}mm"
  height="${boundingBox.height.toFixed(2)}mm"
  viewBox="0 0 ${boundingBox.width.toFixed(2)} ${boundingBox.height.toFixed(2)}"
>
  <title>PackStudio ${layout.formatTitle} ${W}x${H}x${D}mm</title>
  <desc>Troquel paramétrico 1:1 generado por PackStudio. Mantén el viewBox exacto al exportar para conservar la alineación 1:1 en 3D.</desc>

  <!-- Guías interiores de caras (ocultar antes de exportar arte final) -->
  <g id="face-guides">
${faceGuideElements.join('\n')}
  </g>

  <!-- Bloque técnico y recomendaciones (ocultar o eliminar con un clic) -->
  <g id="info-panel" font-family="Inter, Arial, sans-serif" text-anchor="${textAnchor}">
${infoLines.join('\n')}
  </g>

  <!-- Líneas de hendido / doblez (discontinua azul) -->
  <g id="fold-lines" fill="none" stroke="#2563EB" stroke-width="0.35" stroke-dasharray="2.4 1.8" stroke-linecap="round">
${foldLines.join('\n')}
  </g>

  <!-- Contorno exterior de corte (continua roja) -->
  <g id="cut-lines" fill="none" stroke="#E11D48" stroke-width="0.45" stroke-linecap="round" stroke-linejoin="round">
${cutPaths.join('\n')}
  </g>
</svg>
`;
}

export function generateDielineSvg(
  formatId: PackagingFormatId,
  dimensions: PackagingDimensions
): string {
  const layout = getPackagingFormat(formatId).computeLayout(dimensions);
  return generateDielineSvgFromLayout(layout);
}

export function downloadDielineSvg(
  formatId: PackagingFormatId,
  dimensions: PackagingDimensions
): string {
  const svgString = generateDielineSvg(formatId, dimensions);
  const slug = formatId === 'tuck-end' ? '' : `${formatId}-`;
  const filename = `packstudio-troquel-${slug}${Math.round(dimensions.width)}x${Math.round(dimensions.height)}x${Math.round(dimensions.depth)}mm.svg`;

  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
