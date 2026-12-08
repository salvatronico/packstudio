import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type {
  DielineLayout,
  DielinePanelSpec,
  PackagingDimensions,
  PackagingFormat,
  PackagingFormatComponentProps,
  Point2D,
} from '../types';
import {
  BaseDimensionGuides,
  clamp,
  MM_TO_UNITS,
  normalizePanelsToOrigin,
  smoothstep,
  updateDielineGuideLineOpacity,
} from '../sharedGeometry';

interface ConeMathParams {
  dTop: number;    // W (mm)
  slantH: number;  // H (mm)
  dBot: number;    // D (mm)
  thickness: number;
  rTop: number;
  rBot: number;
  sinAlpha: number;
  rOuter: number;
  rInner: number;
  phiMain: number; // Flat sweep angle of full 360° cone (radians)
  phiTab: number;  // Extra sweep angle for side overlap tab (radians)
}

function computeConeParams(input: PackagingDimensions): ConeMathParams {
  const dTop = Math.max(60, input.width);
  const slantH = Math.max(35, input.height);
  // Ensure cup tapers downward realistically (dBot strictly < dTop)
  const rawBot = Math.max(45, input.depth);
  const dBot = Math.min(rawBot, dTop - 4);
  const thickness = Math.max(0.35, input.thickness);

  const rTop = dTop / 2;
  const rBot = dBot / 2;
  const rDiff = clamp(rTop - rBot, 2.0, slantH * 0.62);
  const sinAlpha = rDiff / slantH;

  const rOuter = rTop / sinAlpha;
  const rInner = rOuter - slantH;
  const phiMain = 2 * Math.PI * sinAlpha;

  const tabArcMm = clamp(dTop * 0.17, 12, 18);
  const phiTab = tabArcMm / rOuter;

  return {
    dTop,
    slantH,
    dBot,
    thickness,
    rTop,
    rBot,
    sinAlpha,
    rOuter,
    rInner,
    phiMain,
    phiTab,
  };
}

function coneFlatPoint(r: number, phi: number, rMid: number): Point2D {
  return {
    x: r * Math.sin(phi),
    y: rMid - r * Math.cos(phi),
  };
}

/**
 * Pure mathematical flat dieline layout for a conical Coffee Cup Sleeve (annular sector + side glue tab).
 */
