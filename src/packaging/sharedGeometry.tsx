import * as THREE from 'three';
import { Line } from '@react-three/drei';
import type {
  DielineBoundingBox,
  DielinePanelSpec,
  Point2D,
} from './types';

export const MM_TO_UNITS = 0.01; // 100 mm = 1.0 Three.js world unit

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function sampleArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
  segments = 6
): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = startAngle + (endAngle - startAngle) * t;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

function signedArea2D(pts: Point2D[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area * 0.5;
}

/**
 * Transforms a panel-local 2D point (mm relative to pivot2D) into global 2D dieline space (mm),
 * accounting for optional angled hinge orientation `frameAngleRad`.
 */
export function panelLocalToGlobal2D(
  panel: Pick<DielinePanelSpec, 'pivot2D' | 'frameAngleRad'>,
  pt: Point2D
): Point2D {
  const a = panel.frameAngleRad ?? 0;
  if (a === 0) {
    return { x: panel.pivot2D.x + pt.x, y: panel.pivot2D.y + pt.y };
  }
  const c = Math.cos(a);
  const s = Math.sin(a);
  return {
    x: panel.pivot2D.x + pt.x * c - pt.y * s,
    y: panel.pivot2D.y + pt.x * s + pt.y * c,
  };
}

/**
 * Computes the global 2D bounding rectangle of a panel from its local contour + frameAngleRad.
 */
export function computePanelRect2D(
  pivot2D: Point2D,
  contourLocal: Point2D[],
  frameAngleRad = 0
): { x: number; y: number; w: number; h: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of contourLocal) {
    const g = panelLocalToGlobal2D({ pivot2D, frameAngleRad }, pt);
    if (g.x < minX) minX = g.x;
    if (g.y < minY) minY = g.y;
    if (g.x > maxX) maxX = g.x;
    if (g.y > maxY) maxY = g.y;
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/**
 * Shifts all panel pivot2D & rect coordinates so the global boundingBox starts at (0, 0)
 * and returns the exact normalized boundingBox.
 */
export function normalizePanelsToOrigin(panels: DielinePanelSpec[]): DielineBoundingBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const panel of panels) {
    for (const pt of panel.contourLocal) {
      const g = panelLocalToGlobal2D(panel, pt);
      if (g.x < minX) minX = g.x;
      if (g.y < minY) minY = g.y;
      if (g.x > maxX) maxX = g.x;
      if (g.y > maxY) maxY = g.y;
    }
  }

  for (const panel of panels) {
    panel.pivot2D = {
      x: panel.pivot2D.x - minX,
      y: panel.pivot2D.y - minY,
    };
    panel.rect = computePanelRect2D(
      panel.pivot2D,
      panel.contourLocal,
      panel.frameAngleRad ?? 0
    );
  }

  return {
    minX: 0,
    minY: 0,
    maxX: maxX - minX,
    maxY: maxY - minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/**
 * Builds a real-thickness 3D BufferGeometry for any die-cut cardboard panel
 * lying in its local XZ plane (Y = +t/2 EXTERIOR with unified dieline UVs [0..1],
 * Y = -t/2 INTERIOR with tiled raw board UVs, rim = cut edge).
 */
export function createPanelGeometry(
  panel: DielinePanelSpec,
  thicknessMm: number,
  boundingBox: DielineBoundingBox
): THREE.BufferGeometry {
  const rawPts = panel.contourLocal;
  const pts = signedArea2D(rawPts) >= 0 ? rawPts : [...rawPts].reverse();

  const rawHoles = panel.holesLocal ?? [];
  const holes = rawHoles.map((h) =>
    signedArea2D(h) <= 0 ? h : [...h].reverse()
  );

  // Combined vertex pool matching ShapeUtils.triangulateShape index order
  const allPts: Point2D[] = [...pts, ...holes.flat()];
  const vec2Contour = pts.map((p) => new THREE.Vector2(p.x, p.y));
  const vec2Holes = holes.map((h) => h.map((p) => new THREE.Vector2(p.x, p.y)));
  const faces = THREE.ShapeUtils.triangulateShape(vec2Contour, vec2Holes);

  const halfT = (thicknessMm * MM_TO_UNITS) / 2;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const toDielineUV = (lxMm: number, lyMm: number): [number, number] => {
    const g = panelLocalToGlobal2D(panel, { x: lxMm, y: lyMm });
    const u = (g.x - boundingBox.minX) / Math.max(1e-5, boundingBox.width);
    const v = 1 - (g.y - boundingBox.minY) / Math.max(1e-5, boundingBox.height);
    return [u, v];
  };

  const toInteriorUV = (lxMm: number, lyMm: number): [number, number] => {
    const g = panelLocalToGlobal2D(panel, { x: lxMm, y: lyMm });
    return [g.x / 120, g.y / 120];
  };

  // Group 0: Exterior Top Cap (+Y)
  const exteriorStart = 0;
  for (const [i0, i1, i2] of faces) {
    const a = allPts[i0];
    const b = allPts[i1];
    const c = allPts[i2];
    const crossY = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y);
    const tri = crossY >= 0 ? [a, b, c] : [a, c, b];
    for (const p of tri) {
      positions.push(p.x * MM_TO_UNITS, halfT, p.y * MM_TO_UNITS);
      normals.push(0, 1, 0);
      const [u, v] = toDielineUV(p.x, p.y);
      uvs.push(u, v);
    }
  }
  const exteriorCount = positions.length / 3 - exteriorStart;

  // Group 1: Interior Bottom Cap (-Y)
  const interiorStart = positions.length / 3;
  for (const [i0, i1, i2] of faces) {
    const a = allPts[i0];
    const b = allPts[i1];
    const c = allPts[i2];
    const crossY = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y);
    const tri = crossY <= 0 ? [a, b, c] : [a, c, b];
    for (const p of tri) {
      positions.push(p.x * MM_TO_UNITS, -halfT, p.y * MM_TO_UNITS);
      normals.push(0, -1, 0);
      const [u, v] = toInteriorUV(p.x, p.y);
      uvs.push(u, v);
    }
  }
  const interiorCount = positions.length / 3 - interiorStart;

  // Group 2: Cut Edge Rim (outer contour + interior cutout hole rims)
  const rimStart = positions.length / 3;
  const pushRimLoop = (loop: Point2D[], flipNormal: boolean) => {
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i];
      const b = loop[(i + 1) % loop.length];

      const ax = a.x * MM_TO_UNITS;
      const az = a.y * MM_TO_UNITS;
      const bx = b.x * MM_TO_UNITS;
      const bz = b.y * MM_TO_UNITS;

      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz) || 1;
      const sign = flipNormal ? -1 : 1;
      const nx = (dz / len) * sign;
      const nz = (-dx / len) * sign;

      const quadVerts: Array<[number, number, number, number, number]> = flipNormal
        ? [
            [ax, halfT, az, 0, 1],
            [bx, -halfT, bz, len * 5, 0],
            [bx, halfT, bz, len * 5, 1],
            [ax, halfT, az, 0, 1],
            [ax, -halfT, az, 0, 0],
            [bx, -halfT, bz, len * 5, 0],
          ]
        : [
            [ax, halfT, az, 0, 1],
            [bx, halfT, bz, len * 5, 1],
            [bx, -halfT, bz, len * 5, 0],
            [ax, halfT, az, 0, 1],
            [bx, -halfT, bz, len * 5, 0],
            [ax, -halfT, az, 0, 0],
          ];

      for (const [vx, vy, vz, u, v] of quadVerts) {
        positions.push(vx, vy, vz);
        normals.push(nx, 0, nz);
        uvs.push(u, v);
      }
    }
  };

  pushRimLoop(pts, false);
  for (const hole of holes) {
    // Holes are reversed winding (CCW), so standard pushRimLoop points inward into the hole!
    pushRimLoop(hole, false);
  }
  const rimCount = positions.length / 3 - rimStart;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  geometry.clearGroups();
  geometry.addGroup(exteriorStart, exteriorCount, 0);
  geometry.addGroup(interiorStart, interiorCount, 1);
  geometry.addGroup(rimStart, rimCount, 2);

  geometry.computeBoundingSphere();
  return geometry;
}

