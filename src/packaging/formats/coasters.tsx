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
  ArticulatedPanel,
  BaseDimensionGuides,
  buildAllPanelGeometries,
  clamp,
  disposeAllPanelGeometries,
  groundAndCenterAssembly,
  MM_TO_UNITS,
  sampleArc,
  smoothstep,
  updateDielineGuideLineOpacity,
} from '../sharedGeometry';

function buildCoasterLayout(
  kind: 'coaster-round' | 'coaster-square',
  input: PackagingDimensions
): DielineLayout {
  const W = Math.max(60, input.width);
  const D = Math.max(60, input.depth);
  const T = clamp(Math.max(input.thickness, input.height), 1.2, 5.0);

  // Reserved clean header band above the coaster inside boundingBox for <g id="info-panel">
  const headerBand = clamp(Math.max(W, D) * 0.34, 30, 44);
  const sidePad = 6;
  const totalWidth = W + sidePad * 2;
  const totalHeight = headerBand + D + sidePad;
  const cx = totalWidth / 2;
  const cy = headerBand + D / 2;

  let contourLocal: Point2D[] = [];

  if (kind === 'coaster-round') {
    const rx = W / 2;
    const ry = D / 2;
    const segs = 64;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      contourLocal.push({
        x: Math.cos(a) * rx,
        y: Math.sin(a) * ry,
      });
    }
  } else {
    const hw = W / 2;
    const hd = D / 2;
    const r = clamp(Math.min(W, D) * 0.14, 6, 18);
    // Clockwise in (+X right, +Y down)
    const tr = sampleArc(hw - r, -hd + r, r, -Math.PI / 2, 0, 8);
    const br = sampleArc(hw - r, hd - r, r, 0, Math.PI / 2, 8);
    const bl = sampleArc(-hw + r, hd - r, r, Math.PI / 2, Math.PI, 8);
    const tl = sampleArc(-hw + r, -hd + r, r, Math.PI, Math.PI * 1.5, 8);
    contourLocal = [...tr, ...br, ...bl, ...tl];
  }

  const closedCut = [...contourLocal, contourLocal[0]];

  const coasterPanel: DielinePanelSpec = {
    id: 'coaster',
    label:
      kind === 'coaster-round' ? 'Posavasos Circular' : 'Posavasos Cuadrado',
    rect: { x: cx - W / 2, y: cy - D / 2, w: W, h: D },
    pivot2D: { x: cx, y: cy },
    contourLocal,
    cutPolylinesLocal: [closedCut],
    creaseLinesLocal: [],
    guide: {
      title: kind === 'coaster-round' ? 'POSAVASOS' : 'POSAVASOS',
      showArrow: true,
      fillHex: '#dbeafe',
      accentHex: '#1d4ed8',
    },
    artworkRole: 'hero',
  };

  return {
    formatId: kind,
    formatTitle:
      kind === 'coaster-round'
        ? 'Posavasos Circular'
        : 'Posavasos Cuadrado Redondeado',
    input: { width: W, height: input.height, depth: D, thickness: T },
    boundingBox: {
      minX: 0,
      minY: 0,
      maxX: totalWidth,
      maxY: totalHeight,
      width: totalWidth,
      height: totalHeight,
    },
    infoRect: {
      x: 4,
      y: 0,
      w: totalWidth - 8,
      h: headerBand - 2,
      align: 'right',
    },
    panels: { coaster: coasterPanel },
    panelList: [coasterPanel],
  };
}