export function computeCoffeeSleeveLayout(
  input: PackagingDimensions
): DielineLayout {
  const cp = computeConeParams(input);
  const rMid = (cp.rOuter + cp.rInner) / 2;
  const halfMain = cp.phiMain / 2;
  const tabStart = -halfMain - cp.phiTab;
  const mainSegs = 32;
  const tabSegs = 4;

  // Main curved annular sector contour (clockwise in +X right, +Y down)
  const mainOuterArc: Point2D[] = [];
  const mainInnerArc: Point2D[] = [];
  for (let i = 0; i <= mainSegs; i++) {
    const t = i / mainSegs;
    const phi = -halfMain + cp.phiMain * t;
    mainOuterArc.push(coneFlatPoint(cp.rOuter, phi, rMid));
  }
  for (let i = mainSegs; i >= 0; i--) {
    const t = i / mainSegs;
    const phi = -halfMain + cp.phiMain * t;
    mainInnerArc.push(coneFlatPoint(cp.rInner, phi, rMid));
  }
  const mainContour = [...mainOuterArc, ...mainInnerArc];

  // Side glue tab (beveled slightly inward along slant height)
  const bevel = clamp(cp.slantH * 0.08, 3, 6);
  const tabOuterArc: Point2D[] = [];
  const tabInnerArc: Point2D[] = [];
  for (let i = 0; i <= tabSegs; i++) {
    const t = i / tabSegs;
    const phi = tabStart + cp.phiTab * t;
    const rO = cp.rOuter - (1 - t) * bevel;
    tabOuterArc.push(coneFlatPoint(rO, phi, rMid));
  }
  for (let i = tabSegs; i >= 0; i--) {
    const t = i / tabSegs;
    const phi = tabStart + cp.phiTab * t;
    const rI = cp.rInner + (1 - t) * bevel;
    tabInnerArc.push(coneFlatPoint(rI, phi, rMid));
  }
  const tabContour = [...tabOuterArc, ...tabInnerArc];

  const creaseTop = coneFlatPoint(cp.rOuter, -halfMain, rMid);
  const creaseBot = coneFlatPoint(cp.rInner, -halfMain, rMid);

  const mainPanel: DielinePanelSpec = {
    id: 'sleeveBody',
    label: 'Faja Vaso Café',
    rect: { x: 0, y: 0, w: 1, h: 1 },
    pivot2D: { x: 0, y: 0 },
    contourLocal: mainContour,
    cutPolylinesLocal: [
      mainOuterArc,
      [mainOuterArc[mainOuterArc.length - 1], mainInnerArc[0]],
      mainInnerArc,
    ],
    creaseLinesLocal: [[creaseTop, creaseBot]],
    guide: {
      title: 'FAJA CAFÉ',
      showArrow: true,
      fillHex: '#dbeafe',
      accentHex: '#1d4ed8',
    },
    artworkRole: 'hero',
  };

  const tabPanel: DielinePanelSpec = {
    id: 'glueTab',
    label: 'Pestaña Pegado',
    rect: { x: 0, y: 0, w: 1, h: 1 },
    pivot2D: { x: 0, y: 0 },
    contourLocal: tabContour,
    cutPolylinesLocal: [
      tabOuterArc,
      [tabOuterArc[0], tabInnerArc[tabInnerArc.length - 1]],
      tabInnerArc,
    ],
    creaseLinesLocal: [],
    guide: {
      title: 'PEGADO',
      showArrow: false,
      subtle: true,
      fillHex: '#e2e8f0',
      accentHex: '#64748b',
    },
    artworkRole: 'glue',
  };

  const panelList = [mainPanel, tabPanel];
  const rawBox = normalizePanelsToOrigin(panelList);

  // Reserve a clean header band above the curved fan for <g id="info-panel">
  const headerBand = clamp(cp.slantH * 0.56, 30, 44);
  for (const p of panelList) {
    p.pivot2D.y += headerBand;
    p.rect.y += headerBand;
  }

  const boundingBox = {
    minX: 0,
    minY: 0,
    maxX: rawBox.width,
    maxY: rawBox.height + headerBand,
    width: rawBox.width,
    height: rawBox.height + headerBand,
  };

  const infoRect = {
    x: boundingBox.width * 0.32,
    y: 0,
    w: boundingBox.width * 0.68,
    h: headerBand - 2,
    align: 'right' as const,
  };

  return {
    formatId: 'coffee-sleeve',
    formatTitle: 'Faja Cónica para Vaso de Café',
    input: {
      width: cp.dTop,
      height: cp.slantH,
      depth: cp.dBot,
      thickness: cp.thickness,
    },
    boundingBox,
    infoRect,
    panels: {
      sleeveBody: mainPanel,
      glueTab: tabPanel,
    },
    panelList,
  };
}

const TAB_SEGS = 4;
const MAIN_SEGS = 32;
const TOTAL_SEGS = TAB_SEGS + MAIN_SEGS;

/**
 * True Isometric Conical Rolling Mesh:
 * Subdivides the curved annular sector into 36 strips and smoothly bends them isometrically
 * (preserving every arc length & slant distance with ZERO UV stretching) from a flat fan (0%)
 * into a seamless truncated 3D coffee cup cone (100%).
 */
