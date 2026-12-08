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
  const rounded = Math.abs(n) < 1e-6 ? 0 : Number(n.toFixed(3));
  return rounded.toString();
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function toGlobal(panel: DielinePanelSpec, pt: Point2D): Point2D {
  return panelLocalToGlobal2D(panel, pt);
}

function dist2D(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Removes consecutive near-duplicate vertices from a polyline.
 */
function cleanPolyline(points: Point2D[], eps = 0.02): Point2D[] {
  const out: Point2D[] = [];
  for (const pt of points) {
    if (out.length === 0 || dist2D(out[out.length - 1], pt) > eps) {
      out.push(pt);
    }
  }
  return out;
}

/**
 * Builds a closed SVG subpath (`M ... L ... Z`) from a ring of 2D points.
 */
function ringToClosedSubpath(points: Point2D[]): string {
  const cleaned = cleanPolyline(points);
  if (cleaned.length < 3) return '';
  // Remove trailing vertex if it already matches the starting vertex
  if (dist2D(cleaned[0], cleaned[cleaned.length - 1]) <= 0.02) {
    cleaned.pop();
  }
  if (cleaned.length < 3) return '';
  const head = `M ${fmt(cleaned[0].x)} ${fmt(cleaned[0].y)}`;
  const rest = cleaned
    .slice(1)
    .map((p) => `L ${fmt(p.x)} ${fmt(p.y)}`)
    .join(' ');
  return `${head} ${rest} Z`;
}

/**
 * Builds an open or closed SVG path `d` string from a polyline.
 */
function polylineToPathD(points: Point2D[], closeIfLoop = true): string {
  const cleaned = cleanPolyline(points);
  if (cleaned.length < 2) return '';
  const isClosed =
    closeIfLoop &&
    cleaned.length >= 4 &&
    dist2D(cleaned[0], cleaned[cleaned.length - 1]) <= 0.08;
  const pts = isClosed ? cleaned.slice(0, -1) : cleaned;
  const head = `M ${fmt(pts[0].x)} ${fmt(pts[0].y)}`;
  const rest = pts
    .slice(1)
    .map((p) => `L ${fmt(p.x)} ${fmt(p.y)}`)
    .join(' ');
  return isClosed ? `${head} ${rest} Z` : `${head} ${rest}`;
}

/**
 * Chains contiguous cut polylines that share endpoints into clean, continuous
 * Illustrator-ready paths (closing loops with Z when start ≈ end).
 */
function mergeContiguousPolylines(
  rawPolylines: Point2D[][],
  eps = 0.08
): Point2D[][] {
  const chains: Point2D[][] = rawPolylines
    .map((p) => cleanPolyline(p))
    .filter((p) => p.length >= 2);

  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < chains.length && !merged; i++) {
      const a = chains[i];
      // Skip already-closed loops
      if (a.length >= 4 && dist2D(a[0], a[a.length - 1]) <= eps) continue;

      for (let j = i + 1; j < chains.length; j++) {
        const b = chains[j];
        if (b.length >= 4 && dist2D(b[0], b[b.length - 1]) <= eps) continue;

        const aStart = a[0];
        const aEnd = a[a.length - 1];
        const bStart = b[0];
        const bEnd = b[b.length - 1];

        let combined: Point2D[] | null = null;
        if (dist2D(aEnd, bStart) <= eps) {
          combined = [...a, ...b.slice(1)];
        } else if (dist2D(aEnd, bEnd) <= eps) {
          combined = [...a, ...[...b].reverse().slice(1)];
        } else if (dist2D(aStart, bEnd) <= eps) {
          combined = [...b, ...a.slice(1)];
        } else if (dist2D(aStart, bStart) <= eps) {
          combined = [...[...b].reverse(), ...a.slice(1)];
        }

        if (combined) {
          chains[i] = cleanPolyline(combined);
          chains.splice(j, 1);
          merged = true;
          break;
        }
      }
    }
  }

  return chains;
}

