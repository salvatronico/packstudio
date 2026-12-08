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
  smoothstep,
  updateDielineGuideLineOpacity,
} from '../sharedGeometry';

/**
 * Pure mathematical layout for a tubular wraparound Sleeve / Faja.
 *
 * Unfolded 2D dieline (exterior facing viewer, +X right, +Y down):
 *
 *                                             [     infoRect header band     ]
 *   [glueFlap] [  left  ] [  bottom  ] [  right  ] [         top          ]
 *      (G)       (H)          (W)          (H)               (W)
 *
 * All 5 panels share sleeve length D along vertical Y (Z in 3D).
 * A reserved top header band inside boundingBox guarantees a clean info-panel zone
 * while keeping exact 1:1 UV alignment when exporting/reimporting the SVG artboard.
 */
export function computeSleeveLayout(
  input: PackagingDimensions
): DielineLayout {
  const W = Math.max(40, input.width);
  const H = Math.max(15, input.height);
  const D = Math.max(40, input.depth);
  const T = Math.max(0.25, input.thickness);

  const glueWidth = clamp(Math.min(W * 0.22, 18), 10, 22);
  const glueBevel = clamp(Math.min(D * 0.08, 6), 2.5, 7);

  // Reserved clean header space above the flat sleeve strip for <g id="info-panel">
  const headerBand = clamp(D * 0.28, 28, 44);

  const xGlue = 0;
  const xLeft = glueWidth;
  const xBottom = xLeft + H;
  const xRight = xBottom + W;
  const xTop = xRight + H;
  const totalWidth = xTop + W;

  const yStrip = headerBand;
  const totalHeight = headerBand + D;

  const bottomCenterX = xBottom + W / 2;
  const stripCenterY = yStrip + D / 2;

  const boundingBox = {
    minX: 0,
    minY: 0,
    maxX: totalWidth,
    maxY: totalHeight,
    width: totalWidth,
    height: totalHeight,
  };

  // Dedicated empty info-panel zone in the top-right header band
  const infoRect = {
    x: xRight,
    y: 0,
    w: totalWidth - xRight,
    h: headerBand,
    align: 'right' as const,
  };

  // --- 1. BOTTOM (anchor panel) ---
  const bottomPanel: DielinePanelSpec = {
    id: 'bottom',
    label: 'Base (Ancla)',
    rect: { x: xBottom, y: yStrip, w: W, h: D },
    pivot2D: { x: bottomCenterX, y: stripCenterY },
    contourLocal: [
      { x: -W / 2, y: -D / 2 },
      { x: W / 2, y: -D / 2 },
      { x: W / 2, y: D / 2 },
      { x: -W / 2, y: D / 2 },
    ],
    cutPolylinesLocal: [
      [{ x: -W / 2, y: -D / 2 }, { x: W / 2, y: -D / 2 }],
      [{ x: -W / 2, y: D / 2 }, { x: W / 2, y: D / 2 }],
    ],
    creaseLinesLocal: [
      [{ x: -W / 2, y: -D / 2 }, { x: -W / 2, y: D / 2 }], // left hinge
      [{ x: W / 2, y: -D / 2 }, { x: W / 2, y: D / 2 }],   // right hinge
    ],
    guide: {
      title: 'BASE',
      showArrow: true,
      fillHex: '#f1f5f9',
      accentHex: '#475569',
    },
    artworkRole: 'bottom',
  };

  // --- 2. LEFT WALL (pivot on right edge at xBottom, stripCenterY) ---
  const leftPanel: DielinePanelSpec = {
    id: 'left',
    label: 'Lateral Derecho',
    rect: { x: xLeft, y: yStrip, w: H, h: D },
    pivot2D: { x: xBottom, y: stripCenterY },
    contourLocal: [
      { x: -H, y: -D / 2 },
      { x: 0, y: -D / 2 },
      { x: 0, y: D / 2 },
      { x: -H, y: D / 2 },
    ],
    cutPolylinesLocal: [
      [{ x: -H, y: -D / 2 }, { x: 0, y: -D / 2 }],
      [{ x: -H, y: D / 2 }, { x: 0, y: D / 2 }],
    ],
    creaseLinesLocal: [
      [{ x: -H, y: -D / 2 }, { x: -H, y: D / 2 }], // glueFlap hinge
    ],
    guide: {
      title: 'LATERAL DER',
      showArrow: true,
      rotationDeg: -90,
      fillHex: '#fef3c7',
      accentHex: '#b45309',
    },
    artworkRole: 'sideRight',
  };

  // --- 3. GLUE FLAP (beveled ends; pivot on right edge at xLeft) ---
  const glueContour: Point2D[] = [
    { x: -glueWidth, y: -D / 2 + glueBevel },
    { x: 0, y: -D / 2 },
    { x: 0, y: D / 2 },
    { x: -glueWidth, y: D / 2 - glueBevel },
  ];
  const glueFlapPanel: DielinePanelSpec = {
    id: 'glueFlap',
    label: 'Pestaña de Pegado',
    rect: { x: xGlue, y: yStrip, w: glueWidth, h: D },
    pivot2D: { x: xLeft, y: stripCenterY },
    contourLocal: glueContour,
    cutPolylinesLocal: [
      [
        { x: 0, y: -D / 2 },
        { x: -glueWidth, y: -D / 2 + glueBevel },
        { x: -glueWidth, y: D / 2 - glueBevel },
        { x: 0, y: D / 2 },
      ],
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

  // --- 4. RIGHT WALL (pivot on left edge at xRight, stripCenterY) ---
  const rightPanel: DielinePanelSpec = {
    id: 'right',
    label: 'Lateral Izquierdo',
    rect: { x: xRight, y: yStrip, w: H, h: D },
    pivot2D: { x: xRight, y: stripCenterY },
    contourLocal: [
      { x: 0, y: -D / 2 },
      { x: H, y: -D / 2 },
      { x: H, y: D / 2 },
      { x: 0, y: D / 2 },
    ],
    cutPolylinesLocal: [
      [{ x: 0, y: -D / 2 }, { x: H, y: -D / 2 }],
      [{ x: 0, y: D / 2 }, { x: H, y: D / 2 }],
    ],
    creaseLinesLocal: [
      [{ x: H, y: -D / 2 }, { x: H, y: D / 2 }], // top hinge
    ],
    guide: {
      title: 'LATERAL IZQ',
      showArrow: true,
      rotationDeg: 90,
      fillHex: '#dcfce7',
      accentHex: '#15803d',
    },
    artworkRole: 'sideLeft',
  };

  // --- 5. TOP PANEL (Hero top face of the Sleeve; pivot on left edge at xTop) ---
  const topPanel: DielinePanelSpec = {
    id: 'top',
    label: 'Cara Superior (Frente)',
    rect: { x: xTop, y: yStrip, w: W, h: D },
    pivot2D: { x: xTop, y: stripCenterY },
    contourLocal: [
      { x: 0, y: -D / 2 },
      { x: W, y: -D / 2 },
      { x: W, y: D / 2 },
      { x: 0, y: D / 2 },
    ],
    cutPolylinesLocal: [
      [
        { x: 0, y: -D / 2 },
        { x: W, y: -D / 2 },
        { x: W, y: D / 2 },
        { x: 0, y: D / 2 },
      ],
    ],
    creaseLinesLocal: [],
    guide: {
      title: 'CARA SUP / FRENTE',
      showArrow: true,
      fillHex: '#dbeafe',
      accentHex: '#1d4ed8',
    },
    artworkRole: 'hero',
  };

  const panels: Record<string, DielinePanelSpec> = {
    bottom: bottomPanel,
    left: leftPanel,
    glueFlap: glueFlapPanel,
    right: rightPanel,
    top: topPanel,
  };

  return {
    formatId: 'sleeve',
    formatTitle: 'Faja / Funda Envolvente (Sleeve)',
    input: { width: W, height: H, depth: D, thickness: T },
    boundingBox,
    infoRect,
    panels,
    panelList: Object.values(panels),
  };
}

/**
 * Tubular Sleeve Folding Choreography (0 -> 1):
 *   0.00 -> 0.35: Glue flap pre-folds 90° inward so it clears top cleanly
 *   0.05 -> 0.72: Left & right side walls fold 90° forming U-channel
 *   0.35 -> 1.00: Top panel wraps 90° over the top closing the open-ended sleeve
 */
function SleeveMesh({
  dimensions,
  foldProgress,
  materialProps,
  showDimensionGuides,
  isLightBg,
}: PackagingFormatComponentProps) {
  const layout = useMemo(() => computeSleeveLayout(dimensions), [dimensions]);

  const panelGeometries = useMemo(
    () =>
      buildAllPanelGeometries(
        layout.panelList,
        layout.input.thickness,
        layout.boundingBox
      ),
    [layout]
  );

  useEffect(() => {
    return () => disposeAllPanelGeometries(panelGeometries);
  }, [panelGeometries]);

  const positionWrapperRef = useRef<THREE.Group>(null);
  const flipRootRef = useRef<THREE.Group>(null);

  const leftHingeRef = useRef<THREE.Group>(null);
  const glueHingeRef = useRef<THREE.Group>(null);
  const rightHingeRef = useRef<THREE.Group>(null);
  const topHingeRef = useRef<THREE.Group>(null);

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
  const H = layout.input.height * MM_TO_UNITS;
  const D = layout.input.depth * MM_TO_UNITS;
  const T = layout.input.thickness * MM_TO_UNITS;

  useFrame(() => {
    const p = foldRef.current;
    const HALF_PI = Math.PI / 2;

    const glueT = smoothstep(0.0, 0.38, p);
    const sidesT = smoothstep(0.05, 0.72, p);
    const topT = smoothstep(0.35, 1.0, p);

    // Smoothly flip from flat exterior-UP (0) to upright resting on bottom (PI)
    if (flipRootRef.current) {
      flipRootRef.current.rotation.x = smoothstep(0.06, 0.82, p) * Math.PI;
    }

    if (leftHingeRef.current) {
      leftHingeRef.current.rotation.z = sidesT * HALF_PI;
    }
    if (glueHingeRef.current) {
      glueHingeRef.current.rotation.z = glueT * HALF_PI;
      // Tuck glue flap neatly inside top panel by 1.15*T to avoid z-fighting
      glueHingeRef.current.position.x = -H + T * 1.15 * topT;
    }
    if (rightHingeRef.current) {
      rightHingeRef.current.rotation.z = -sidesT * HALF_PI;
    }
    if (topHingeRef.current) {
      topHingeRef.current.rotation.z = -topT * HALF_PI;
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

  const renderPanel = (id: string) => (
    <ArticulatedPanel
      panelId={id}
      bundle={panelGeometries[id]}
      boardMaterials={materialProps.boardMaterials}
      cutLineMaterial={materialProps.cutLineMaterial}
      creaseLineMaterial={materialProps.creaseLineMaterial}
      registerMesh={registerMesh}
    />
  );

  return (
    <group>
      <group ref={positionWrapperRef}>
        <group ref={flipRootRef}>
          {/* Anchor Panel: BOTTOM */}
          {renderPanel('bottom')}

          {/* LEFT WALL -> GLUE FLAP */}
          <group ref={leftHingeRef} position={[-W / 2, 0, 0]}>
            {renderPanel('left')}
            <group ref={glueHingeRef} position={[-H, 0, 0]}>
              {renderPanel('glueFlap')}
            </group>
          </group>

          {/* RIGHT WALL -> TOP FACE */}
          <group ref={rightHingeRef} position={[W / 2, 0, 0]}>
            {renderPanel('right')}
            <group ref={topHingeRef} position={[H, 0, 0]}>
              {renderPanel('top')}
            </group>
          </group>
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
}

export const SLEEVE_FORMAT: PackagingFormat = {
  id: 'sleeve',
  name: 'Faja / Sleeve',
  shortName: 'Sleeve',
  shortDescription: 'Envoltorio tubular abierto para jabones, bandejas o libros.',
  category: 'Envoltorio',
  defaultDimensions: { width: 90, height: 35, depth: 110, thickness: 0.5 },
  dimensionLimits: {
    width: { min: 45, max: 350, step: 1 },
    height: { min: 15, max: 140, step: 1 },
    depth: { min: 45, max: 350, step: 1 },
    thickness: { min: 0.25, max: 2.0, step: 0.05 },
  },
  computeLayout: computeSleeveLayout,
  Component: SleeveMesh,
};
