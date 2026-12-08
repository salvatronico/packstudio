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

/**
 * Pure mathematical layout for a classic 1-piece E-Commerce Mailer Box (FEFCO 0427 style).
 *
 * Unfolded 2D dieline (exterior facing viewer, +X right, +Y down):
 *
 *                               [   frontFlap   ]   (empty infoRect!)
 *                 [lidEarLeft ] [    topLid     ] [lidEarRight ]
 *                               [   backWall    ]
 *                 [ leftWall  ] [     base      ] [ rightWall  ]
 *                 [leftFrEar  ] [   frontWall   ] [rightFrEar  ]
 */
export function computeMailerBoxLayout(
  input: PackagingDimensions
): DielineLayout {
  const W = Math.max(80, input.width);
  const H = Math.max(30, input.height);
  const D = Math.max(60, input.depth);
  const T = Math.max(0.5, input.thickness);

  const flapH = clamp(H * 0.9, 20, H - 1.5);
  const flapInset = clamp(Math.max(1.2, T * 0.9), 1.2, 3.0);
  const flapRadius = clamp(Math.min(flapH * 0.35, 10), 3, 10);

  const lidEarW = clamp(H * 0.84, 18, H - 2);
  const lidEarChamfer = clamp(Math.min(D * 0.14, 12), 4, 14);
  const lidEarInset = clamp(Math.max(1.2, T), 1.2, 3);

  const frontEarLen = clamp(Math.min(W * 0.28, H * 1.15), 20, W * 0.42);
  const frontEarChamfer = clamp(Math.min(H * 0.2, 10), 3, 12);

  // Global 2D bounding coordinates (origin 0,0 at top-left)
  const sideColW = H;
  const xBase = sideColW;
  const xRight = xBase + W;
  const totalWidth = xRight + sideColW;

  const yTopLid = flapH;
  const yBack = yTopLid + D;
  const yBase = yBack + H;
  const yFront = yBase + D;
  const bottomExtend = Math.max(H, frontEarLen);
  const totalHeight = yFront + bottomExtend;

  const baseCenterX = xBase + W / 2;
  const baseCenterY = yBase + D / 2;

  const boundingBox = {
    minX: 0,
    minY: 0,
    maxX: totalWidth,
    maxY: totalHeight,
    width: totalWidth,
    height: totalHeight,
  };

  // Guaranteed empty rectangle in the top-right corner beside frontFlap (above lidEarRight)
  const infoRect = {
    x: xRight,
    y: 0,
    w: sideColW,
    h: flapH,
    align: 'right' as const,
  };

  // --- 1. BASE (anchor panel) ---
  const basePanel: DielinePanelSpec = {
    id: 'base',
    label: 'Base (Ancla)',
    rect: { x: xBase, y: yBase, w: W, h: D },
    pivot2D: { x: baseCenterX, y: baseCenterY },
    contourLocal: [
      { x: -W / 2, y: -D / 2 },
      { x: W / 2, y: -D / 2 },
      { x: W / 2, y: D / 2 },
      { x: -W / 2, y: D / 2 },
    ],
    cutPolylinesLocal: [],
    creaseLinesLocal: [
      [{ x: -W / 2, y: -D / 2 }, { x: W / 2, y: -D / 2 }], // backWall
      [{ x: -W / 2, y: D / 2 }, { x: W / 2, y: D / 2 }],   // frontWall
      [{ x: -W / 2, y: -D / 2 }, { x: -W / 2, y: D / 2 }], // leftWall
      [{ x: W / 2, y: -D / 2 }, { x: W / 2, y: D / 2 }],   // rightWall
    ],
    guide: {
      title: 'BASE',
      showArrow: true,
      fillHex: '#f1f5f9',
      accentHex: '#475569',
    },
    artworkRole: 'bottom',
  };

  // --- 2. LEFT WALL (pivot on its right edge at xBase, baseCenterY) ---
  const leftWallPanel: DielinePanelSpec = {
    id: 'leftWall',
    label: 'Lateral Derecho',
    rect: { x: 0, y: yBase, w: H, h: D },
    pivot2D: { x: xBase, y: baseCenterY },
    contourLocal: [
      { x: -H, y: -D / 2 },
      { x: 0, y: -D / 2 },
      { x: 0, y: D / 2 },
      { x: -H, y: D / 2 },
    ],
    cutPolylinesLocal: [
      [
        { x: 0, y: -D / 2 },
        { x: -H, y: -D / 2 },
        { x: -H, y: D / 2 },
      ],
    ],
    creaseLinesLocal: [
      [{ x: -H + 1, y: D / 2 }, { x: -1, y: D / 2 }], // leftFrontEar hinge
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

  // --- 3. LEFT FRONT EAR (child of leftWall at (0, +D/2)) ---
  const leftFrontEarContour: Point2D[] = [
    { x: -1.0, y: 0 },
    { x: -1.0, y: frontEarLen - frontEarChamfer },
    { x: -frontEarChamfer, y: frontEarLen },
    { x: -H + frontEarChamfer, y: frontEarLen },
    { x: -H + 1.0, y: frontEarLen - frontEarChamfer * 0.6 },
    { x: -H + 1.0, y: 0 },
  ];
  const leftFrontEarPanel: DielinePanelSpec = {
    id: 'leftFrontEar',
    label: 'Oreja Frontal Der.',
    rect: { x: 1, y: yFront, w: H - 2, h: frontEarLen },
    pivot2D: { x: xBase, y: yFront },
    contourLocal: leftFrontEarContour,
    cutPolylinesLocal: [leftFrontEarContour],
    creaseLinesLocal: [],
    guide: {
      title: 'OREJA',
      showArrow: false,
      subtle: true,
      fillHex: '#fef9c3',
      accentHex: '#a16207',
    },
    artworkRole: 'flap',
  };

  // --- 4. RIGHT WALL (pivot on its left edge at xRight, baseCenterY) ---
  const rightWallPanel: DielinePanelSpec = {
    id: 'rightWall',
    label: 'Lateral Izquierdo',
    rect: { x: xRight, y: yBase, w: H, h: D },
    pivot2D: { x: xRight, y: baseCenterY },
    contourLocal: [
      { x: 0, y: -D / 2 },
      { x: H, y: -D / 2 },
      { x: H, y: D / 2 },
      { x: 0, y: D / 2 },
    ],
    cutPolylinesLocal: [
      [
        { x: 0, y: -D / 2 },
        { x: H, y: -D / 2 },
        { x: H, y: D / 2 },
      ],
    ],
    creaseLinesLocal: [
      [{ x: 1, y: D / 2 }, { x: H - 1, y: D / 2 }], // rightFrontEar hinge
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

  // --- 5. RIGHT FRONT EAR (child of rightWall at (0, +D/2)) ---
  const rightFrontEarContour: Point2D[] = [
    { x: H - 1.0, y: 0 },
    { x: H - 1.0, y: frontEarLen - frontEarChamfer * 0.6 },
    { x: H - frontEarChamfer, y: frontEarLen },
    { x: frontEarChamfer, y: frontEarLen },
    { x: 1.0, y: frontEarLen - frontEarChamfer },
    { x: 1.0, y: 0 },
  ];
  const rightFrontEarPanel: DielinePanelSpec = {
    id: 'rightFrontEar',
    label: 'Oreja Frontal Izq.',
    rect: { x: xRight + 1, y: yFront, w: H - 2, h: frontEarLen },
    pivot2D: { x: xRight, y: yFront },
    contourLocal: rightFrontEarContour,
    cutPolylinesLocal: [rightFrontEarContour],
    creaseLinesLocal: [],
    guide: {
      title: 'OREJA',
      showArrow: false,
      subtle: true,
      fillHex: '#ecfdf5',
      accentHex: '#047857',
    },
    artworkRole: 'flap',
  };

  // --- 6. FRONT WALL (attached to base +Z edge) ---
  const frontWallPanel: DielinePanelSpec = {
    id: 'frontWall',
    label: 'Pared Frontal',
    rect: { x: xBase, y: yFront, w: W, h: H },
    pivot2D: { x: baseCenterX, y: yFront },
    contourLocal: [
      { x: -W / 2, y: 0 },
      { x: W / 2, y: 0 },
      { x: W / 2, y: H },
      { x: -W / 2, y: H },
    ],
    cutPolylinesLocal: [
      [
        { x: -W / 2, y: 0 },
        { x: -W / 2, y: H },
        { x: W / 2, y: H },
        { x: W / 2, y: 0 },
      ],
    ],
    creaseLinesLocal: [],
    guide: {
      title: 'FRENTE BASE',
      showArrow: true,
      rotationDeg: 180,
      fillHex: '#e0f2fe',
      accentHex: '#0369a1',
    },
    artworkRole: 'flap',
  };

  // --- 7. BACK WALL (attached to base -Z edge) ---
  const backWallPanel: DielinePanelSpec = {
    id: 'backWall',
    label: 'Pared Trasera',
    rect: { x: xBase, y: yBack, w: W, h: H },
    pivot2D: { x: baseCenterX, y: yBase },
    contourLocal: [
      { x: -W / 2, y: -H },
      { x: W / 2, y: -H },
      { x: W / 2, y: 0 },
      { x: -W / 2, y: 0 },
    ],
    cutPolylinesLocal: [
      [{ x: -W / 2, y: 0 }, { x: -W / 2, y: -H }],
      [{ x: W / 2, y: 0 }, { x: W / 2, y: -H }],
    ],
    creaseLinesLocal: [
      [{ x: -W / 2, y: -H }, { x: W / 2, y: -H }], // topLid hinge
    ],
    guide: {
      title: 'DORSO',
      showArrow: true,
      fillHex: '#e0e7ff',
      accentHex: '#4338ca',
    },
    artworkRole: 'back',
  };

  // --- 8. TOP LID (hero face of Mailer Box; attached to backWall's -Z edge) ---
  const topLidPanel: DielinePanelSpec = {
    id: 'topLid',
    label: 'Tapa Superior',
    rect: { x: xBase, y: yTopLid, w: W, h: D },
    pivot2D: { x: baseCenterX, y: yBack },
    contourLocal: [
      { x: -W / 2, y: -D },
      { x: W / 2, y: -D },
      { x: W / 2, y: 0 },
      { x: -W / 2, y: 0 },
    ],
    cutPolylinesLocal: [],
    creaseLinesLocal: [
      [{ x: -W / 2 + flapInset, y: -D }, { x: W / 2 - flapInset, y: -D }], // frontFlap hinge
      [{ x: -W / 2, y: -D + lidEarInset }, { x: -W / 2, y: -lidEarInset }], // lidEarLeft hinge
      [{ x: W / 2, y: -D + lidEarInset }, { x: W / 2, y: -lidEarInset }],   // lidEarRight hinge
    ],
    guide: {
      title: 'TAPA SUP',
      showArrow: true,
      rotationDeg: 180,
      fillHex: '#dbeafe',
      accentHex: '#1d4ed8',
    },
    artworkRole: 'hero',
  };

  // --- 9. LID EAR LEFT (attached to topLid -X edge) ---
  const lidEarLeftContour: Point2D[] = [
    { x: 0, y: -lidEarInset },
    { x: -lidEarW, y: -lidEarChamfer },
    { x: -lidEarW, y: -D + lidEarChamfer },
    { x: 0, y: -D + lidEarInset },
  ];
  const lidEarLeftPanel: DielinePanelSpec = {
    id: 'lidEarLeft',
    label: 'Aleta Tapa Der.',
    rect: {
      x: xBase - lidEarW,
      y: yTopLid + lidEarInset,
      w: lidEarW,
      h: D - 2 * lidEarInset,
    },
    pivot2D: { x: xBase, y: yBack },
    contourLocal: lidEarLeftContour,
    cutPolylinesLocal: [lidEarLeftContour],
    creaseLinesLocal: [],
    guide: {
      title: 'ALETA TAPA',
      showArrow: false,
      subtle: true,
      fillHex: '#fef3c7',
      accentHex: '#b45309',
    },
    artworkRole: 'flap',
  };

  // --- 10. LID EAR RIGHT (attached to topLid +X edge) ---
  const lidEarRightContour: Point2D[] = [
    { x: 0, y: -D + lidEarInset },
    { x: lidEarW, y: -D + lidEarChamfer },
    { x: lidEarW, y: -lidEarChamfer },
    { x: 0, y: -lidEarInset },
  ];
  const lidEarRightPanel: DielinePanelSpec = {
    id: 'lidEarRight',
    label: 'Aleta Tapa Izq.',
    rect: {
      x: xRight,
      y: yTopLid + lidEarInset,
      w: lidEarW,
      h: D - 2 * lidEarInset,
    },
    pivot2D: { x: xRight, y: yBack },
    contourLocal: lidEarRightContour,
    cutPolylinesLocal: [lidEarRightContour],
    creaseLinesLocal: [],
    guide: {
      title: 'ALETA TAPA',
      showArrow: false,
      subtle: true,
      fillHex: '#dcfce7',
      accentHex: '#15803d',
    },
    artworkRole: 'flap',
  };

  // --- 11. FRONT CLOSING FLAP (attached to topLid -Z edge, rounded front corners) ---
  const halfFlapW = W / 2 - flapInset;
  const flArcL = sampleArc(
    -halfFlapW + flapRadius,
    -flapH + flapRadius,
    flapRadius,
    Math.PI,
    Math.PI * 1.5,
    6
  );
  const flArcR = sampleArc(
    halfFlapW - flapRadius,
    -flapH + flapRadius,
    flapRadius,
    -Math.PI / 2,
    0,
    6
  );
  const frontFlapContour: Point2D[] = [
    { x: -halfFlapW, y: 0 },
    ...flArcL,
    ...flArcR,
    { x: halfFlapW, y: 0 },
  ];
  const frontFlapPanel: DielinePanelSpec = {
    id: 'frontFlap',
    label: 'Solapa Frontal',
    rect: {
      x: xBase + flapInset,
      y: 0,
      w: W - 2 * flapInset,
      h: flapH,
    },
    pivot2D: { x: baseCenterX, y: yTopLid },
    contourLocal: frontFlapContour,
    cutPolylinesLocal: [frontFlapContour],
    creaseLinesLocal: [],
    guide: {
      title: 'FRENTE',
      showArrow: true,
      rotationDeg: 180,
      fillHex: '#fce7f3',
      accentHex: '#be185d',
    },
    artworkRole: 'top',
  };

  const panels: Record<string, DielinePanelSpec> = {
    base: basePanel,
    leftWall: leftWallPanel,
    leftFrontEar: leftFrontEarPanel,
    rightWall: rightWallPanel,
    rightFrontEar: rightFrontEarPanel,
    frontWall: frontWallPanel,
    backWall: backWallPanel,
    topLid: topLidPanel,
    lidEarLeft: lidEarLeftPanel,
    lidEarRight: lidEarRightPanel,
    frontFlap: frontFlapPanel,
  };

  return {
    formatId: 'mailer-box',
    formatTitle: 'Caja Mailer E-Commerce',
    input: { width: W, height: H, depth: D, thickness: T },
    boundingBox,
    infoRect,
    panels,
    panelList: Object.values(panels),
  };
}

/**
 * Mailer Box Folding Choreography (0 -> 1):
 *   0.00 -> 0.35: Side walls, back wall & front wall fold up 90°
 *   0.35 -> 0.55: Front locking ears fold 90° inward behind front wall
 *   0.55 -> 0.85: Top lid swings 90° closed & lid side ears fold 90° inside walls
 *   0.85 -> 1.00: Front closing flap lowers 90° locking over the front edge
 */
function MailerBoxMesh({
  dimensions,
  foldProgress,
  materialProps,
  showDimensionGuides,
  isLightBg,
}: PackagingFormatComponentProps) {
  const layout = useMemo(() => computeMailerBoxLayout(dimensions), [dimensions]);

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

  // Kinematic pivot refs
  const positionWrapperRef = useRef<THREE.Group>(null);
  const flipRootRef = useRef<THREE.Group>(null);

  const leftWallRef = useRef<THREE.Group>(null);
  const leftFrontEarRef = useRef<THREE.Group>(null);
  const rightWallRef = useRef<THREE.Group>(null);
  const rightFrontEarRef = useRef<THREE.Group>(null);
  const frontWallRef = useRef<THREE.Group>(null);
  const backWallRef = useRef<THREE.Group>(null);
  const topLidRef = useRef<THREE.Group>(null);
  const lidEarLeftRef = useRef<THREE.Group>(null);
  const lidEarRightRef = useRef<THREE.Group>(null);
  const frontFlapRef = useRef<THREE.Group>(null);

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

    // Sequential stages
    const wallsT = smoothstep(0.0, 0.35, p);
    const frontEarsT = smoothstep(0.35, 0.55, p);
    const lidT = smoothstep(0.55, 0.82, p);
    const lidEarsT = smoothstep(0.55, 0.78, p);
    const frontFlapT = smoothstep(0.85, 1.0, p);

    // Smoothly orient from flat exterior-UP (0) to upright base-on-floor (PI)
    const rootFlip = smoothstep(0.04, 0.42, p) * Math.PI;
    if (flipRootRef.current) {
      flipRootRef.current.rotation.x = rootFlip;
    }

    // Stage 1: Main walls (0.00 -> 0.35)
    if (leftWallRef.current) leftWallRef.current.rotation.z = wallsT * HALF_PI;
    if (rightWallRef.current) rightWallRef.current.rotation.z = -wallsT * HALF_PI;
    if (frontWallRef.current) frontWallRef.current.rotation.x = wallsT * HALF_PI;
    if (backWallRef.current) backWallRef.current.rotation.x = -wallsT * HALF_PI;

    // Stage 2: Front locking ears fold inward behind frontWall (0.35 -> 0.55)
    const frontEarClearance = T * 1.2 * frontEarsT;
    if (leftFrontEarRef.current) {
      leftFrontEarRef.current.rotation.x = frontEarsT * HALF_PI;
      leftFrontEarRef.current.position.z = D / 2 - frontEarClearance;
    }
    if (rightFrontEarRef.current) {
      rightFrontEarRef.current.rotation.x = frontEarsT * HALF_PI;
      rightFrontEarRef.current.position.z = D / 2 - frontEarClearance;
    }

    // Stage 3: Top lid closes & side lid ears tuck inside side walls (0.55 -> 0.85)
    if (topLidRef.current) {
      topLidRef.current.rotation.x = -lidT * HALF_PI;
    }
    const lidEarClearance = T * 1.25 * lidEarsT;
    if (lidEarLeftRef.current) {
      lidEarLeftRef.current.rotation.z = lidEarsT * HALF_PI;
      lidEarLeftRef.current.position.x = -W / 2 + lidEarClearance;
    }
    if (lidEarRightRef.current) {
      lidEarRightRef.current.rotation.z = -lidEarsT * HALF_PI;
      lidEarRightRef.current.position.x = W / 2 - lidEarClearance;
    }

    // Stage 4: Front closing flap lowers over the front face (0.85 -> 1.00)
    if (frontFlapRef.current) {
      frontFlapRef.current.rotation.x = -frontFlapT * HALF_PI;
      // Sit cleanly flush outside frontWall by ~1.1*T so exterior front graphic never z-fights
      frontFlapRef.current.position.z = -D - T * 1.1 * frontFlapT;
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
          {/* Anchor Panel: BASE */}
          {renderPanel('base')}

          {/* LEFT WALL */}
          <group ref={leftWallRef} position={[-W / 2, 0, 0]}>
            {renderPanel('leftWall')}
            <group ref={leftFrontEarRef} position={[0, 0, D / 2]}>
              {renderPanel('leftFrontEar')}
            </group>
          </group>

          {/* RIGHT WALL */}
          <group ref={rightWallRef} position={[W / 2, 0, 0]}>
            {renderPanel('rightWall')}
            <group ref={rightFrontEarRef} position={[0, 0, D / 2]}>
              {renderPanel('rightFrontEar')}
            </group>
          </group>

          {/* FRONT WALL */}
          <group ref={frontWallRef} position={[0, 0, D / 2]}>
            {renderPanel('frontWall')}
          </group>

          {/* BACK WALL -> TOP LID -> LID EARS + FRONT FLAP */}
          <group ref={backWallRef} position={[0, 0, -D / 2]}>
            {renderPanel('backWall')}

            <group ref={topLidRef} position={[0, 0, -H]}>
              {renderPanel('topLid')}

              <group ref={lidEarLeftRef} position={[-W / 2, 0, 0]}>
                {renderPanel('lidEarLeft')}
              </group>

              <group ref={lidEarRightRef} position={[W / 2, 0, 0]}>
                {renderPanel('lidEarRight')}
              </group>

              <group ref={frontFlapRef} position={[0, 0, -D]}>
                {renderPanel('frontFlap')}
              </group>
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

export const MAILER_BOX_FORMAT: PackagingFormat = {
  id: 'mailer-box',
  name: 'Caja Mailer',
  shortName: 'Mailer',
  shortDescription: 'Autoarmable de una sola pieza para envíos e-commerce.',
  category: 'E-Commerce',
  defaultDimensions: { width: 200, height: 70, depth: 150, thickness: 1.5 },
  dimensionLimits: {
    width: { min: 100, max: 450, step: 1 },
    height: { min: 35, max: 180, step: 1 },
    depth: { min: 80, max: 360, step: 1 },
    thickness: { min: 0.8, max: 3.5, step: 0.05 },
  },
  computeLayout: computeMailerBoxLayout,
  Component: MailerBoxMesh,
};
