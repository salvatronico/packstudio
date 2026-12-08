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
  normalizePanelsToOrigin,
  sampleArc,
  smoothstep,
  updateDielineGuideLineOpacity,
} from '../sharedGeometry';

interface EdgeSpec {
  id: string;
  label: string;
  title: string;
  a: Point2D;
  b: Point2D;
  isChamfer: boolean;
}

/**
 * Pure mathematical layout for a professional 45°-chamfered Octagonal Pizza Box.
 * Every angled wall uses a pivot aligned cleanly to the exact 45° chamfer edge (`frameAngleRad`)
 * so all 8 walls rise cleanly to 90° without separation or overlap.
 */
export function computePizzaOctagonalLayout(
  input: PackagingDimensions
): DielineLayout {
  const W = Math.max(200, input.width);
  const H = Math.max(30, input.height);
  const D = Math.max(200, input.depth);
  const T = Math.max(0.9, input.thickness);

  const c = clamp(Math.min(W, D) * 0.22, 26, Math.min(W, D) * 0.28);
  const wStraight = W - 2 * c;
  const dStraight = D - 2 * c;

  const flapH = clamp(H * 0.88, 22, H - 1.5);
  const flapInset = clamp(Math.max(1.5, T), 1.5, 3.5);
  const flapRadius = clamp(Math.min(flapH * 0.34, 8), 3, 8);

  const lidEarW = clamp(H * 0.84, 18, H - 2);
  const lidEarChamfer = clamp(Math.min(dStraight * 0.14, 14), 5, 14);
  const lidEarInset = clamp(Math.max(1.2, T), 1.2, 3);

  // Octagonal base contour (clockwise in +X right, +Y down)
  const v0: Point2D = { x: -W / 2 + c, y: -D / 2 }; // Back-left
  const v1: Point2D = { x: W / 2 - c, y: -D / 2 };  // Back-right
  const v2: Point2D = { x: W / 2, y: -D / 2 + c };  // Right-back
  const v3: Point2D = { x: W / 2, y: D / 2 - c };   // Right-front
  const v4: Point2D = { x: W / 2 - c, y: D / 2 };   // Front-right
  const v5: Point2D = { x: -W / 2 + c, y: D / 2 };  // Front-left
  const v6: Point2D = { x: -W / 2, y: D / 2 - c };  // Left-front
  const v7: Point2D = { x: -W / 2, y: -D / 2 + c }; // Left-back

  const baseContour: Point2D[] = [v0, v1, v2, v3, v4, v5, v6, v7];

  const basePanel: DielinePanelSpec = {
    id: 'base',
    label: 'Base Octogonal (Ancla)',
    rect: { x: 0, y: 0, w: W, h: D },
    pivot2D: { x: 0, y: 0 },
    contourLocal: baseContour,
    cutPolylinesLocal: [],
    creaseLinesLocal: baseContour.map((pt, i) => [
      pt,
      baseContour[(i + 1) % baseContour.length],
    ]),
    guide: {
      title: 'BASE OCTOGONAL',
      showArrow: true,
      fillHex: '#f1f5f9',
      accentHex: '#475569',
    },
    artworkRole: 'bottom',
  };

  // 7 surrounding walls built via exact edge-aligned frames (excluding backWall which carries topLid)
  const edgeSpecs: EdgeSpec[] = [
    { id: 'backRightWall', label: 'Chaflán Tras. Izq.', title: 'CHAFLÁN', a: v1, b: v2, isChamfer: true },
    { id: 'rightWall', label: 'Lateral Izquierdo', title: 'LATERAL IZQ', a: v2, b: v3, isChamfer: false },
    { id: 'frontRightWall', label: 'Chaflán Fr. Izq.', title: 'CHAFLÁN', a: v3, b: v4, isChamfer: true },
    { id: 'frontWall', label: 'Pared Frontal', title: 'FRENTE BASE', a: v4, b: v5, isChamfer: false },
    { id: 'frontLeftWall', label: 'Chaflán Fr. Der.', title: 'CHAFLÁN', a: v5, b: v6, isChamfer: true },
    { id: 'leftWall', label: 'Lateral Derecho', title: 'LATERAL DER', a: v6, b: v7, isChamfer: false },
    { id: 'backLeftWall', label: 'Chaflán Tras. Der.', title: 'CHAFLÁN', a: v7, b: v0, isChamfer: true },
  ];

  const panelList: DielinePanelSpec[] = [basePanel];

  for (const edge of edgeSpecs) {
    const dx = edge.b.x - edge.a.x;
    const dy = edge.b.y - edge.a.y;
    const len = Math.hypot(dx, dy);
    const angleRad = Math.atan2(dy, dx);
    const mid: Point2D = {
      x: (edge.a.x + edge.b.x) / 2,
      y: (edge.a.y + edge.b.y) / 2,
    };

    const inset = edge.isChamfer ? 0.6 : 0;
    const halfL = len / 2 - inset;
    const contour: Point2D[] = [
      { x: -halfL, y: -H },
      { x: halfL, y: -H },
      { x: halfL, y: 0 },
      { x: -halfL, y: 0 },
    ];

    panelList.push({
      id: edge.id,
      label: edge.label,
      rect: { x: 0, y: 0, w: len, h: H },
      pivot2D: mid,
      frameAngleRad: angleRad,
      contourLocal: contour,
      cutPolylinesLocal: [
        [
          { x: -halfL, y: 0 },
          { x: -halfL, y: -H },
          { x: halfL, y: -H },
          { x: halfL, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: edge.title,
        showArrow: !edge.isChamfer,
        subtle: edge.isChamfer,
        rotationDeg: Math.round((angleRad * 180) / Math.PI),
        fillHex: edge.isChamfer ? '#fef9c3' : '#dcfce7',
        accentHex: edge.isChamfer ? '#a16207' : '#15803d',
      },
      artworkRole: edge.isChamfer ? 'flap' : edge.id === 'leftWall' ? 'sideRight' : edge.id === 'rightWall' ? 'sideLeft' : 'flap',
    });
  }

  // Back wall (attached to v0 -> v1, straight top edge of base)
  panelList.push({
    id: 'backWall',
    label: 'Pared Trasera',
    rect: { x: 0, y: 0, w: wStraight, h: H },
    pivot2D: { x: 0, y: -D / 2 },
    contourLocal: [
      { x: -wStraight / 2, y: -H },
      { x: wStraight / 2, y: -H },
      { x: wStraight / 2, y: 0 },
      { x: -wStraight / 2, y: 0 },
    ],
    cutPolylinesLocal: [
      [{ x: -wStraight / 2, y: 0 }, { x: -wStraight / 2, y: -H }],
      [{ x: wStraight / 2, y: 0 }, { x: wStraight / 2, y: -H }],
    ],
    creaseLinesLocal: [
      [{ x: -wStraight / 2, y: -H }, { x: wStraight / 2, y: -H }],
    ],
    guide: {
      title: 'DORSO',
      showArrow: true,
      fillHex: '#e0e7ff',
      accentHex: '#4338ca',
    },
    artworkRole: 'back',
  });

  // Octagonal Top Lid (attached to backWall's top edge at y = -D/2 - H, extends -Z from 0 to -D)
  const lidContour: Point2D[] = [
    { x: -wStraight / 2, y: 0 },
    { x: -W / 2, y: -c },
    { x: -W / 2, y: -D + c },
    { x: -wStraight / 2, y: -D },
    { x: wStraight / 2, y: -D },
    { x: W / 2, y: -D + c },
    { x: W / 2, y: -c },
    { x: wStraight / 2, y: 0 },
  ];
  panelList.push({
    id: 'topLid',
    label: 'Tapa Octogonal',
    rect: { x: 0, y: 0, w: W, h: D },
    pivot2D: { x: 0, y: -D / 2 - H },
    contourLocal: lidContour,
    cutPolylinesLocal: [
      // Four 45° chamfer cut edges on lid
      [{ x: -wStraight / 2, y: 0 }, { x: -W / 2, y: -c }],
      [{ x: -W / 2, y: -D + c }, { x: -wStraight / 2, y: -D }],
      [{ x: wStraight / 2, y: -D }, { x: W / 2, y: -D + c }],
      [{ x: W / 2, y: -c }, { x: wStraight / 2, y: 0 }],
    ],
    creaseLinesLocal: [
      [{ x: -wStraight / 2 + flapInset, y: -D }, { x: wStraight / 2 - flapInset, y: -D }],
      [{ x: -W / 2, y: -D + c + lidEarInset }, { x: -W / 2, y: -c - lidEarInset }],
      [{ x: W / 2, y: -D + c + lidEarInset }, { x: W / 2, y: -c - lidEarInset }],
    ],
    guide: {
      title: 'TAPA PIZZA',
      showArrow: true,
      rotationDeg: 180,
      fillHex: '#dbeafe',
      accentHex: '#1d4ed8',
    },
    artworkRole: 'hero',
  });

  // Lid side tuck flaps (tuck cleanly inside leftWall & rightWall)
  panelList.push({
    id: 'lidFlapLeft',
    label: 'Aleta Tapa Der.',
    rect: { x: 0, y: 0, w: lidEarW, h: dStraight },
    pivot2D: { x: -W / 2, y: -D / 2 - H },
    contourLocal: [
      { x: 0, y: -c - lidEarInset },
      { x: -lidEarW, y: -c - lidEarChamfer },
      { x: -lidEarW, y: -D + c + lidEarChamfer },
      { x: 0, y: -D + c + lidEarInset },
    ],
    cutPolylinesLocal: [
      [
        { x: 0, y: -c - lidEarInset },
        { x: -lidEarW, y: -c - lidEarChamfer },
        { x: -lidEarW, y: -D + c + lidEarChamfer },
        { x: 0, y: -D + c + lidEarInset },
      ],
    ],
    creaseLinesLocal: [],
    guide: {
      title: 'ALETA',
      showArrow: false,
      subtle: true,
      fillHex: '#fef3c7',
      accentHex: '#b45309',
    },
    artworkRole: 'flap',
  });

  panelList.push({
    id: 'lidFlapRight',
    label: 'Aleta Tapa Izq.',
    rect: { x: 0, y: 0, w: lidEarW, h: dStraight },
    pivot2D: { x: W / 2, y: -D / 2 - H },
    contourLocal: [
      { x: 0, y: -D + c + lidEarInset },
      { x: lidEarW, y: -D + c + lidEarChamfer },
      { x: lidEarW, y: -c - lidEarChamfer },
      { x: 0, y: -c - lidEarInset },
    ],
    cutPolylinesLocal: [
      [
        { x: 0, y: -D + c + lidEarInset },
        { x: lidEarW, y: -D + c + lidEarChamfer },
        { x: lidEarW, y: -c - lidEarChamfer },
        { x: 0, y: -c - lidEarInset },
      ],
    ],
    creaseLinesLocal: [],
    guide: {
      title: 'ALETA',
      showArrow: false,
      subtle: true,
      fillHex: '#dcfce7',
      accentHex: '#15803d',
    },
    artworkRole: 'flap',
  });

  // Front closing flap on front edge of topLid
  const halfFlapW = wStraight / 2 - flapInset;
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
  panelList.push({
    id: 'frontFlap',
    label: 'Solapa Frontal',
    rect: { x: 0, y: 0, w: wStraight, h: flapH },
    pivot2D: { x: 0, y: -D / 2 - H - D },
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
  });

  const boundingBox = normalizePanelsToOrigin(panelList);
  const panels: Record<string, DielinePanelSpec> = {};
  for (const p of panelList) panels[p.id] = p;

  // Large guaranteed empty top-right corner beside frontFlap & upper chamfer
  const frontFlapRight = panels.frontFlap.rect.x + panels.frontFlap.rect.w;
  const infoRect = {
    x: frontFlapRight + 2,
    y: 0,
    w: Math.max(40, boundingBox.width - frontFlapRight - 2),
    h: Math.max(28, panels.lidFlapRight.rect.y - 2),
    align: 'right' as const,
  };

  return {
    formatId: 'pizza-octagonal',
    formatTitle: 'Caja Octogonal de Pizza',
    input: { width: W, height: H, depth: D, thickness: T },
    boundingBox,
    infoRect,
    panels,
    panelList,
  };
}

const OCT_EDGE_IDS = [
  'backRightWall',
  'rightWall',
  'frontRightWall',
  'frontWall',
  'frontLeftWall',
  'leftWall',
  'backLeftWall',
] as const;

function PizzaOctagonalMesh({
  dimensions,
  foldProgress,
  materialProps,
  showDimensionGuides,
  isLightBg,
}: PackagingFormatComponentProps) {
  const layout = useMemo(
    () => computePizzaOctagonalLayout(dimensions),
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

  useEffect(() => () => disposeAllPanelGeometries(panelGeometries), [panelGeometries]);

  const positionWrapperRef = useRef<THREE.Group>(null);
  const flipRootRef = useRef<THREE.Group>(null);
  const edgeFoldRefs = useRef<Record<string, THREE.Group | null>>({});
  const backWallRef = useRef<THREE.Group>(null);
  const topLidRef = useRef<THREE.Group>(null);
  const lidFlapLeftRef = useRef<THREE.Group>(null);
  const lidFlapRightRef = useRef<THREE.Group>(null);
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
  const basePivot = layout.panels.base.pivot2D;

  useFrame(() => {
    const p = foldRef.current;
    const HALF_PI = Math.PI / 2;

    const wallsT = smoothstep(0.0, 0.42, p);
    const lidT = smoothstep(0.42, 0.84, p);
    const lidEarsT = smoothstep(0.45, 0.78, p);
    const frontFlapT = smoothstep(0.84, 1.0, p);

    if (flipRootRef.current) {
      flipRootRef.current.rotation.x = smoothstep(0.04, 0.44, p) * Math.PI;
    }

    // All 7 edge-aligned octagonal walls rotate cleanly around their local X axis (-PI/2)
    for (const id of OCT_EDGE_IDS) {
      const grp = edgeFoldRefs.current[id];
      if (grp) grp.rotation.x = -wallsT * HALF_PI;
    }

    if (backWallRef.current) backWallRef.current.rotation.x = -wallsT * HALF_PI;
    if (topLidRef.current) topLidRef.current.rotation.x = -lidT * HALF_PI;

    const lidEarClearance = T * 1.25 * lidEarsT;
    if (lidFlapLeftRef.current) {
      lidFlapLeftRef.current.rotation.z = lidEarsT * HALF_PI;
      lidFlapLeftRef.current.position.x = -W / 2 + lidEarClearance;
    }
    if (lidFlapRightRef.current) {
      lidFlapRightRef.current.rotation.z = -lidEarsT * HALF_PI;
      lidFlapRightRef.current.position.x = W / 2 - lidEarClearance;
    }

    if (frontFlapRef.current) {
      frontFlapRef.current.rotation.x = -frontFlapT * HALF_PI;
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
          {renderPanel('base')}

          {/* 7 Octagonal Walls aligned exactly to each straight & 45° chamfer edge */}
          {OCT_EDGE_IDS.map((id) => {
            const spec = layout.panels[id];
            const relX = (spec.pivot2D.x - basePivot.x) * MM_TO_UNITS;
            const relZ = (spec.pivot2D.y - basePivot.y) * MM_TO_UNITS;
            const rotY = -(spec.frameAngleRad ?? 0);
            return (
              <group key={id} position={[relX, 0, relZ]} rotation={[0, rotY, 0]}>
                <group
                  ref={(el) => {
                    edgeFoldRefs.current[id] = el;
                  }}
                >
                  {renderPanel(id)}
                </group>
              </group>
            );
          })}

          {/* Back Wall -> Octagonal Top Lid -> Side Flaps + Front Flap */}
          <group ref={backWallRef} position={[0, 0, -D / 2]}>
            {renderPanel('backWall')}
            <group ref={topLidRef} position={[0, 0, -H]}>
              {renderPanel('topLid')}
              <group ref={lidFlapLeftRef} position={[-W / 2, 0, 0]}>
                {renderPanel('lidFlapLeft')}
              </group>
              <group ref={lidFlapRightRef} position={[W / 2, 0, 0]}>
                {renderPanel('lidFlapRight')}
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

export const PIZZA_OCTAGONAL_FORMAT: PackagingFormat = {
  id: 'pizza-octagonal',
  name: 'Pizza Octogonal',
  shortName: 'Pizza Octogonal',
  shortDescription: 'Caja profesional con esquinas a 45° para pizzas circulares grandes.',
  category: 'Gastronomía',
  defaultDimensions: { width: 350, height: 45, depth: 350, thickness: 1.5 },
  dimensionLimits: {
    width: { min: 220, max: 480, step: 5 },
    height: { min: 32, max: 85, step: 1 },
    depth: { min: 220, max: 480, step: 5 },
    thickness: { min: 0.9, max: 3.0, step: 0.05 },
  },
  computeLayout: computePizzaOctagonalLayout,
  Component: PizzaOctagonalMesh,
};