const SECTOR_ID_MAP: Record<string, string> = {
  front: 'sector-frente',
  back: 'sector-dorso',
  left: 'sector-lateral-izq',
  right: 'sector-lateral-der',
  leftSide: 'sector-lateral-izq',
  rightSide: 'sector-lateral-der',
  sideLeft: 'sector-lateral-izq',
  sideRight: 'sector-lateral-der',
  top: 'sector-tapa-sup',
  topLid: 'sector-tapa-sup',
  lid: 'sector-tapa-sup',
  lidTop: 'sector-tapa-sup',
  topTuck: 'sector-lengueta-sup',
  lidTuck: 'sector-lengueta-sup',
  frontTuck: 'sector-lengueta-frente',
  bottom: 'sector-base',
  bottomLid: 'sector-base',
  base: 'sector-base',
  bottomTuck: 'sector-lengueta-inf',
  glue: 'sector-pegado',
  glueFlap: 'sector-pegado',
  glueTab: 'sector-pegado',
  topDustL: 'sector-aleta-sup-izq',
  topDustR: 'sector-aleta-sup-der',
  bottomDustL: 'sector-aleta-inf-izq',
  bottomDustR: 'sector-aleta-inf-der',
  frontWall: 'sector-pared-frente',
  backWall: 'sector-pared-dorso',
  leftWall: 'sector-pared-izq',
  rightWall: 'sector-pared-der',
  lidFrontWall: 'sector-tapa-frente',
  lidLeftWall: 'sector-tapa-izq',
  lidRightWall: 'sector-tapa-der',
  handleFront: 'sector-asa-frente',
  handleBack: 'sector-asa-dorso',
  sleeve: 'sector-faja',
  coaster: 'sector-posavasos',
};