function CoffeeSleeveMesh({
  dimensions,
  foldProgress,
  materialProps,
  showDimensionGuides,
  isLightBg,
}: PackagingFormatComponentProps) {
  const cp = useMemo(() => computeConeParams(dimensions), [dimensions]);
  const layout = useMemo(
    () => computeCoffeeSleeveLayout(dimensions),
    [dimensions]
  );

  // Pre-build static topology + fixed exact flat-dieline UVs [0..1]
  const { meshGeo, cutGeo, creaseGeo, sampleParams } = useMemo(() => {
    const rMid = (cp.rOuter + cp.rInner) / 2;
    const halfMain = cp.phiMain / 2;
    const tabStart = -halfMain - cp.phiTab;
    const bevel = clamp(cp.slantH * 0.08, 3, 6);
    const pivot = layout.panels.sleeveBody.pivot2D;
    const bbox = layout.boundingBox;

    // Sample parameters along angular strip index 0..TOTAL_SEGS
    const samples: Array<{
      uNorm: number; // Position in units of phiMain (0 = center spine, [-0.5..+0.5] = full 360°)
      rInner: number;
      rOuter: number;
      isTab: boolean;
      tabDepthFactor: number; // 1 at far left tip of tab, 0 at seam
      uvBot: [number, number];
      uvTop: [number, number];
      uvIntBot: [number, number];
      uvIntTop: [number, number];
    }> = [];

    for (let i = 0; i <= TOTAL_SEGS; i++) {
      let phi: number;
      let rI = cp.rInner;
      let rO = cp.rOuter;
      let isTab = false;
      let tabDepthFactor = 0;

      if (i < TAB_SEGS) {
        const t = i / TAB_SEGS;
        phi = tabStart + cp.phiTab * t;
        rO = cp.rOuter - (1 - t) * bevel;
        rI = cp.rInner + (1 - t) * bevel;
        isTab = true;
        tabDepthFactor = 1 - t;
      } else {
        const t = (i - TAB_SEGS) / MAIN_SEGS;
        phi = -halfMain + cp.phiMain * t;
      }

      const fBot = coneFlatPoint(rI, phi, rMid);
      const fTop = coneFlatPoint(rO, phi, rMid);
      const gxBot = pivot.x + fBot.x;
      const gyBot = pivot.y + fBot.y;
      const gxTop = pivot.x + fTop.x;
      const gyTop = pivot.y + fTop.y;

      samples.push({
        uNorm: phi / cp.phiMain,
        rInner: rI,
        rOuter: rO,
        isTab,
        tabDepthFactor,
        uvBot: [gxBot / bbox.width, 1 - gyBot / bbox.height],
        uvTop: [gxTop / bbox.width, 1 - gyTop / bbox.height],
        uvIntBot: [gxBot / 120, gyBot / 120],
        uvIntTop: [gxTop / 120, gyTop / 120],
      });
    }

    // Topology:
    // Group 0 (Exterior): TOTAL_SEGS * 6 vertices
    // Group 1 (Interior): TOTAL_SEGS * 6 vertices
    // Group 2 (Rim edges: top arc + bottom arc + left end + right end): (TOTAL_SEGS * 2 + 2) * 6 vertices
    const extVerts = TOTAL_SEGS * 6;
    const intVerts = TOTAL_SEGS * 6;
    const rimVerts = (TOTAL_SEGS * 2 + 2) * 6;
    const totalVerts = extVerts + intVerts + rimVerts;

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);

    // Fill static UVs once
    let uvIdx = 0;
    const pushUV = (u: number, v: number) => {
      uvs[uvIdx++] = u;
      uvs[uvIdx++] = v;
    };

    // Exterior UVs
    for (let i = 0; i < TOTAL_SEGS; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      // Tri 1: aTop, aBot, bTop; Tri 2: bTop, aBot, bBot
      pushUV(...a.uvTop);
      pushUV(...a.uvBot);
      pushUV(...b.uvTop);
      pushUV(...b.uvTop);
      pushUV(...a.uvBot);
      pushUV(...b.uvBot);
    }
    // Interior UVs
    for (let i = 0; i < TOTAL_SEGS; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      pushUV(...a.uvTop);
      pushUV(...b.uvTop);
      pushUV(...a.uvBot);
      pushUV(...b.uvTop);
      pushUV(...b.uvBot);
      pushUV(...a.uvBot);
    }
    // Rim UVs (simple edge tiling)
    for (let q = 0; q < TOTAL_SEGS * 2 + 2; q++) {
      pushUV(0, 1);
      pushUV(1, 1);
      pushUV(1, 0);
      pushUV(0, 1);
      pushUV(1, 0);
      pushUV(0, 0);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.clearGroups();
    geo.addGroup(0, extVerts, 0);
    geo.addGroup(extVerts, intVerts, 1);
    geo.addGroup(extVerts + intVerts, rimVerts, 2);

    // Cut outline lineSegments (top arc + bottom arc + 2 side ends on exterior & interior)
    const cutSegCount = (TOTAL_SEGS * 2 + 2) * 2;
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(cutSegCount * 2 * 3), 3)
    );

    // Crease line at seam i = TAB_SEGS (exterior & interior)
    const crGeo = new THREE.BufferGeometry();
    crGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(2 * 2 * 3), 3)
    );
    const slantUnits = cp.slantH * MM_TO_UNITS;
    crGeo.setAttribute(
      'lineDistance',
      new THREE.Float32BufferAttribute([0, slantUnits, 0, slantUnits], 1)
    );

    return {
      meshGeo: geo,
      cutGeo: cGeo,
      creaseGeo: crGeo,
      sampleParams: samples,
    };
  }, [cp, layout]);

  useEffect(() => {
    return () => {
      meshGeo.dispose();
      cutGeo.dispose();
      creaseGeo.dispose();
    };
  }, [meshGeo, cutGeo, creaseGeo]);

  const positionWrapperRef = useRef<THREE.Group>(null);
  const flipRootRef = useRef<THREE.Group>(null);
  const foldRef = useRef(foldProgress);
  foldRef.current = foldProgress;

  // Scratch buffers for zero-allocation isometric morphing
  const evalCacheRef = useRef(
    Array.from({ length: TOTAL_SEGS + 1 }, () => ({
      botExt: new THREE.Vector3(),
      topExt: new THREE.Vector3(),
      botInt: new THREE.Vector3(),
      topInt: new THREE.Vector3(),
      normal: new THREE.Vector3(),
    }))
  );
  const scratchBoxRef = useRef(new THREE.Box3());
  const scratchVecRef = useRef(new THREE.Vector3());
  const scratchInvParentRef = useRef(new THREE.Matrix4());
  const scratchRelMatRef = useRef(new THREE.Matrix4());

  useFrame(() => {
    const p = foldRef.current;
    const k = smoothstep(0.0, 1.0, p);

    // Instantaneous isometric cone parameters:
    // Sweep grows from phiMain (flat) -> 2*PI (closed 360° truncated cone)
    const thetaSpan = cp.phiMain + k * (Math.PI * 2 - cp.phiMain);
    const sinBeta = clamp(cp.phiMain / thetaSpan, 0.001, 1.0);
    const cosBeta = Math.sqrt(Math.max(0, 1 - sinBeta * sinBeta));
    const rMid = (cp.rOuter + cp.rInner) / 2;
    const halfT = (cp.thickness * MM_TO_UNITS) / 2;
    const T = cp.thickness * MM_TO_UNITS;
    const tabTuck = smoothstep(0.55, 1.0, p);

    const cache = evalCacheRef.current;

    for (let i = 0; i <= TOTAL_SEGS; i++) {
      const sp = sampleParams[i];
      const theta = sp.uNorm * thetaSpan;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Exact unit outward normal on isometric cone (points +Y at flat, outward at closed!)
      const nx = cosBeta * sinT;
      const ny = sinBeta;
      const nz = -cosBeta * cosT;

      // Subtle inward tuck on glue tab as cone closes so tab nests cleanly inside seam
      const inwardOffset = sp.isTab ? -T * (1.15 + sp.tabDepthFactor * 0.25) * tabTuck : 0;

      const evalPt = (sMm: number, out: THREE.Vector3, nShift: number) => {
        const s = sMm * MM_TO_UNITS;
        const r = s * sinBeta;
        const px = r * sinT;
        const py = -(s - rMid * MM_TO_UNITS) * cosBeta;
        const pz = -r * cosT + rMid * MM_TO_UNITS * sinBeta;
        const totalN = nShift + inwardOffset;
        out.set(px + nx * totalN, py + ny * totalN, pz + nz * totalN);
      };

      const entry = cache[i];
      entry.normal.set(nx, ny, nz);
      evalPt(sp.rInner, entry.botExt, halfT);
      evalPt(sp.rOuter, entry.topExt, halfT);
      evalPt(sp.rInner, entry.botInt, -halfT);
      evalPt(sp.rOuter, entry.topInt, -halfT);
    }

    // Write vertex positions & normals into meshGeo
    const posArr = meshGeo.attributes.position.array as Float32Array;
    const normArr = meshGeo.attributes.normal.array as Float32Array;
    let ptr = 0;

    const writeVert = (v: THREE.Vector3, n: THREE.Vector3, sign = 1) => {
      posArr[ptr] = v.x;
      posArr[ptr + 1] = v.y;
      posArr[ptr + 2] = v.z;
      normArr[ptr] = n.x * sign;
      normArr[ptr + 1] = n.y * sign;
      normArr[ptr + 2] = n.z * sign;
      ptr += 3;
    };

    // Group 0: Exterior (+normal)
    for (let i = 0; i < TOTAL_SEGS; i++) {
      const a = cache[i];
      const b = cache[i + 1];
      writeVert(a.topExt, a.normal, 1);
      writeVert(a.botExt, a.normal, 1);
      writeVert(b.topExt, b.normal, 1);
      writeVert(b.topExt, b.normal, 1);
      writeVert(a.botExt, a.normal, 1);
      writeVert(b.botExt, b.normal, 1);
    }

    // Group 1: Interior (-normal)
    for (let i = 0; i < TOTAL_SEGS; i++) {
      const a = cache[i];
      const b = cache[i + 1];
      writeVert(a.topInt, a.normal, -1);
      writeVert(b.topInt, b.normal, -1);
      writeVert(a.botInt, a.normal, -1);
      writeVert(b.topInt, b.normal, -1);
      writeVert(b.botInt, b.normal, -1);
      writeVert(a.botInt, a.normal, -1);
    }

    // Group 2: Cut edge rims (top arc, bottom arc, left end, right end)
    const rimN = scratchVecRef.current;
    const writeRimQuad = (
      aExt: THREE.Vector3,
      bExt: THREE.Vector3,
      bInt: THREE.Vector3,
      aInt: THREE.Vector3
    ) => {
      const ux = bExt.x - aExt.x;
      const uy = bExt.y - aExt.y;
      const uz = bExt.z - aExt.z;
      const vx = aInt.x - aExt.x;
      const vy = aInt.y - aExt.y;
      const vz = aInt.z - aExt.z;
      rimN.set(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx).normalize();

      writeVert(aExt, rimN, 1);
      writeVert(bExt, rimN, 1);
      writeVert(bInt, rimN, 1);
      writeVert(aExt, rimN, 1);
      writeVert(bInt, rimN, 1);
      writeVert(aInt, rimN, 1);
    };

    for (let i = 0; i < TOTAL_SEGS; i++) {
      const a = cache[i];
      const b = cache[i + 1];
      writeRimQuad(a.topExt, b.topExt, b.topInt, a.topInt);
      writeRimQuad(b.botExt, a.botExt, a.botInt, b.botInt);
    }
    writeRimQuad(cache[0].botExt, cache[0].topExt, cache[0].topInt, cache[0].botInt);
    writeRimQuad(
      cache[TOTAL_SEGS].topExt,
      cache[TOTAL_SEGS].botExt,
      cache[TOTAL_SEGS].botInt,
      cache[TOTAL_SEGS].topInt
    );

    meshGeo.attributes.position.needsUpdate = true;
    meshGeo.attributes.normal.needsUpdate = true;

    // Update cut & crease outlines cleanly
    const cArr = cutGeo.attributes.position.array as Float32Array;
    let cPtr = 0;
    const pushSeg = (u: THREE.Vector3, v: THREE.Vector3) => {
      cArr[cPtr++] = u.x;
      cArr[cPtr++] = u.y;
      cArr[cPtr++] = u.z;
      cArr[cPtr++] = v.x;
      cArr[cPtr++] = v.y;
      cArr[cPtr++] = v.z;
    };
    for (let i = 0; i < TOTAL_SEGS; i++) {
      pushSeg(cache[i].topExt, cache[i + 1].topExt);
      pushSeg(cache[i].botExt, cache[i + 1].botExt);
      pushSeg(cache[i].topInt, cache[i + 1].topInt);
      pushSeg(cache[i].botInt, cache[i + 1].botInt);
    }
    pushSeg(cache[0].topExt, cache[0].botExt);
    pushSeg(cache[TOTAL_SEGS].topExt, cache[TOTAL_SEGS].botExt);
    pushSeg(cache[0].topInt, cache[0].botInt);
    pushSeg(cache[TOTAL_SEGS].topInt, cache[TOTAL_SEGS].botInt);
    cutGeo.attributes.position.needsUpdate = true;

    const crArr = creaseGeo.attributes.position.array as Float32Array;
    const seam = cache[TAB_SEGS];
    crArr.set([
      seam.topExt.x, seam.topExt.y, seam.topExt.z,
      seam.botExt.x, seam.botExt.y, seam.botExt.z,
      seam.topInt.x, seam.topInt.y, seam.topInt.z,
      seam.botInt.x, seam.botInt.y, seam.botInt.z,
    ]);
    creaseGeo.attributes.position.needsUpdate = true;

    updateDielineGuideLineOpacity(
      p,
      materialProps.cutLineMaterial,
      materialProps.creaseLineMaterial
    );

    // Rotate around Z from 0 (flat fan) -> PI (wide cup rim at +Y TOP, spine facing -Z camera upright!)
    if (flipRootRef.current) {
      flipRootRef.current.rotation.z = smoothstep(0.05, 0.9, p) * Math.PI;
    }

    // Exact parent-local grounding (minY = 0) & horizontal centering
    const wrapper = positionWrapperRef.current;
    const flip = flipRootRef.current;
    if (!wrapper || !flip) return;

    wrapper.position.set(0, 0, 0);
    const invParent = scratchInvParentRef.current;
    if (wrapper.parent) {
      wrapper.parent.updateMatrixWorld(true);
      if (Math.abs(wrapper.parent.matrixWorld.determinant()) > 1e-10) {
        invParent.copy(wrapper.parent.matrixWorld).invert();
      } else {
        invParent.identity();
      }
    } else {
      wrapper.updateMatrixWorld(true);
      invParent.identity();
    }

    const bbox = scratchBoxRef.current;
    const vec = scratchVecRef.current;
    bbox.makeEmpty();
    const relMat = scratchRelMatRef.current.multiplyMatrices(
      invParent,
      flip.matrixWorld
    );

    for (let i = 0; i <= TOTAL_SEGS; i++) {
      const e = cache[i];
      vec.copy(e.botExt).applyMatrix4(relMat);
      bbox.expandByPoint(vec);
      vec.copy(e.topExt).applyMatrix4(relMat);
      bbox.expandByPoint(vec);
      vec.copy(e.botInt).applyMatrix4(relMat);
      bbox.expandByPoint(vec);
      vec.copy(e.topInt).applyMatrix4(relMat);
      bbox.expandByPoint(vec);
    }

    if (!bbox.isEmpty()) {
      wrapper.position.set(
        -(bbox.min.x + bbox.max.x) * 0.5,
        -bbox.min.y,
        -(bbox.min.z + bbox.max.z) * 0.5
      );
      wrapper.updateMatrixWorld(true);
    }
  });

  const dTopUnits = cp.dTop * MM_TO_UNITS;

  return (
    <group>
      <group ref={positionWrapperRef}>
        <group ref={flipRootRef}>
          <mesh
            geometry={meshGeo}
            material={materialProps.boardMaterials}
            castShadow
            receiveShadow
          />
          <lineSegments
            geometry={cutGeo}
            material={materialProps.cutLineMaterial}
          />
          <lineSegments
            geometry={creaseGeo}
            material={materialProps.creaseLineMaterial}
          />
        </group>
      </group>

      <BaseDimensionGuides
        w={dTopUnits}
        d={dTopUnits}
        visible={showDimensionGuides && foldProgress > 0.85}
        isLightBg={isLightBg}
      />
    </group>
  );
}

export const COFFEE_SLEEVE_FORMAT: PackagingFormat = {
  id: 'coffee-sleeve',
  name: 'Faja Vaso Café',
  shortName: 'Faja Café',
  shortDescription: 'Protector cónico curvo con enrollado real para vasos de café.',
  category: 'Café & Bar',
  defaultDimensions: { width: 82, height: 62, depth: 70, thickness: 0.75 },
  dimensionLimits: {
    width: { min: 65, max: 110, step: 1 },
    height: { min: 45, max: 95, step: 1 },
    depth: { min: 52, max: 96, step: 1 },
    thickness: { min: 0.4, max: 1.8, step: 0.05 },
  },
  computeLayout: computeCoffeeSleeveLayout,
  Component: CoffeeSleeveMesh,
};
