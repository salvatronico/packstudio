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
 * Pure mathematical layout for a Triangular Wedge Box (Pizza Slice & Cake Slice).
 * - Isosceles triangular base (W back base, D length to front tip, H height)
 * - Angled left & right side walls aligned exactly to the two diagonal triangle edges (`frameAngleRad`)
 * - Rear locking tabs that fold cleanly at the exact interior triangle angle (PI - beta) behind backWall
 * - Hinged triangular top lid + small rounded front tip closure tuck tab
 */
export function computeWedgeBoxLayout(
  input: PackagingDimensions
): DielineLayout {
  const W = Math.max(70, input.width);
  const H = Math.max(25, input.height);
  const D = Math.max(90, input.depth);
  const T = Math.max(0.4, input.thickness);

  // Realistic slight flat tip for clean die-cut manufacturing and front tip closure
  const tipW = clamp(W * 0.12, 12, 22);
  const halfW = W / 2;
  const halfTip = tipW / 2;

  // Base vertices (clockwise in +X right, +Y down)
  const vBL: Point2D = { x: -halfW, y: -D / 2 };
  const vBR: Point2D = { x: halfW, y: -D / 2 };
  const vTR: Point2D = { x: halfTip, y: D / 2 };
  const vTL: Point2D = { x: -halfTip, y: D / 2 };

  // Right diagonal edge: vBR -> vTR
  const rDx = vTR.x - vBR.x;
  const rDy = vTR.y - vBR.y;
  const sideLen = Math.hypot(rDx, rDy);
  const rightAngleRad = Math.atan2(rDy, rDx);
  const rightMid: Point2D = {
    x: (vBR.x + vTR.x) / 2,
    y: (vBR.y + vTR.y) / 2,
  };

  // Left diagonal edge: vTL -> vBL
  const lDx = vBL.x - vTL.x;
  const lDy = vBL.y - vTL.y;
  const leftAngleRad = Math.atan2(lDy, lDx);
  const leftMid: Point2D = {
    x: (vTL.x + vBL.x) / 2,
    y: (vTL.y + vBL.y) / 2,
  };

  const tabW = clamp(Math.min(W * 0.24, H * 0.85), 14, W * 0.34);
  const tabBevel = clamp(H * 0.16, 3, 10);

  const tipTuckH = clamp(Math.min(H * 0.72, 24), 12, Math.max(12, H - 2));
  const tipTuckHalf = Math.max(4, halfTip - 0.8);
  const tipTuckRad = clamp(Math.min(tipTuckH * 0.35, tipTuckHalf * 0.45), 2, 5);

  const panelList: DielinePanelSpec[] = [
    {
      id: 'base',
      label: 'Base Triangular (Ancla)',
      rect: { x: 0, y: 0, w: W, h: D },
      pivot2D: { x: 0, y: 0 },
      contourLocal: [vBL, vBR, vTR, vTL],
      cutPolylinesLocal: [],
      creaseLinesLocal: [
        [vBL, vBR],
        [vBR, vTR],
        [vTR, vTL],
        [vTL, vBL],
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
      id: 'rightWall',
      label: 'Lateral Izquierdo',
      rect: { x: 0, y: 0, w: sideLen, h: H },
      pivot2D: rightMid,
      frameAngleRad: rightAngleRad,
      contourLocal: [
        { x: -sideLen / 2, y: -H },
        { x: sideLen / 2, y: -H },
        { x: sideLen / 2, y: 0 },
        { x: -sideLen / 2, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -sideLen / 2, y: -H },
          { x: sideLen / 2, y: -H },
          { x: sideLen / 2, y: 0 },
        ],
      ],
      creaseLinesLocal: [
        [{ x: -sideLen / 2, y: -H + 1 }, { x: -sideLen / 2, y: -1 }],
      ],
      guide: {
        title: 'LATERAL IZQ',
        showArrow: true,
        rotationDeg: Math.round((rightAngleRad * 180) / Math.PI),
        fillHex: '#dcfce7',
        accentHex: '#15803d',
      },
      artworkRole: 'sideLeft',
    },
    {
      // Child of rightWall at local (-sideLen/2, 0) -> global vBR
      id: 'rightBackTab',
      label: 'Solapa Trasera Izq.',
      rect: { x: 0, y: 0, w: tabW, h: H },
      pivot2D: vBR,
      frameAngleRad: rightAngleRad,
      contourLocal: [
        { x: -tabW, y: -H + tabBevel },
        { x: 0, y: -H + 0.8 },
        { x: 0, y: -0.8 },
        { x: -tabW, y: -tabBevel },
      ],
      cutPolylinesLocal: [
        [
          { x: 0, y: -H + 0.8 },
          { x: -tabW, y: -H + tabBevel },
          { x: -tabW, y: -tabBevel },
          { x: 0, y: -0.8 },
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
      id: 'leftWall',
      label: 'Lateral Derecho',
      rect: { x: 0, y: 0, w: sideLen, h: H },
      pivot2D: leftMid,
      frameAngleRad: leftAngleRad,
      contourLocal: [
        { x: -sideLen / 2, y: -H },
        { x: sideLen / 2, y: -H },
        { x: sideLen / 2, y: 0 },
        { x: -sideLen / 2, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -sideLen / 2, y: 0 },
          { x: -sideLen / 2, y: -H },
          { x: sideLen / 2, y: -H },
        ],
      ],
      creaseLinesLocal: [
        [{ x: sideLen / 2, y: -H + 1 }, { x: sideLen / 2, y: -1 }],
      ],
      guide: {
        title: 'LATERAL DER',
        showArrow: true,
        rotationDeg: Math.round((leftAngleRad * 180) / Math.PI),
        fillHex: '#fef3c7',
        accentHex: '#b45309',
      },
      artworkRole: 'sideRight',
    },
    {
      // Child of leftWall at local (+sideLen/2, 0) -> global vBL
      id: 'leftBackTab',
      label: 'Solapa Trasera Der.',
      rect: { x: 0, y: 0, w: tabW, h: H },
      pivot2D: vBL,
      frameAngleRad: leftAngleRad,
      contourLocal: [
        { x: 0, y: -H + 0.8 },
        { x: tabW, y: -H + tabBevel },
        { x: tabW, y: -tabBevel },
        { x: 0, y: -0.8 },
      ],
      cutPolylinesLocal: [
        [
          { x: 0, y: -H + 0.8 },
          { x: tabW, y: -H + tabBevel },
          { x: tabW, y: -tabBevel },
          { x: 0, y: -0.8 },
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
      // Front tip wall (vTR -> vTL)
      id: 'tipWall',
      label: 'Punta Frontal',
      rect: { x: 0, y: 0, w: tipW, h: H },
      pivot2D: { x: 0, y: D / 2 },
      contourLocal: [
        { x: -halfTip, y: 0 },
        { x: halfTip, y: 0 },
        { x: halfTip, y: H },
        { x: -halfTip, y: H },
      ],
      cutPolylinesLocal: [
        [
          { x: -halfTip, y: 0 },
          { x: -halfTip, y: H },
          { x: halfTip, y: H },
          { x: halfTip, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'PUNTA',
        showArrow: false,
        subtle: true,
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
        { x: -halfW, y: -H },
        { x: halfW, y: -H },
        { x: halfW, y: 0 },
        { x: -halfW, y: 0 },
      ],
      cutPolylinesLocal: [
        [{ x: -halfW, y: 0 }, { x: -halfW, y: -H }],
        [{ x: halfW, y: 0 }, { x: halfW, y: -H }],
      ],
      creaseLinesLocal: [[{ x: -halfW, y: -H }, { x: halfW, y: -H }]],
      guide: {
        title: 'DORSO',
        showArrow: true,
        fillHex: '#e0e7ff',
        accentHex: '#4338ca',
      },
      artworkRole: 'back',
    },
    {
      // Triangular top lid extending along -Z from y = 0 to y = -D
      id: 'topLid',
      label: 'Tapa Triangular',
      rect: { x: 0, y: 0, w: W, h: D },
      pivot2D: { x: 0, y: -D / 2 - H },
      contourLocal: [
        { x: -halfW, y: 0 },
        { x: -halfTip, y: -D },
        { x: halfTip, y: -D },
        { x: halfW, y: 0 },
      ],
      cutPolylinesLocal: [
        [{ x: -halfW, y: 0 }, { x: -halfTip, y: -D }],
        [{ x: halfTip, y: -D }, { x: halfW, y: 0 }],
      ],
      creaseLinesLocal: [[{ x: -tipTuckHalf, y: -D }, { x: tipTuckHalf, y: -D }]],
      guide: {
        title: 'TAPA PORCIÓN',
        showArrow: true,
        rotationDeg: 180,
        fillHex: '#dbeafe',
        accentHex: '#1d4ed8',
      },
      artworkRole: 'hero',
    },
  ];

  const tipArcL = sampleArc(
    -tipTuckHalf + tipTuckRad,
    -tipTuckH + tipTuckRad,
    tipTuckRad,
    Math.PI,
    Math.PI * 1.5,
    5
  );
  const tipArcR = sampleArc(
    tipTuckHalf - tipTuckRad,
    -tipTuckH + tipTuckRad,
    tipTuckRad,
    -Math.PI / 2,
    0,
    5
  );
  const tipTuckContour: Point2D[] = [
    { x: -tipTuckHalf, y: 0 },
    ...tipArcL,
    ...tipArcR,
    { x: tipTuckHalf, y: 0 },
  ];
  panelList.push({
    id: 'tipTuck',
    label: 'Lengüeta Punta',
    rect: { x: 0, y: 0, w: tipW, h: tipTuckH },
    pivot2D: { x: 0, y: -D / 2 - H - D },
    contourLocal: tipTuckContour,
    cutPolylinesLocal: [tipTuckContour],
    creaseLinesLocal: [],
    guide: {
      title: 'CIERRE',
      showArrow: false,
      subtle: true,
      rotationDeg: 180,
      fillHex: '#fce7f3',
      accentHex: '#be185d',
    },
    artworkRole: 'top',
  });

  const boundingBox = normalizePanelsToOrigin(panelList);
  const panels: Record<string, DielinePanelSpec> = {};
  for (const p of panelList) panels[p.id] = p;

  // Large guaranteed empty top-right zone beside tapering triangular topLid (above rightWall/rightBackTab)
  const lidCenterRight = panels.topLid.rect.x + panels.topLid.rect.w * 0.68;
  const rightUpperLimit = Math.min(
    panels.rightWall.rect.y,
    panels.rightBackTab.rect.y,
    panels.backWall.rect.y
  );
  const infoRect = {
    x: lidCenterRight,
    y: 0,
    w: Math.max(45, boundingBox.width - lidCenterRight),
    h: Math.max(36, rightUpperLimit - 6),
    align: 'right' as const,
  };

  return {
    formatId: 'wedge-box',
    formatTitle: 'Caja Triangular / Porción',
    input: { width: W, height: H, depth: D, thickness: T },
    boundingBox,
    infoRect,
    panels,
    panelList,
  };
}

function WedgeBoxMesh({
  dimensions,
  foldProgress,
  materialProps,
  showDimensionGuides,
  isLightBg,
}: PackagingFormatComponentProps) {
  const layout = useMemo(() => computeWedgeBoxLayout(dimensions), [dimensions]);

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

  const rightWallRef = useRef<THREE.Group>(null);
  const rightBackTabRef = useRef<THREE.Group>(null);
  const leftWallRef = useRef<THREE.Group>(null);
  const leftBackTabRef = useRef<THREE.Group>(null);
  const tipWallRef = useRef<THREE.Group>(null);
  const backWallRef = useRef<THREE.Group>(null);
  const topLidRef = useRef<THREE.Group>(null);
  const tipTuckRef = useRef<THREE.Group>(null);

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

  const tipW = clamp(layout.input.width * 0.12, 12, 22);
  const sideLenUnits =
    Math.hypot((layout.input.width - tipW) / 2, layout.input.depth) * MM_TO_UNITS;
  // Exact interior triangle base angle beta -> rear tabs fold by (PI - beta) to sit flush behind backWall
  const baseBeta = Math.atan2(
    layout.input.depth,
    (layout.input.width - tipW) / 2
  );
  const rearTabFoldAngle = Math.PI - baseBeta;

  const basePivot = layout.panels.base.pivot2D;
  const rightSpec = layout.panels.rightWall;
  const leftSpec = layout.panels.leftWall;

  const rightRelX = (rightSpec.pivot2D.x - basePivot.x) * MM_TO_UNITS;
  const rightRelZ = (rightSpec.pivot2D.y - basePivot.y) * MM_TO_UNITS;
  const rightRotY = -(rightSpec.frameAngleRad ?? 0);

  const leftRelX = (leftSpec.pivot2D.x - basePivot.x) * MM_TO_UNITS;
  const leftRelZ = (leftSpec.pivot2D.y - basePivot.y) * MM_TO_UNITS;
  const leftRotY = -(leftSpec.frameAngleRad ?? 0);

  useFrame(() => {
    const p = foldRef.current;
    const HALF_PI = Math.PI / 2;

    const wallsT = smoothstep(0.0, 0.4, p);
    const tabsT = smoothstep(0.4, 0.62, p);
    const lidT = smoothstep(0.62, 0.9, p);
    const tuckT = smoothstep(0.9, 1.0, p);

    if (flipRootRef.current) {
      flipRootRef.current.rotation.x = smoothstep(0.04, 0.44, p) * Math.PI;
    }

    if (rightWallRef.current) rightWallRef.current.rotation.x = -wallsT * HALF_PI;
    if (leftWallRef.current) leftWallRef.current.rotation.x = -wallsT * HALF_PI;
    if (tipWallRef.current) tipWallRef.current.rotation.x = wallsT * HALF_PI;
    if (backWallRef.current) backWallRef.current.rotation.x = -wallsT * HALF_PI;

    // Rear locking tabs bend cleanly by (PI - beta) inward behind backWall with 1.2*T clearance
    const tabClearance = T * 1.2 * tabsT;
    if (rightBackTabRef.current) {
      rightBackTabRef.current.rotation.z = tabsT * rearTabFoldAngle;
      rightBackTabRef.current.position.x = -sideLenUnits / 2 + tabClearance;
    }
    if (leftBackTabRef.current) {
      leftBackTabRef.current.rotation.z = -tabsT * rearTabFoldAngle;
      leftBackTabRef.current.position.x = sideLenUnits / 2 - tabClearance;
    }

    if (topLidRef.current) topLidRef.current.rotation.x = -lidT * HALF_PI;
    if (tipTuckRef.current) {
      tipTuckRef.current.rotation.x = -tuckT * HALF_PI;
      tipTuckRef.current.position.z = -D - T * 1.1 * tuckT;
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

          {/* Right diagonal wall aligned cleanly to triangle edge */}
          <group position={[rightRelX, 0, rightRelZ]} rotation={[0, rightRotY, 0]}>
            <group ref={rightWallRef}>
              {renderPanel('rightWall')}
              <group ref={rightBackTabRef} position={[-sideLenUnits / 2, 0, 0]}>
                {renderPanel('rightBackTab')}
              </group>
            </group>
          </group>

          {/* Left diagonal wall aligned cleanly to triangle edge */}
          <group position={[leftRelX, 0, leftRelZ]} rotation={[0, leftRotY, 0]}>
            <group ref={leftWallRef}>
              {renderPanel('leftWall')}
              <group ref={leftBackTabRef} position={[sideLenUnits / 2, 0, 0]}>
                {renderPanel('leftBackTab')}
              </group>
            </group>
          </group>

          {/* Front blunted tip wall */}
          <group ref={tipWallRef} position={[0, 0, D / 2]}>
            {renderPanel('tipWall')}
          </group>

          {/* Back wall -> Triangular top lid -> Front tip closure tuck */}
          <group ref={backWallRef} position={[0, 0, -D / 2]}>
            {renderPanel('backWall')}
            <group ref={topLidRef} position={[0, 0, -H]}>
              {renderPanel('topLid')}
              <group ref={tipTuckRef} position={[0, 0, -D]}>
                {renderPanel('tipTuck')}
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

export const WEDGE_BOX_FORMAT: PackagingFormat = {
  id: 'wedge-box',
  name: 'Porción Triangular',
  shortName: 'Porción',
  shortDescription: 'Caja triangular para porciones de pizza o tortas de pastelería.',
  category: 'Gastronomía',
  defaultDimensions: { width: 160, height: 40, depth: 210, thickness: 0.9 },
  dimensionLimits: {
    width: { min: 75, max: 260, step: 1 },
    height: { min: 28, max: 140, step: 1 },
    depth: { min: 100, max: 300, step: 1 },
    thickness: { min: 0.45, max: 2.2, step: 0.05 },
  },
  computeLayout: computeWedgeBoxLayout,
  Component: WedgeBoxMesh,
};
