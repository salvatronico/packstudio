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
 * Pure mathematical layout for a classic Triangular Counter Sandwich Box (Right-Triangle Prism):
 * - Base (W × D)
 * - Back vertical wall (W × H)
 * - Sloped front face with exact hypotenuse length Math.hypot(D, H) closing at exact angle PI - atan2(D, H)
 * - Front closing tuck tab parallel to base
 * - Two right-triangle side walls (D × H) with rear locking flaps & hypotenuse-aligned slope flaps
 */
export function computeSandwichBoxLayout(
  input: PackagingDimensions
): DielineLayout {
  const W = Math.max(45, input.width);
  const H = Math.max(70, input.height);
  const D = Math.max(70, input.depth);
  const T = Math.max(0.4, input.thickness);

  const hypLen = Math.hypot(D, H);
  const tuckLen = clamp(Math.min(D * 0.24, 24), 14, 26);
  const tuckInset = clamp(Math.max(1.0, T), 1.0, 2.5);
  const tuckRad = clamp(Math.min(tuckLen * 0.36, 6), 2.5, 6);

  const tabW = clamp(Math.min(W * 0.32, 22), 12, 24);
  const tabBevel = clamp(Math.min(H * 0.14, 10), 4, 12);

  // Left triangular wall slope edge: (-H, -D/2) -> (0, +D/2) in sideLeft local coords (pivot at (-W/2, 0))
  // Note: clockwise contour of sideLeft in (+X right, +Y down) is:
  //   (0, -D/2) -> (0, +D/2) -> (-H, -D/2)
  // So outward edge along hypotenuse is: A = (0, +D/2) -> B = (-H, -D/2)!
  const lSlopeA: Point2D = { x: 0, y: D / 2 };
  const lSlopeB: Point2D = { x: -H, y: -D / 2 };
  const lSlopeAngle = Math.atan2(lSlopeB.y - lSlopeA.y, lSlopeB.x - lSlopeA.x);
  const lSlopeMidLocal: Point2D = {
    x: (lSlopeA.x + lSlopeB.x) / 2,
    y: (lSlopeA.y + lSlopeB.y) / 2,
  };

  // Right triangular wall contour (clockwise):
  //   (0, -D/2) -> (+H, -D/2) -> (0, +D/2)
  // Outward edge along hypotenuse is: A = (+H, -D/2) -> B = (0, +D/2)!
  const rSlopeA: Point2D = { x: H, y: -D / 2 };
  const rSlopeB: Point2D = { x: 0, y: D / 2 };
  const rSlopeAngle = Math.atan2(rSlopeB.y - rSlopeA.y, rSlopeB.x - rSlopeA.x);
  const rSlopeMidLocal: Point2D = {
    x: (rSlopeA.x + rSlopeB.x) / 2,
    y: (rSlopeA.y + rSlopeB.y) / 2,
  };

  const slopeTabHalfL = Math.max(10, hypLen / 2 - 4);
  const slopeTabDepth = clamp(Math.min(W * 0.28, 18), 10, 20);
  const slopeTabBevel = clamp(slopeTabDepth * 0.55, 4, 10);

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
      cutPolylinesLocal: [[{ x: -W / 2, y: D / 2 }, { x: W / 2, y: D / 2 }]],
      creaseLinesLocal: [
        [{ x: -W / 2, y: -D / 2 }, { x: W / 2, y: -D / 2 }],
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
      id: 'sideLeft',
      label: 'Lateral Triangular Der.',
      rect: { x: 0, y: 0, w: H, h: D },
      pivot2D: { x: -W / 2, y: 0 },
      contourLocal: [
        { x: 0, y: -D / 2 },
        { x: 0, y: D / 2 },
        { x: -H, y: -D / 2 },
      ],
      cutPolylinesLocal: [],
      creaseLinesLocal: [
        [{ x: -H + 1, y: -D / 2 }, { x: -1, y: -D / 2 }],
        [lSlopeA, lSlopeB],
      ],
      guide: {
        title: 'LAT. DER',
        showArrow: true,
        rotationDeg: -90,
        fillHex: '#fef3c7',
        accentHex: '#b45309',
      },
      artworkRole: 'sideRight',
    },
    {
      id: 'sideLeftBackTab',
      label: 'Solapa Trasera Der.',
      rect: { x: 0, y: 0, w: H, h: tabW },
      pivot2D: { x: -W / 2, y: -D / 2 },
      contourLocal: [
        { x: -H + 1.5, y: 0 },
        { x: -H + tabBevel, y: -tabW },
        { x: -tabBevel, y: -tabW },
        { x: -1.0, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -H + 1.5, y: 0 },
          { x: -H + tabBevel, y: -tabW },
          { x: -tabBevel, y: -tabW },
          { x: -1.0, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'TRABA',
        showArrow: false,
        subtle: true,
        fillHex: '#fef9c3',
        accentHex: '#a16207',
      },
      artworkRole: 'flap',
    },
    {
      id: 'sideLeftSlopeTab',
      label: 'Solapa Inclinada Der.',
      rect: { x: 0, y: 0, w: hypLen, h: slopeTabDepth },
      pivot2D: {
        x: -W / 2 + lSlopeMidLocal.x,
        y: lSlopeMidLocal.y,
      },
      frameAngleRad: lSlopeAngle,
      contourLocal: [
        { x: -slopeTabHalfL, y: 0 },
        { x: -slopeTabHalfL + slopeTabBevel, y: -slopeTabDepth },
        { x: slopeTabHalfL - slopeTabBevel, y: -slopeTabDepth },
        { x: slopeTabHalfL, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -slopeTabHalfL, y: 0 },
          { x: -slopeTabHalfL + slopeTabBevel, y: -slopeTabDepth },
          { x: slopeTabHalfL - slopeTabBevel, y: -slopeTabDepth },
          { x: slopeTabHalfL, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'SOLAPA',
        showArrow: false,
        subtle: true,
        fillHex: '#fef9c3',
        accentHex: '#a16207',
      },
      artworkRole: 'flap',
    },
    {
      id: 'sideRight',
      label: 'Lateral Triangular Izq.',
      rect: { x: 0, y: 0, w: H, h: D },
      pivot2D: { x: W / 2, y: 0 },
      contourLocal: [
        { x: 0, y: -D / 2 },
        { x: H, y: -D / 2 },
        { x: 0, y: D / 2 },
      ],
      cutPolylinesLocal: [],
      creaseLinesLocal: [
        [{ x: 1, y: -D / 2 }, { x: H - 1, y: -D / 2 }],
        [rSlopeA, rSlopeB],
      ],
      guide: {
        title: 'LAT. IZQ',
        showArrow: true,
        rotationDeg: 90,
        fillHex: '#dcfce7',
        accentHex: '#15803d',
      },
      artworkRole: 'sideLeft',
    },
    {
      id: 'sideRightBackTab',
      label: 'Solapa Trasera Izq.',
      rect: { x: 0, y: 0, w: H, h: tabW },
      pivot2D: { x: W / 2, y: -D / 2 },
      contourLocal: [
        { x: 1.0, y: 0 },
        { x: tabBevel, y: -tabW },
        { x: H - tabBevel, y: -tabW },
        { x: H - 1.5, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: 1.0, y: 0 },
          { x: tabBevel, y: -tabW },
          { x: H - tabBevel, y: -tabW },
          { x: H - 1.5, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'TRABA',
        showArrow: false,
        subtle: true,
        fillHex: '#ecfdf5',
        accentHex: '#047857',
      },
      artworkRole: 'flap',
    },
    {
      id: 'sideRightSlopeTab',
      label: 'Solapa Inclinada Izq.',
      rect: { x: 0, y: 0, w: hypLen, h: slopeTabDepth },
      pivot2D: {
        x: W / 2 + rSlopeMidLocal.x,
        y: rSlopeMidLocal.y,
      },
      frameAngleRad: rSlopeAngle,
      contourLocal: [
        { x: -slopeTabHalfL, y: 0 },
        { x: -slopeTabHalfL + slopeTabBevel, y: -slopeTabDepth },
        { x: slopeTabHalfL - slopeTabBevel, y: -slopeTabDepth },
        { x: slopeTabHalfL, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -slopeTabHalfL, y: 0 },
          { x: -slopeTabHalfL + slopeTabBevel, y: -slopeTabDepth },
          { x: slopeTabHalfL - slopeTabBevel, y: -slopeTabDepth },
          { x: slopeTabHalfL, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'SOLAPA',
        showArrow: false,
        subtle: true,
        fillHex: '#ecfdf5',
        accentHex: '#047857',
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
      id: 'frontSlope',
      label: 'Cara Frontal Inclinada',
      rect: { x: 0, y: 0, w: W, h: hypLen },
      pivot2D: { x: 0, y: -D / 2 - H },
      contourLocal: [
        { x: -W / 2, y: -hypLen },
        { x: W / 2, y: -hypLen },
        { x: W / 2, y: 0 },
        { x: -W / 2, y: 0 },
      ],
      cutPolylinesLocal: [
        [{ x: -W / 2, y: 0 }, { x: -W / 2, y: -hypLen }],
        [{ x: W / 2, y: 0 }, { x: W / 2, y: -hypLen }],
      ],
      creaseLinesLocal: [
        [{ x: -W / 2 + tuckInset, y: -hypLen }, { x: W / 2 - tuckInset, y: -hypLen }],
      ],
      guide: {
        title: 'FRENTE INCLINADO',
        showArrow: true,
        rotationDeg: 180,
        fillHex: '#dbeafe',
        accentHex: '#1d4ed8',
      },
      artworkRole: 'hero',
    },
  ];

  // Front closing tuck tab at bottom of frontSlope
  const halfTuck = W / 2 - tuckInset;
  const arcL = sampleArc(
    -halfTuck + tuckRad,
    -tuckLen + tuckRad,
    tuckRad,
    Math.PI,
    Math.PI * 1.5,
    5
  );
  const arcR = sampleArc(
    halfTuck - tuckRad,
    -tuckLen + tuckRad,
    tuckRad,
    -Math.PI / 2,
    0,
    5
  );
  const frontTuckContour: Point2D[] = [
    { x: -halfTuck, y: 0 },
    ...arcL,
    ...arcR,
    { x: halfTuck, y: 0 },
  ];
  panelList.push({
    id: 'frontTuck',
    label: 'Lengüeta Cierre',
    rect: { x: 0, y: 0, w: W, h: tuckLen },
    pivot2D: { x: 0, y: -D / 2 - H - hypLen },
    contourLocal: frontTuckContour,
    cutPolylinesLocal: [frontTuckContour],
    creaseLinesLocal: [],
    guide: {
      title: 'CIERRE',
      showArrow: false,
      subtle: true,
      rotationDeg: 180,
      fillHex: '#fce7f3',
      accentHex: '#be185d',
    },
    artworkRole: 'flap',
  });

  const boundingBox = normalizePanelsToOrigin(panelList);
  const panels: Record<string, DielinePanelSpec> = {};
  for (const p of panelList) panels[p.id] = p;

  // Massive completely empty top-right zone beside frontSlope (above sideRightBackTab)
  const frontSlopeRight = panels.frontSlope.rect.x + panels.frontSlope.rect.w;
  const sideTabTop = panels.sideRightBackTab.rect.y;
  const infoRect = {
    x: frontSlopeRight + 2,
    y: 0,
    w: Math.max(45, boundingBox.width - frontSlopeRight - 2),
    h: Math.max(40, sideTabTop - 4),
    align: 'right' as const,
  };

  return {
    formatId: 'sandwich-box',
    formatTitle: 'Caja Sándwich Triangular',
    input: { width: W, height: H, depth: D, thickness: T },
    boundingBox,
    infoRect,
    panels,
    panelList,
  };
}

function SandwichBoxMesh({
  dimensions,
  foldProgress,
  materialProps,
  showDimensionGuides,
  isLightBg,
}: PackagingFormatComponentProps) {
  const layout = useMemo(
    () => computeSandwichBoxLayout(dimensions),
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

  const sideLeftRef = useRef<THREE.Group>(null);
  const sideLeftBackTabRef = useRef<THREE.Group>(null);
  const sideLeftSlopeTabRef = useRef<THREE.Group>(null);

  const sideRightRef = useRef<THREE.Group>(null);
  const sideRightBackTabRef = useRef<THREE.Group>(null);
  const sideRightSlopeTabRef = useRef<THREE.Group>(null);

  const backWallRef = useRef<THREE.Group>(null);
  const frontSlopeRef = useRef<THREE.Group>(null);
  const frontTuckRef = useRef<THREE.Group>(null);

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
  const hypUnits = Math.hypot(D, H);

  // Exact right-triangle closing angles
  const slopeFoldAngle = Math.PI - Math.atan2(D, H);
  const tuckFoldAngle = Math.PI - Math.atan2(H, D);

  const lSlopeAngle = layout.panels.sideLeftSlopeTab.frameAngleRad ?? 0;
  const rSlopeAngle = layout.panels.sideRightSlopeTab.frameAngleRad ?? 0;

  useFrame(() => {
    const p = foldRef.current;
    const HALF_PI = Math.PI / 2;

    const wallsT = smoothstep(0.0, 0.38, p);
    const tabsT = smoothstep(0.38, 0.62, p);
    const slopeT = smoothstep(0.62, 0.9, p);
    const tuckT = smoothstep(0.9, 1.0, p);

    if (flipRootRef.current) {
      flipRootRef.current.rotation.x = smoothstep(0.04, 0.42, p) * Math.PI;
    }

    if (sideLeftRef.current) sideLeftRef.current.rotation.z = wallsT * HALF_PI;
    if (sideRightRef.current) sideRightRef.current.rotation.z = -wallsT * HALF_PI;
    if (backWallRef.current) backWallRef.current.rotation.x = -wallsT * HALF_PI;

    const tabClear = T * 1.2 * tabsT;
    if (sideLeftBackTabRef.current) {
      sideLeftBackTabRef.current.rotation.x = -tabsT * HALF_PI;
      sideLeftBackTabRef.current.position.z = -D / 2 + tabClear;
    }
    if (sideRightBackTabRef.current) {
      sideRightBackTabRef.current.rotation.x = -tabsT * HALF_PI;
      sideRightBackTabRef.current.position.z = -D / 2 + tabClear;
    }
    if (sideLeftSlopeTabRef.current) {
      sideLeftSlopeTabRef.current.rotation.x = -tabsT * HALF_PI;
    }
    if (sideRightSlopeTabRef.current) {
      sideRightSlopeTabRef.current.rotation.x = -tabsT * HALF_PI;
    }

    // Sloped front lid closes down by exact PI - atan2(D, H) to meet base edge seamlessly
    if (frontSlopeRef.current) {
      frontSlopeRef.current.rotation.x = -slopeT * slopeFoldAngle;
    }
    if (frontTuckRef.current) {
      frontTuckRef.current.rotation.x = -tuckT * tuckFoldAngle;
      frontTuckRef.current.position.z = -hypUnits + T * 1.15 * tuckT;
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

          {/* Left Triangular Side + Back Tab + Hypotenuse-Aligned Slope Tab */}
          <group ref={sideLeftRef} position={[-W / 2, 0, 0]}>
            {renderPanel('sideLeft')}
            <group ref={sideLeftBackTabRef} position={[0, 0, -D / 2]}>
              {renderPanel('sideLeftBackTab')}
            </group>
            <group position={[-H / 2, 0, 0]} rotation={[0, -lSlopeAngle, 0]}>
              <group ref={sideLeftSlopeTabRef}>
                {renderPanel('sideLeftSlopeTab')}
              </group>
            </group>
          </group>

          {/* Right Triangular Side + Back Tab + Hypotenuse-Aligned Slope Tab */}
          <group ref={sideRightRef} position={[W / 2, 0, 0]}>
            {renderPanel('sideRight')}
            <group ref={sideRightBackTabRef} position={[0, 0, -D / 2]}>
              {renderPanel('sideRightBackTab')}
            </group>
            <group position={[H / 2, 0, 0]} rotation={[0, -rSlopeAngle, 0]}>
              <group ref={sideRightSlopeTabRef}>
                {renderPanel('sideRightSlopeTab')}
              </group>
            </group>
          </group>

          {/* Back Vertical Wall -> Exact Hypotenuse Front Slope -> Base Closing Tuck */}
          <group ref={backWallRef} position={[0, 0, -D / 2]}>
            {renderPanel('backWall')}
            <group ref={frontSlopeRef} position={[0, 0, -H]}>
              {renderPanel('frontSlope')}
              <group ref={frontTuckRef} position={[0, 0, -hypUnits]}>
                {renderPanel('frontTuck')}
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

export const SANDWICH_BOX_FORMAT: PackagingFormat = {
  id: 'sandwich-box',
  name: 'Sándwich Triangular',
  shortName: 'Sándwich',
  shortDescription: 'Prisma triangular recto clásico de mostrador para sándwiches.',
  category: 'Gastronomía',
  defaultDimensions: { width: 75, height: 125, depth: 125, thickness: 0.65 },
  dimensionLimits: {
    width: { min: 45, max: 140, step: 1 },
    height: { min: 80, max: 200, step: 1 },
    depth: { min: 80, max: 200, step: 1 },
    thickness: { min: 0.4, max: 1.8, step: 0.05 },
  },
  computeLayout: computeSandwichBoxLayout,
  Component: SandwichBoxMesh,
};
