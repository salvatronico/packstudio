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

/**
 * Pure mathematical layout for a classic Square Pizzeria Box:
 * - Square base (W × D)
 * - Left & right side walls with BOTH front AND back locking corner ears
 * - Clean front wall + hinged back wall -> top lid (W × D) + side lid tuck flaps + front closing flap
 */
export function computePizzaSquareLayout(
  input: PackagingDimensions
): DielineLayout {
  const W = Math.max(150, input.width);
  const H = Math.max(30, input.height);
  const D = Math.max(150, input.depth);
  const T = Math.max(0.8, input.thickness);

  const flapH = clamp(H * 0.88, 22, H - 1.5);
  const flapInset = clamp(Math.max(1.5, T), 1.5, 3.5);
  const flapRadius = clamp(Math.min(flapH * 0.34, 9), 3, 9);

  const earLen = clamp(Math.min(W * 0.18, H * 1.15), 24, 52);
  const earChamfer = clamp(H * 0.22, 4, 12);

  const lidEarW = clamp(H * 0.84, 20, H - 2);
  const lidEarChamfer = clamp(Math.min(D * 0.1, 14), 5, 16);
  const lidEarInset = clamp(Math.max(1.5, T), 1.5, 3.5);

  // Build centered around base (0, 0), then normalize to origin (0, 0)
  const panelList: DielinePanelSpec[] = [
    {
      id: 'base',
      label: 'Base (Ancla)',
      rect: { x: 0, y: 0, w: W, h: D },
      pivot2D: { x: 0, y: 0 },
      contourLocal: [
        { x: -W / 2, y: -D / 2 },
        { x: W / 2, y: -D / 2 },
        { x: W / 2, y: D / 2 },
        { x: -W / 2, y: D / 2 },
      ],
      cutPolylinesLocal: [],
      creaseLinesLocal: [
        [{ x: -W / 2, y: -D / 2 }, { x: W / 2, y: -D / 2 }],
        [{ x: -W / 2, y: D / 2 }, { x: W / 2, y: D / 2 }],
        [{ x: -W / 2, y: -D / 2 }, { x: -W / 2, y: D / 2 }],
        [{ x: W / 2, y: -D / 2 }, { x: W / 2, y: D / 2 }],
      ],
      guide: {
        title: 'BASE',
        showArrow: true,
        fillHex: '#f1f5f9',
        accentHex: '#475569',
      },
      artworkRole: 'bottom',
    },
    {
      id: 'leftWall',
      label: 'Lateral Derecho',
      rect: { x: 0, y: 0, w: H, h: D },
      pivot2D: { x: -W / 2, y: 0 },
      contourLocal: [
        { x: -H, y: -D / 2 },
        { x: 0, y: -D / 2 },
        { x: 0, y: D / 2 },
        { x: -H, y: D / 2 },
      ],
      cutPolylinesLocal: [[{ x: -H, y: -D / 2 }, { x: -H, y: D / 2 }]],
      creaseLinesLocal: [
        [{ x: -H + 1, y: -D / 2 }, { x: -1, y: -D / 2 }],
        [{ x: -H + 1, y: D / 2 }, { x: -1, y: D / 2 }],
      ],
      guide: {
        title: 'LATERAL DER',
        showArrow: true,
        rotationDeg: -90,
        fillHex: '#fef3c7',
        accentHex: '#b45309',
      },
      artworkRole: 'sideRight',
    },
    {
      id: 'leftFrontEar',
      label: 'Oreja Frontal Der.',
      rect: { x: 0, y: 0, w: H, h: earLen },
      pivot2D: { x: -W / 2, y: D / 2 },
      contourLocal: [
        { x: -1, y: 0 },
        { x: -1, y: earLen - earChamfer },
        { x: -earChamfer, y: earLen },
        { x: -H + earChamfer, y: earLen },
        { x: -H + 1, y: earLen - earChamfer * 0.6 },
        { x: -H + 1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -1, y: 0 },
          { x: -1, y: earLen - earChamfer },
          { x: -earChamfer, y: earLen },
          { x: -H + earChamfer, y: earLen },
          { x: -H + 1, y: earLen - earChamfer * 0.6 },
          { x: -H + 1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'OREJA',
        showArrow: false,
        subtle: true,
        fillHex: '#fef9c3',
        accentHex: '#a16207',
      },
      artworkRole: 'flap',
    },
    {
      id: 'leftBackEar',
      label: 'Oreja Trasera Der.',
      rect: { x: 0, y: 0, w: H, h: earLen },
      pivot2D: { x: -W / 2, y: -D / 2 },
      contourLocal: [
        { x: -H + 1, y: 0 },
        { x: -H + 1, y: -(earLen - earChamfer * 0.6) },
        { x: -H + earChamfer, y: -earLen },
        { x: -earChamfer, y: -earLen },
        { x: -1, y: -(earLen - earChamfer) },
        { x: -1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -H + 1, y: 0 },
          { x: -H + 1, y: -(earLen - earChamfer * 0.6) },
          { x: -H + earChamfer, y: -earLen },
          { x: -earChamfer, y: -earLen },
          { x: -1, y: -(earLen - earChamfer) },
          { x: -1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'OREJA',
        showArrow: false,
        subtle: true,
        fillHex: '#fef9c3',
        accentHex: '#a16207',
      },
      artworkRole: 'flap',
    },
    {
      id: 'rightWall',
      label: 'Lateral Izquierdo',
      rect: { x: 0, y: 0, w: H, h: D },
      pivot2D: { x: W / 2, y: 0 },
      contourLocal: [
        { x: 0, y: -D / 2 },
        { x: H, y: -D / 2 },
        { x: H, y: D / 2 },
        { x: 0, y: D / 2 },
      ],
      cutPolylinesLocal: [[{ x: H, y: -D / 2 }, { x: H, y: D / 2 }]],
      creaseLinesLocal: [
        [{ x: 1, y: -D / 2 }, { x: H - 1, y: -D / 2 }],
        [{ x: 1, y: D / 2 }, { x: H - 1, y: D / 2 }],
      ],
      guide: {
        title: 'LATERAL IZQ',
        showArrow: true,
        rotationDeg: 90,
        fillHex: '#dcfce7',
        accentHex: '#15803d',
      },
      artworkRole: 'sideLeft',
    },
    {
      id: 'rightFrontEar',
      label: 'Oreja Frontal Izq.',
      rect: { x: 0, y: 0, w: H, h: earLen },
      pivot2D: { x: W / 2, y: D / 2 },
      contourLocal: [
        { x: H - 1, y: 0 },
        { x: H - 1, y: earLen - earChamfer * 0.6 },
        { x: H - earChamfer, y: earLen },
        { x: earChamfer, y: earLen },
        { x: 1, y: earLen - earChamfer },
        { x: 1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: H - 1, y: 0 },
          { x: H - 1, y: earLen - earChamfer * 0.6 },
          { x: H - earChamfer, y: earLen },
          { x: earChamfer, y: earLen },
          { x: 1, y: earLen - earChamfer },
          { x: 1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'OREJA',
        showArrow: false,
        subtle: true,
        fillHex: '#ecfdf5',
        accentHex: '#047857',
      },
      artworkRole: 'flap',
    },
    {
      id: 'rightBackEar',
      label: 'Oreja Trasera Izq.',
      rect: { x: 0, y: 0, w: H, h: earLen },
      pivot2D: { x: W / 2, y: -D / 2 },
      contourLocal: [
        { x: 1, y: 0 },
        { x: 1, y: -(earLen - earChamfer) },
        { x: earChamfer, y: -earLen },
        { x: H - earChamfer, y: -earLen },
        { x: H - 1, y: -(earLen - earChamfer * 0.6) },
        { x: H - 1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: 1, y: 0 },
          { x: 1, y: -(earLen - earChamfer) },
          { x: earChamfer, y: -earLen },
          { x: H - earChamfer, y: -earLen },
          { x: H - 1, y: -(earLen - earChamfer * 0.6) },
          { x: H - 1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'OREJA',
        showArrow: false,
        subtle: true,
        fillHex: '#ecfdf5',
        accentHex: '#047857',
      },
      artworkRole: 'flap',
    },
    {
      id: 'frontWall',
      label: 'Pared Frontal',
      rect: { x: 0, y: 0, w: W, h: H },
      pivot2D: { x: 0, y: D / 2 },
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
    },
    {
      id: 'backWall',
      label: 'Pared Trasera',
      rect: { x: 0, y: 0, w: W, h: H },
      pivot2D: { x: 0, y: -D / 2 },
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
      creaseLinesLocal: [[{ x: -W / 2, y: -H }, { x: W / 2, y: -H }]],
      guide: {
        title: 'DORSO',
        showArrow: true,
        fillHex: '#e0e7ff',
        accentHex: '#4338ca',
      },
      artworkRole: 'back',
    },
    {
      id: 'topLid',
      label: 'Tapa Superior',
      rect: { x: 0, y: 0, w: W, h: D },
      pivot2D: { x: 0, y: -D / 2 - H },
      contourLocal: [
        { x: -W / 2, y: -D },
        { x: W / 2, y: -D },
        { x: W / 2, y: 0 },
        { x: -W / 2, y: 0 },
      ],
      cutPolylinesLocal: [],
      creaseLinesLocal: [
        [{ x: -W / 2 + flapInset, y: -D }, { x: W / 2 - flapInset, y: -D }],
        [{ x: -W / 2, y: -D + lidEarInset }, { x: -W / 2, y: -lidEarInset }],
        [{ x: W / 2, y: -D + lidEarInset }, { x: W / 2, y: -lidEarInset }],
      ],
      guide: {
        title: 'TAPA PIZZA',
        showArrow: true,
        rotationDeg: 180,
        fillHex: '#dbeafe',
        accentHex: '#1d4ed8',
      },
      artworkRole: 'hero',
    },
    {
      id: 'lidEarLeft',
      label: 'Aleta Tapa Der.',
      rect: { x: 0, y: 0, w: lidEarW, h: D },
      pivot2D: { x: -W / 2, y: -D / 2 - H },
      contourLocal: [
        { x: 0, y: -lidEarInset },
        { x: -lidEarW, y: -lidEarChamfer },
        { x: -lidEarW, y: -D + lidEarChamfer },
        { x: 0, y: -D + lidEarInset },
      ],
      cutPolylinesLocal: [
        [
          { x: 0, y: -lidEarInset },
          { x: -lidEarW, y: -lidEarChamfer },
          { x: -lidEarW, y: -D + lidEarChamfer },
          { x: 0, y: -D + lidEarInset },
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
    },
    {
      id: 'lidEarRight',
      label: 'Aleta Tapa Izq.',
      rect: { x: 0, y: 0, w: lidEarW, h: D },
      pivot2D: { x: W / 2, y: -D / 2 - H },
      contourLocal: [
        { x: 0, y: -D + lidEarInset },
        { x: lidEarW, y: -D + lidEarChamfer },
        { x: lidEarW, y: -lidEarChamfer },
        { x: 0, y: -lidEarInset },
      ],
      cutPolylinesLocal: [
        [
          { x: 0, y: -D + lidEarInset },
          { x: lidEarW, y: -D + lidEarChamfer },
          { x: lidEarW, y: -lidEarChamfer },
          { x: 0, y: -lidEarInset },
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
    },
  ];

  // Front closing flap on topLid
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
  panelList.push({
    id: 'frontFlap',
    label: 'Solapa Frontal',
    rect: { x: 0, y: 0, w: W, h: flapH },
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

  // Guaranteed empty top-right corner beside frontFlap (above lidEarRight)
  const lidRightRect = panels.lidEarRight.rect;
  const infoRect = {
    x: panels.topLid.rect.x + panels.topLid.rect.w,
    y: 0,
    w: boundingBox.width - (panels.topLid.rect.x + panels.topLid.rect.w),
    h: Math.max(24, lidRightRect.y),
    align: 'right' as const,
  };

  return {
    formatId: 'pizza-square',
    formatTitle: 'Caja de Pizza Cuadrada',
    input: { width: W, height: H, depth: D, thickness: T },
    boundingBox,
    infoRect,
    panels,
    panelList,
  };
}

function PizzaSquareMesh({
  dimensions,
  foldProgress,
  materialProps,
  showDimensionGuides,
  isLightBg,
}: PackagingFormatComponentProps) {
  const layout = useMemo(
    () => computePizzaSquareLayout(dimensions),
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
  const leftWallRef = useRef<THREE.Group>(null);
  const leftFrontEarRef = useRef<THREE.Group>(null);
  const leftBackEarRef = useRef<THREE.Group>(null);
  const rightWallRef = useRef<THREE.Group>(null);
  const rightFrontEarRef = useRef<THREE.Group>(null);
  const rightBackEarRef = useRef<THREE.Group>(null);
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

    // 0–0.35 walls, 0.35–0.55 interior corner ears, 0.55–0.85 lid & lid ears, 0.85–1.0 front flap
    const wallsT = smoothstep(0.0, 0.35, p);
    const earsT = smoothstep(0.35, 0.55, p);
    const lidT = smoothstep(0.55, 0.85, p);
    const lidEarsT = smoothstep(0.55, 0.8, p);
    const frontFlapT = smoothstep(0.85, 1.0, p);

    if (flipRootRef.current) {
      flipRootRef.current.rotation.x = smoothstep(0.04, 0.42, p) * Math.PI;
    }

    if (leftWallRef.current) leftWallRef.current.rotation.z = wallsT * HALF_PI;
    if (rightWallRef.current) rightWallRef.current.rotation.z = -wallsT * HALF_PI;
    if (frontWallRef.current) frontWallRef.current.rotation.x = wallsT * HALF_PI;
    if (backWallRef.current) backWallRef.current.rotation.x = -wallsT * HALF_PI;

    const earClearance = T * 1.2 * earsT;
    if (leftFrontEarRef.current) {
      leftFrontEarRef.current.rotation.x = earsT * HALF_PI;
      leftFrontEarRef.current.position.z = D / 2 - earClearance;
    }
    if (leftBackEarRef.current) {
      leftBackEarRef.current.rotation.x = -earsT * HALF_PI;
      leftBackEarRef.current.position.z = -D / 2 + earClearance;
    }
    if (rightFrontEarRef.current) {
      rightFrontEarRef.current.rotation.x = earsT * HALF_PI;
      rightFrontEarRef.current.position.z = D / 2 - earClearance;
    }
    if (rightBackEarRef.current) {
      rightBackEarRef.current.rotation.x = -earsT * HALF_PI;
      rightBackEarRef.current.position.z = -D / 2 + earClearance;
    }

    if (topLidRef.current) topLidRef.current.rotation.x = -lidT * HALF_PI;
    const lidEarClearance = T * 1.25 * lidEarsT;
    if (lidEarLeftRef.current) {
      lidEarLeftRef.current.rotation.z = lidEarsT * HALF_PI;
      lidEarLeftRef.current.position.x = -W / 2 + lidEarClearance;
    }
    if (lidEarRightRef.current) {
      lidEarRightRef.current.rotation.z = -lidEarsT * HALF_PI;
      lidEarRightRef.current.position.x = W / 2 - lidEarClearance;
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

          <group ref={leftWallRef} position={[-W / 2, 0, 0]}>
            {renderPanel('leftWall')}
            <group ref={leftFrontEarRef} position={[0, 0, D / 2]}>
              {renderPanel('leftFrontEar')}
            </group>
            <group ref={leftBackEarRef} position={[0, 0, -D / 2]}>
              {renderPanel('leftBackEar')}
            </group>
          </group>

          <group ref={rightWallRef} position={[W / 2, 0, 0]}>
            {renderPanel('rightWall')}
            <group ref={rightFrontEarRef} position={[0, 0, D / 2]}>
              {renderPanel('rightFrontEar')}
            </group>
            <group ref={rightBackEarRef} position={[0, 0, -D / 2]}>
              {renderPanel('rightBackEar')}
            </group>
          </group>

          <group ref={frontWallRef} position={[0, 0, D / 2]}>
            {renderPanel('frontWall')}
          </group>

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

export const PIZZA_SQUARE_FORMAT: PackagingFormat = {
  id: 'pizza-square',
  name: 'Pizza Cuadrada',
  shortName: 'Pizza Cuadrada',
  shortDescription: 'Caja clásica de pizzería con orejas de rigidez y tapa frontal.',
  category: 'Gastronomía',
  defaultDimensions: { width: 320, height: 45, depth: 320, thickness: 1.5 },
  dimensionLimits: {
    width: { min: 180, max: 460, step: 5 },
    height: { min: 32, max: 90, step: 1 },
    depth: { min: 180, max: 460, step: 5 },
    thickness: { min: 0.9, max: 3.0, step: 0.05 },
  },
  computeLayout: computePizzaSquareLayout,
  Component: PizzaSquareMesh,
};