export function createCutLinesGeometry(
  panel: DielinePanelSpec,
  thicknessMm: number
): THREE.BufferGeometry | null {
  if (panel.cutPolylinesLocal.length === 0) return null;
  const halfT = (thicknessMm * MM_TO_UNITS) / 2;
  const eps = 0.0008;
  const pts: number[] = [];

  for (const poly of panel.cutPolylinesLocal) {
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i];
      const b = poly[i + 1];
      pts.push(
        a.x * MM_TO_UNITS,
        halfT + eps,
        a.y * MM_TO_UNITS,
        b.x * MM_TO_UNITS,
        halfT + eps,
        b.y * MM_TO_UNITS
      );
      pts.push(
        a.x * MM_TO_UNITS,
        -(halfT + eps),
        a.y * MM_TO_UNITS,
        b.x * MM_TO_UNITS,
        -(halfT + eps),
        b.y * MM_TO_UNITS
      );
    }
  }

  if (pts.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}

export function createCreaseLinesGeometry(
  panel: DielinePanelSpec,
  thicknessMm: number
): THREE.BufferGeometry | null {
  if (panel.creaseLinesLocal.length === 0) return null;
  const halfT = (thicknessMm * MM_TO_UNITS) / 2;
  const eps = 0.0011;
  const pts: number[] = [];
  const lineDistances: number[] = [];

  for (const [a, b] of panel.creaseLinesLocal) {
    const ax = a.x * MM_TO_UNITS;
    const az = a.y * MM_TO_UNITS;
    const bx = b.x * MM_TO_UNITS;
    const bz = b.y * MM_TO_UNITS;
    const segLen = Math.hypot(bx - ax, bz - az);

    pts.push(ax, halfT + eps, az, bx, halfT + eps, bz);
    lineDistances.push(0, segLen);

    pts.push(ax, -(halfT + eps), az, bx, -(halfT + eps), bz);
    lineDistances.push(0, segLen);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute(
    'lineDistance',
    new THREE.Float32BufferAttribute(lineDistances, 1)
  );
  return geo;
}

export interface PanelGeometryBundle {
  mesh: THREE.BufferGeometry;
  cut: THREE.BufferGeometry | null;
  crease: THREE.BufferGeometry | null;
}

export function buildAllPanelGeometries(
  panelList: DielinePanelSpec[],
  thicknessMm: number,
  boundingBox: DielineBoundingBox
): Record<string, PanelGeometryBundle> {
  const map: Record<string, PanelGeometryBundle> = {};
  for (const panel of panelList) {
    map[panel.id] = {
      mesh: createPanelGeometry(panel, thicknessMm, boundingBox),
      cut: createCutLinesGeometry(panel, thicknessMm),
      crease: createCreaseLinesGeometry(panel, thicknessMm),
    };
  }
  return map;
}

export function disposeAllPanelGeometries(
  map: Record<string, PanelGeometryBundle>
) {
  Object.values(map).forEach((entry) => {
    entry.mesh.dispose();
    entry.cut?.dispose();
    entry.crease?.dispose();
  });
}

const _scratchInvParentMat = new THREE.Matrix4();
const _scratchRelMat = new THREE.Matrix4();

/**
 * Grounds and horizontally centers an articulated packaging assembly inside its
 * parent's local coordinate system (so multi-instance placements such as the Home
 * gallery keep their own position/rotation/scale intact) with zero per-frame allocations.
 */
export function groundAndCenterAssembly(
  wrapper: THREE.Group,
  panelList: DielinePanelSpec[],
  meshMap: Record<string, THREE.Mesh | undefined>,
  thicknessUnits: number,
  scratchBox: THREE.Box3,
  scratchVec: THREE.Vector3
) {
  wrapper.position.set(0, 0, 0);
  if (wrapper.parent) {
    wrapper.parent.updateMatrixWorld(true);
    if (Math.abs(wrapper.parent.matrixWorld.determinant()) > 1e-10) {
      _scratchInvParentMat.copy(wrapper.parent.matrixWorld).invert();
    } else {
      _scratchInvParentMat.identity();
    }
  } else {
    wrapper.updateMatrixWorld(true);
    _scratchInvParentMat.identity();
  }

  scratchBox.makeEmpty();
  const halfT = thicknessUnits * 0.5;

  for (let pIdx = 0; pIdx < panelList.length; pIdx++) {
    const panel = panelList[pIdx];
    const mesh = meshMap[panel.id];
    if (!mesh) continue;
    const contour = panel.contourLocal;
    _scratchRelMat.multiplyMatrices(_scratchInvParentMat, mesh.matrixWorld);

    for (let i = 0; i < contour.length; i++) {
      const pt = contour[i];
      const px = pt.x * MM_TO_UNITS;
      const pz = pt.y * MM_TO_UNITS;

      scratchVec.set(px, halfT, pz).applyMatrix4(_scratchRelMat);
      scratchBox.expandByPoint(scratchVec);

      scratchVec.set(px, -halfT, pz).applyMatrix4(_scratchRelMat);
      scratchBox.expandByPoint(scratchVec);
    }
  }

  if (!scratchBox.isEmpty()) {
    wrapper.position.set(
      -(scratchBox.min.x + scratchBox.max.x) * 0.5,
      -scratchBox.min.y,
      -(scratchBox.min.z + scratchBox.max.z) * 0.5
    );
    wrapper.updateMatrixWorld(true);
  }
}

export function updateDielineGuideLineOpacity(
  foldProgress: number,
  cutLineMaterial: THREE.LineBasicMaterial,
  creaseLineMaterial: THREE.LineDashedMaterial
) {
  if (
    cutLineMaterial.userData?.suppressInPresentation ||
    creaseLineMaterial.userData?.suppressInPresentation
  ) {
    cutLineMaterial.opacity = 0;
    cutLineMaterial.visible = false;
    creaseLineMaterial.opacity = 0;
    creaseLineMaterial.visible = false;
    return;
  }

  const dielineEmphasis = 1 - THREE.MathUtils.smoothstep(foldProgress, 0.12, 0.92);
  creaseLineMaterial.opacity = dielineEmphasis * 0.9;
  creaseLineMaterial.visible = creaseLineMaterial.opacity > 0.015;
  cutLineMaterial.opacity = 0.07 + dielineEmphasis * 0.72;
  cutLineMaterial.visible = true;
}

export function ArticulatedPanel({
  panelId,
  bundle,
  boardMaterials,
  cutLineMaterial,
  creaseLineMaterial,
  registerMesh,
}: {
  panelId: string;
  bundle: PanelGeometryBundle;
  boardMaterials: THREE.Material[];
  cutLineMaterial: THREE.LineBasicMaterial;
  creaseLineMaterial: THREE.LineDashedMaterial;
  registerMesh: (id: string, mesh: THREE.Mesh | null) => void;
}) {
  return (
    <group>
      <mesh
        ref={(el) => registerMesh(panelId, el)}
        geometry={bundle.mesh}
        material={boardMaterials}
        castShadow
        receiveShadow
      />
      {bundle.cut && (
        <lineSegments geometry={bundle.cut} material={cutLineMaterial} />
      )}
      {bundle.crease && (
        <lineSegments geometry={bundle.crease} material={creaseLineMaterial} />
      )}
    </group>
  );
}

export function BaseDimensionGuides({
  w,
  d,
  visible,
  isLightBg,
}: {
  w: number;
  d: number;
  visible: boolean;
  isLightBg: boolean;
}) {
  if (!visible) return null;
  const offset = 0.14;
  const tick = 0.04;
  const y = 0.0025;
  const lineColor = isLightBg ? '#64748b' : '#52525b';
  const hw = w / 2;
  const hd = d / 2;

  return (
    <group name="base-dimension-guides">
      <Line
        points={[
          [-hw, y, hd + offset],
          [hw, y, hd + offset],
        ]}
        color={lineColor}
        lineWidth={1}
        transparent
        opacity={0.55}
      />
      <Line
        points={[
          [-hw, y, hd + offset - tick],
          [-hw, y, hd + offset + tick],
        ]}
        color={lineColor}
        lineWidth={1}
        transparent
        opacity={0.55}
      />
      <Line
        points={[
          [hw, y, hd + offset - tick],
          [hw, y, hd + offset + tick],
        ]}
        color={lineColor}
        lineWidth={1}
        transparent
        opacity={0.55}
      />

      <Line
        points={[
          [hw + offset, y, -hd],
          [hw + offset, y, hd],
        ]}
        color={lineColor}
        lineWidth={1}
        transparent
        opacity={0.55}
      />
      <Line
        points={[
          [hw + offset - tick, y, -hd],
          [hw + offset + tick, y, -hd],
        ]}
        color={lineColor}
        lineWidth={1}
        transparent
        opacity={0.55}
      />
      <Line
        points={[
          [hw + offset - tick, y, hd],
          [hw + offset + tick, y, hd],
        ]}
        color={lineColor}
        lineWidth={1}
        transparent
        opacity={0.55}
      />
    </group>
  );
}