function slugifySpanish(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildSectorId(
  panel: DielinePanelSpec,
  usedIds: Set<string>
): string {
  const mapped = SECTOR_ID_MAP[panel.id];
  const labelSlug = slugifySpanish(panel.label || panel.id);
  const base = mapped || (labelSlug ? `sector-${labelSlug}` : `sector-${slugifySpanish(panel.id)}`);
  let candidate = base;
  let counter = 2;
  while (usedIds.has(candidate)) {
    candidate = `${base}-${counter++}`;
  }
  usedIds.add(candidate);
  return candidate;
}

function creaseKey(a: Point2D, b: Point2D): string {
  // Quantize to 0.05 mm so shared creases between adjacent panels always deduplicate cleanly
  const q = (v: number) => Math.round(v * 20);
  const k1 = `${q(a.x)},${q(a.y)}`;
  const k2 = `${q(b.x)},${q(b.y)}`;
  return k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
}

/**
 * Format-agnostic 1:1 millimeter SVG dieline generator for Adobe Illustrator & Figma.
 * Works automatically for every PackagingFormat registered in src/packaging/registry.ts.
 *
 * Exact visual layer order (bottom-to-top in Illustrator):
 *  1. <g id="artwork-panels">: Individual closed fillable white shapes per face/flap/tab
 *  2. <g id="fold-lines">:     Deduplicated dashed blue crease / fold lines
 *  3. <g id="cut-lines">:      Merged continuous solid red outer die-cut contours + holes
 *  4. <g id="face-guides">:    Interior face labels, directional arrows, and per-face dimensions
 *  5. <g id="info-panel">:     Compact technical block placed strictly inside layout.infoRect
 */
export function generateDielineSvgFromLayout(layout: DielineLayout): string {
  const { boundingBox, panelList, infoRect } = layout;
  const W = layout.input.width;
  const H = layout.input.height;
  const D = layout.input.depth;

  const artworkPanels: string[] = [];
  const rawCutPolylines: Point2D[][] = [];
  const holeCutPaths: string[] = [];
  const foldLines: string[] = [];
  const faceGuideElements: string[] = [];
  const seenCreases = new Set<string>();
  const usedSectorIds = new Set<string>();

  for (const panel of panelList) {
    // 1. Closed fillable vector shape for <g id="artwork-panels">
    const globalContour = panel.contourLocal.map((pt) => toGlobal(panel, pt));
    const outerD = ringToClosedSubpath(globalContour);
    if (outerD) {
      const sectorId = buildSectorId(panel, usedSectorIds);
      const holeSubpaths: string[] = [];
      if (panel.holesLocal && panel.holesLocal.length > 0) {
        for (const hole of panel.holesLocal) {
          const globalHole = hole.map((pt) => toGlobal(panel, pt));
          const holeD = ringToClosedSubpath(globalHole);
          if (holeD) holeSubpaths.push(holeD);
        }
      }
      const fullD =
        holeSubpaths.length > 0 ? `${outerD} ${holeSubpaths.join(' ')}` : outerD;
      const fillRuleAttr = holeSubpaths.length > 0 ? ' fill-rule="evenodd"' : '';
      artworkPanels.push(
        `    <path id="${sectorId}" d="${fullD}" fill="#FFFFFF" stroke="none"${fillRuleAttr} />`
      );
    }

    // 2. Collect cut polylines (outer edges to be merged + interior cutout holes)
    for (const poly of panel.cutPolylinesLocal) {
      const globalPoly = poly.map((pt) => toGlobal(panel, pt));
      if (globalPoly.length >= 2) {
        rawCutPolylines.push(globalPoly);
      }
    }
    if (panel.holesLocal) {
      panel.holesLocal.forEach((hole, idx) => {
        const globalHole = hole.map((pt) => toGlobal(panel, pt));
        const d = ringToClosedSubpath(globalHole);
        if (d) {
          holeCutPaths.push(`    <path id="cut-${panel.id}-hole-${idx + 1}" d="${d}" />`);
        }
      });
    }

    // 3. Deduplicated fold lines (<g id="fold-lines">)
    for (const [a, b] of panel.creaseLinesLocal) {
      const ga = toGlobal(panel, a);
      const gb = toGlobal(panel, b);
      if (dist2D(ga, gb) <= 0.05) continue;
      const key = creaseKey(ga, gb);
      if (seenCreases.has(key)) continue;
      seenCreases.add(key);
      foldLines.push(
        `    <line x1="${fmt(ga.x)}" y1="${fmt(ga.y)}" x2="${fmt(gb.x)}" y2="${fmt(gb.y)}" />`
      );
    }

    // 4. Per-face interior guides (<g id="face-guides">)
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

  // Merge contiguous cut segments into clean continuous contour paths
  const mergedCuts = mergeContiguousPolylines(rawCutPolylines, 0.08);
  const cutPaths: string[] = [];
  mergedCuts.forEach((poly, idx) => {
    const d = polylineToPathD(poly, true);
    if (d) {
      const id = mergedCuts.length === 1 ? 'cut-contour' : `cut-contour-${idx + 1}`;
      cutPaths.push(`    <path id="${id}" d="${d}" />`);
    }
  });
  cutPaths.push(...holeCutPaths);

  // 5. Compact single-column technical info block strictly inside layout.infoRect
  const padRight = clamp(infoRect.w * 0.06, 2.5, 5.5);
  const padLeft = clamp(infoRect.w * 0.08, 3.0, 6.5);
  const padTop = clamp(infoRect.h * 0.08, 2.2, 5.5);
  const padBottom = clamp(infoRect.h * 0.1, 2.5, 6.5);

  const availW = Math.max(16, infoRect.w - padLeft - padRight);
  const availH = Math.max(14, infoRect.h - padTop - padBottom);

  const baseFont = clamp(Math.min(availW / 24, availH / 12.6), 1.25, 3.6);
  const titleFont = baseFont * 1.08;
  const metaFont = baseFont * 0.84;
  const legendFont = baseFont * 0.8;
  const noteFont = baseFont * 0.72;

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
  cursorY += baseFont * 1.4;
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(metaFont)}" fill="#475569">Medidas: ${W} × ${H} × ${D} mm</text>`
  );
  cursorY += baseFont * 1.2;
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(metaFont)}" fill="#64748B">Pliego: ${boundingBox.width.toFixed(1)} × ${boundingBox.height.toFixed(1)} mm (Escala 1:1)</text>`
  );
  cursorY += baseFont * 1.35;
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(legendFont)}" font-weight="600"><tspan fill="#E11D48">— Corte</tspan><tspan fill="#94A3B8">   ·   </tspan><tspan fill="#2563EB">- - Hendido</tspan></text>`
  );
  cursorY += baseFont * 1.45;
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(noteFont)}" fill="#94A3B8">Colorea o diseña sobre 'artwork-panels'</text>`
  );
  cursorY += baseFont * 1.08;
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(noteFont)}" fill="#94A3B8">y oculta 'cut-lines', 'fold-lines', 'face-guides'</text>`
  );
  cursorY += baseFont * 1.08;
  infoLines.push(
    `    <text x="${fmt(anchorX)}" y="${fmt(cursorY)}" font-size="${fmt(noteFont)}" fill="#94A3B8">e 'info-panel' antes de exportar tu arte final.</text>`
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

  <!-- 1. Sectores rellenables (haz clic en cualquier cara o aleta en Illustrator para cambiar su color) -->
  <g id="artwork-panels" fill="#FFFFFF" stroke="none">
${artworkPanels.join('\n')}
  </g>

  <!-- 2. Líneas de hendido / doblez (discontinua azul) -->
  <g id="fold-lines" fill="none" stroke="#2563EB" stroke-width="0.35" stroke-dasharray="2.4 1.8" stroke-linecap="round">
${foldLines.join('\n')}
  </g>

  <!-- 3. Contorno exterior de corte (continua roja) -->
  <g id="cut-lines" fill="none" stroke="#E11D48" stroke-width="0.45" stroke-linecap="round" stroke-linejoin="round">
${cutPaths.join('\n')}
  </g>

  <!-- 4. Guías interiores de caras (ocultar antes de exportar arte final) -->
  <g id="face-guides">
${faceGuideElements.join('\n')}
  </g>

  <!-- 5. Bloque técnico y recomendaciones (ocultar antes de exportar arte final) -->
  <g id="info-panel" font-family="Inter, Arial, sans-serif" text-anchor="${textAnchor}">
${infoLines.join('\n')}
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