function createCoasterMeshComponent(kind: 'coaster-round' | 'coaster-square') {
  return function CoasterMesh({
    dimensions,
    foldProgress,
    materialProps,
    showDimensionGuides,
    isLightBg,
  }: PackagingFormatComponentProps) {
    const layout = useMemo(
      () => buildCoasterLayout(kind, dimensions),
      [dimensions]
    );

    const panelGeometries = useMemo(
      () =>
        buildAllPanelGeometries(
          layout.panelList,
          layout.input.thickness,
          layout.boundingBox
        ),
      [layout]
    );

    useEffect(
      () => () => disposeAllPanelGeometries(panelGeometries),
      [panelGeometries]
    );

    const positionWrapperRef = useRef<THREE.Group>(null);
    const tiltRef = useRef<THREE.Group>(null);

    const foldRef = useRef(foldProgress);
    foldRef.current = foldProgress;

    const meshMapRef = useRef<Record<string, THREE.Mesh | undefined>>({});
    const registerMesh = (id: string, mesh: THREE.Mesh | null) => {
      if (mesh) meshMapRef.current[id] = mesh;
      else delete meshMapRef.current[id];
    };

    const scratchBoxRef = useRef(new THREE.Box3());
    const scratchVecRef = useRef(new THREE.Vector3());

    const W = layout.input.width * MM_TO_UNITS;
    const D = layout.input.depth * MM_TO_UNITS;
    const T = layout.input.thickness * MM_TO_UNITS;

    useFrame(() => {
      const p = foldRef.current;
      const presentT = smoothstep(0.0, 1.0, p);

      // Subtle photographic presentation tilt facing the -Z 3/4 camera at 100%,
      // while lying 100% flat on the floor at 0% (Troquel Plano).
      if (tiltRef.current) {
        // Rotate Y=180° smoothly? No—keep text upright facing -Z by tilting front edge down slightly!
        // Note: on flat coaster, -Z is TOP of artwork and +Z is BOTTOM.
        // Rotating around +X by -22° lifts -Z (top) UP and lowers +Z (bottom) toward the floor,
        // tilting the artwork face toward +Z? Wait: our 3/4 camera is at (-X, +Y, -Z)!
        // Rotating around +X by +22° lifts +Z UP and lowers -Z DOWN, tilting exterior normal (+Y) toward -Z camera!
        // Wait: if we want artwork upright facing -Z camera, rotate Y by PI when presenting OR tilt gently!
        // Actually keeping rotation.y = 0 and rotation.x = 0 (flat tabletop coaster with crisp thick rim)
        // OR gentle +16° easel lift with Y=PI so text reads upright toward -Z camera!
        // Let's check: with Y = PI, -Z (top of artwork) moves to +Z (back, lifted UP!) and +Z (bottom) moves to -Z (front, resting on floor!),
        // and rotating around local X by -0.32 rad tilts the face cleanly toward the -Z front camera, 100% UPRIGHT!
        tiltRef.current.rotation.y = presentT * Math.PI;
        tiltRef.current.rotation.x = -presentT * 0.28;
      }

      updateDielineGuideLineOpacity(
        p,
        materialProps.cutLineMaterial,
        materialProps.creaseLineMaterial
      );

      if (positionWrapperRef.current) {
        groundAndCenterAssembly(
          positionWrapperRef.current,
          layout.panelList,
          meshMapRef.current,
          T,
          scratchBoxRef.current,
          scratchVecRef.current
        );
      }
    });

    return (
      <group>
        <group ref={positionWrapperRef}>
          <group ref={tiltRef}>
            <ArticulatedPanel
              panelId="coaster"
              bundle={panelGeometries.coaster}
              boardMaterials={materialProps.boardMaterials}
              cutLineMaterial={materialProps.cutLineMaterial}
              creaseLineMaterial={materialProps.creaseLineMaterial}
              registerMesh={registerMesh}
            />
          </group>
        </group>

        <BaseDimensionGuides
          w={W}
          d={D}
          visible={showDimensionGuides && foldProgress > 0.85}
          isLightBg={isLightBg}
        />
      </group>
    );
  };
}

export const COASTER_ROUND_FORMAT: PackagingFormat = {
  id: 'coaster-round',
  name: 'Posavasos Redondo',
  shortName: 'Posavasos Redondo',
  shortDescription: 'Disco circular troquelado de cartón grueso absorbente.',
  category: 'Café & Bar',
  defaultDimensions: { width: 95, height: 2, depth: 95, thickness: 2.0 },
  dimensionLimits: {
    width: { min: 65, max: 140, step: 1 },
    height: { min: 1.2, max: 5, step: 0.2 },
    depth: { min: 65, max: 140, step: 1 },
    thickness: { min: 1.2, max: 4.5, step: 0.1 },
  },
  computeLayout: (d) => buildCoasterLayout('coaster-round', d),
  Component: createCoasterMeshComponent('coaster-round'),
};

export const COASTER_SQUARE_FORMAT: PackagingFormat = {
  id: 'coaster-square',
  name: 'Posavasos Cuadrado',
  shortName: 'Posavasos Cuadrado',
  shortDescription: 'Posavasos cuadrado con esquinas redondeadas y canto grueso.',
  category: 'Café & Bar',
  defaultDimensions: { width: 90, height: 2, depth: 90, thickness: 2.0 },
  dimensionLimits: {
    width: { min: 65, max: 140, step: 1 },
    height: { min: 1.2, max: 5, step: 0.2 },
    depth: { min: 65, max: 140, step: 1 },
    thickness: { min: 1.2, max: 4.5, step: 0.1 },
  },
  computeLayout: (d) => buildCoasterLayout('coaster-square', d),
  Component: createCoasterMeshComponent('coaster-square'),
};
