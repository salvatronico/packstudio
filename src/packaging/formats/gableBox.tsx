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
 * Generates a clean rounded-pill (stadium/oval) die-cut hand hole contour.
 */
function createOvalHandleHole(
  cx: number,
  cy: number,
  holeW: number,
  holeH: number
): Point2D[] {
  const r = holeH / 2;
  const halfStraight = Math.max(1, holeW / 2 - r);
  const rightArc = sampleArc(cx + halfStraight, cy, r, -Math.PI / 2, Math.PI / 2, 8);
  const leftArc = sampleArc(cx - halfStraight, cy, r, Math.PI / 2, Math.PI * 1.5, 8);
  return [...rightArc, ...leftArc];
}

/**
 * Pure mathematical layout for a Bakery / Gift Gable Box with true die-cut oval handles:
 * - Rectangular base (W × D)
 * - 4 walls (hWall) + 4 side corner locking ears + 2 triangular/trapezoidal gable side flaps
 * - 2 pitched gable roof panels (slant length hypot(D/2, hRoof)) meeting cleanly at the center ridge
 * - 2 mating vertical top handle panels with real die-cut oval finger cutouts (`holesLocal`)
 */
export function computeGableBoxLayout(
  input: PackagingDimensions
): DielineLayout {
  const W = Math.max(90, input.width);
  const H = Math.max(70, input.height);
  const D = Math.max(60, input.depth);
  const T = Math.max(0.45, input.thickness);

  const hWall = Math.round(H * 0.56);
  const hRoof = Math.round(H * 0.24);
  const hHandle = Math.max(18, H - hWall - hRoof);

  const roofSlant = Math.hypot(D / 2, hRoof);
  const sideFlapLen = clamp(Math.min(W * 0.3, D * 0.42), 18, W * 0.42);
  const sideFlapTap = clamp(D * 0.16, 8, 22);

  const cornerEarLen = clamp(Math.min(W * 0.22, hWall * 0.52), 16, 36);
  const cornerEarChamfer = clamp(hWall * 0.16, 4, 12);

  const handleCornerR = clamp(hHandle * 0.34, 4, 9);
  const holeW = clamp(W * 0.38, 34, 72);
  const holeH = clamp(hHandle * 0.46, 8, 14);

  // Build handle contour pointing -Y (back handle) and +Y (front handle)
  const buildTopHandleContour = (dir: -1 | 1): Point2D[] => {
    const hw = W / 2 - 0.6;
    const r = handleCornerR;
    if (dir === -1) {
      const arcL = sampleArc(-hw + r, -hHandle + r, r, Math.PI, Math.PI * 1.5, 6);
      const arcR = sampleArc(hw - r, -hHandle + r, r, -Math.PI / 2, 0, 6);
      return [{ x: -hw, y: 0 }, ...arcL, ...arcR, { x: hw, y: 0 }];
    }
    const arcR = sampleArc(hw - r, hHandle - r, r, 0, Math.PI / 2, 6);
    const arcL = sampleArc(-hw + r, hHandle - r, r, Math.PI / 2, Math.PI, 6);
    return [{ x: hw, y: 0 }, ...arcR, ...arcL, { x: -hw, y: 0 }];
  };

  const backHandleContour = buildTopHandleContour(-1);
  const frontHandleContour = buildTopHandleContour(1);

  const backHandleHole = createOvalHandleHole(0, -hHandle * 0.52, holeW, holeH);
  const frontHandleHole = createOvalHandleHole(0, hHandle * 0.52, holeW, holeH);

  // Side wall contour with integrated triangular gable peak above hWall so the pitched ends seal cleanly
  const gablePeakInset = 2.0;
  const leftWallContour: Point2D[] = [
    { x: 0, y: -D / 2 },
    { x: 0, y: D / 2 },
    { x: -hWall, y: D / 2 },
    { x: -(hWall + hRoof - 1.0), y: gablePeakInset },
    { x: -(hWall + hRoof - 1.0), y: -gablePeakInset },
    { x: -hWall, y: -D / 2 },
  ];

  const rightWallContour: Point2D[] = [
    { x: 0, y: -D / 2 },
    { x: hWall, y: -D / 2 },
    { x: hWall + hRoof - 1.0, y: -gablePeakInset },
    { x: hWall + hRoof - 1.0, y: gablePeakInset },
    { x: hWall, y: D / 2 },
    { x: 0, y: D / 2 },
  ];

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
      rect: { x: 0, y: 0, w: hWall + hRoof, h: D },
      pivot2D: { x: -W / 2, y: 0 },
      contourLocal: leftWallContour,
      cutPolylinesLocal: [
        [
          { x: -hWall, y: D / 2 },
          { x: -(hWall + hRoof - 1.0), y: gablePeakInset },
          { x: -(hWall + hRoof - 1.0), y: -gablePeakInset },
          { x: -hWall, y: -D / 2 },
        ],
      ],
      creaseLinesLocal: [
        [{ x: -hWall + 1, y: D / 2 }, { x: -1, y: D / 2 }],
        [{ x: -hWall + 1, y: -D / 2 }, { x: -1, y: -D / 2 }],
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
      id: 'leftFrontFlap',
      label: 'Aleta Frontal Der.',
      rect: { x: 0, y: 0, w: hWall, h: cornerEarLen },
      pivot2D: { x: -W / 2, y: D / 2 },
      contourLocal: [
        { x: -1, y: 0 },
        { x: -1, y: cornerEarLen - cornerEarChamfer },
        { x: -cornerEarChamfer, y: cornerEarLen },
        { x: -hWall + cornerEarChamfer, y: cornerEarLen },
        { x: -hWall + 1, y: cornerEarLen - cornerEarChamfer * 0.5 },
        { x: -hWall + 1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -1, y: 0 },
          { x: -1, y: cornerEarLen - cornerEarChamfer },
          { x: -cornerEarChamfer, y: cornerEarLen },
          { x: -hWall + cornerEarChamfer, y: cornerEarLen },
          { x: -hWall + 1, y: cornerEarLen - cornerEarChamfer * 0.5 },
          { x: -hWall + 1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'ALETA',
        showArrow: false,
        subtle: true,
        fillHex: '#fef9c3',
        accentHex: '#a16207',
      },
      artworkRole: 'flap',
    },
    {
      id: 'leftBackFlap',
      label: 'Aleta Trasera Der.',
      rect: { x: 0, y: 0, w: hWall, h: cornerEarLen },
      pivot2D: { x: -W / 2, y: -D / 2 },
      contourLocal: [
        { x: -hWall + 1, y: 0 },
        { x: -hWall + 1, y: -(cornerEarLen - cornerEarChamfer * 0.5) },
        { x: -hWall + cornerEarChamfer, y: -cornerEarLen },
        { x: -cornerEarChamfer, y: -cornerEarLen },
        { x: -1, y: -(cornerEarLen - cornerEarChamfer) },
        { x: -1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -hWall + 1, y: 0 },
          { x: -hWall + 1, y: -(cornerEarLen - cornerEarChamfer * 0.5) },
          { x: -hWall + cornerEarChamfer, y: -cornerEarLen },
          { x: -cornerEarChamfer, y: -cornerEarLen },
          { x: -1, y: -(cornerEarLen - cornerEarChamfer) },
          { x: -1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'ALETA',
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
      rect: { x: 0, y: 0, w: hWall + hRoof, h: D },
      pivot2D: { x: W / 2, y: 0 },
      contourLocal: rightWallContour,
      cutPolylinesLocal: [
        [
          { x: hWall, y: -D / 2 },
          { x: hWall + hRoof - 1.0, y: -gablePeakInset },
          { x: hWall + hRoof - 1.0, y: gablePeakInset },
          { x: hWall, y: D / 2 },
        ],
      ],
      creaseLinesLocal: [
        [{ x: 1, y: D / 2 }, { x: hWall - 1, y: D / 2 }],
        [{ x: 1, y: -D / 2 }, { x: hWall - 1, y: -D / 2 }],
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
      id: 'rightFrontFlap',
      label: 'Aleta Frontal Izq.',
      rect: { x: 0, y: 0, w: hWall, h: cornerEarLen },
      pivot2D: { x: W / 2, y: D / 2 },
      contourLocal: [
        { x: hWall - 1, y: 0 },
        { x: hWall - 1, y: cornerEarLen - cornerEarChamfer * 0.5 },
        { x: hWall - cornerEarChamfer, y: cornerEarLen },
        { x: cornerEarChamfer, y: cornerEarLen },
        { x: 1, y: cornerEarLen - cornerEarChamfer },
        { x: 1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: hWall - 1, y: 0 },
          { x: hWall - 1, y: cornerEarLen - cornerEarChamfer * 0.5 },
          { x: hWall - cornerEarChamfer, y: cornerEarLen },
          { x: cornerEarChamfer, y: cornerEarLen },
          { x: 1, y: cornerEarLen - cornerEarChamfer },
          { x: 1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'ALETA',
        showArrow: false,
        subtle: true,
        fillHex: '#ecfdf5',
        accentHex: '#047857',
      },
      artworkRole: 'flap',
    },
    {
      id: 'rightBackFlap',
      label: 'Aleta Trasera Izq.',
      rect: { x: 0, y: 0, w: hWall, h: cornerEarLen },
      pivot2D: { x: W / 2, y: -D / 2 },
      contourLocal: [
        { x: 1, y: 0 },
        { x: 1, y: -(cornerEarLen - cornerEarChamfer) },
        { x: cornerEarChamfer, y: -cornerEarLen },
        { x: hWall - cornerEarChamfer, y: -cornerEarLen },
        { x: hWall - 1, y: -(cornerEarLen - cornerEarChamfer * 0.5) },
        { x: hWall - 1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: 1, y: 0 },
          { x: 1, y: -(cornerEarLen - cornerEarChamfer) },
          { x: cornerEarChamfer, y: -cornerEarLen },
          { x: hWall - cornerEarChamfer, y: -cornerEarLen },
          { x: hWall - 1, y: -(cornerEarLen - cornerEarChamfer * 0.5) },
          { x: hWall - 1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'ALETA',
        showArrow: false,
        subtle: true,
        fillHex: '#ecfdf5',
        accentHex: '#047857',
      },
      artworkRole: 'flap',
    },
    // Top dust / roof support flaps on left & right walls (fold 90° inward cleanly inside roof)
    {
      id: 'topSupportLeft',
      label: 'Aleta Techo Der.',
      rect: { x: 0, y: 0, w: sideFlapLen, h: D },
      pivot2D: { x: -W / 2 - hWall, y: 0 },
      contourLocal: [
        { x: 0, y: -D / 2 + 2 },
        { x: -sideFlapLen, y: -D / 2 + sideFlapTap },
        { x: -sideFlapLen, y: D / 2 - sideFlapTap },
        { x: 0, y: D / 2 - 2 },
      ],
      cutPolylinesLocal: [],
      creaseLinesLocal: [],
      guide: {
        title: 'SOPORTE',
        showArrow: false,
        subtle: true,
        fillHex: '#fef9c3',
        accentHex: '#a16207',
      },
      artworkRole: 'flap',
    },
    {
      id: 'topSupportRight',
      label: 'Aleta Techo Izq.',
      rect: { x: 0, y: 0, w: sideFlapLen, h: D },
      pivot2D: { x: W / 2 + hWall, y: 0 },
      contourLocal: [
        { x: 0, y: -D / 2 + 2 },
        { x: sideFlapLen, y: -D / 2 + sideFlapTap },
        { x: sideFlapLen, y: D / 2 - sideFlapTap },
        { x: 0, y: D / 2 - 2 },
      ],
      cutPolylinesLocal: [],
      creaseLinesLocal: [],
      guide: {
        title: 'SOPORTE',
        showArrow: false,
        subtle: true,
        fillHex: '#ecfdf5',
        accentHex: '#047857',
      },
      artworkRole: 'flap',
    },
    // --- BACK WALL -> ROOF BACK -> HANDLE BACK ---
    {
      id: 'backWall',
      label: 'Dorso',
      rect: { x: 0, y: 0, w: W, h: hWall },
      pivot2D: { x: 0, y: -D / 2 },
      contourLocal: [
        { x: -W / 2, y: -hWall },
        { x: W / 2, y: -hWall },
        { x: W / 2, y: 0 },
        { x: -W / 2, y: 0 },
      ],
      cutPolylinesLocal: [
        [{ x: -W / 2, y: 0 }, { x: -W / 2, y: -hWall }],
        [{ x: W / 2, y: 0 }, { x: W / 2, y: -hWall }],
      ],
      creaseLinesLocal: [[{ x: -W / 2, y: -hWall }, { x: W / 2, y: -hWall }]],
      guide: {
        title: 'DORSO',
        showArrow: true,
        fillHex: '#e0e7ff',
        accentHex: '#4338ca',
      },
      artworkRole: 'back',
    },
    {
      id: 'roofBack',
      label: 'Techo Trasero',
      rect: { x: 0, y: 0, w: W, h: roofSlant },
      pivot2D: { x: 0, y: -D / 2 - hWall },
      contourLocal: [
        { x: -W / 2, y: -roofSlant },
        { x: W / 2, y: -roofSlant },
        { x: W / 2, y: 0 },
        { x: -W / 2, y: 0 },
      ],
      cutPolylinesLocal: [
        [{ x: -W / 2, y: 0 }, { x: -W / 2, y: -roofSlant }],
        [{ x: W / 2, y: 0 }, { x: W / 2, y: -roofSlant }],
      ],
      creaseLinesLocal: [
        [{ x: -W / 2 + 0.6, y: -roofSlant }, { x: W / 2 - 0.6, y: -roofSlant }],
      ],
      guide: {
        title: 'TECHO DORSO',
        showArrow: true,
        fillHex: '#ede9fe',
        accentHex: '#6d28d9',
      },
      artworkRole: 'top',
    },
    {
      id: 'handleBack',
      label: 'Asa Trasera',
      rect: { x: 0, y: 0, w: W, h: hHandle },
      pivot2D: { x: 0, y: -D / 2 - hWall - roofSlant },
      contourLocal: backHandleContour,
      holesLocal: [backHandleHole],
      cutPolylinesLocal: [backHandleContour],
      creaseLinesLocal: [],
      guide: {
        title: 'ASA',
        showArrow: false,
        subtle: true,
        fillHex: '#f5f3ff',
        accentHex: '#7c3aed',
      },
      artworkRole: 'flap',
    },
    // --- FRONT WALL -> ROOF FRONT -> HANDLE FRONT ---
    {
      id: 'frontWall',
      label: 'Frente',
      rect: { x: 0, y: 0, w: W, h: hWall },
      pivot2D: { x: 0, y: D / 2 },
      contourLocal: [
        { x: -W / 2, y: 0 },
        { x: W / 2, y: 0 },
        { x: W / 2, y: hWall },
        { x: -W / 2, y: hWall },
      ],
      cutPolylinesLocal: [
        [{ x: -W / 2, y: 0 }, { x: -W / 2, y: hWall }],
        [{ x: W / 2, y: 0 }, { x: W / 2, y: hWall }],
      ],
      creaseLinesLocal: [[{ x: -W / 2, y: hWall }, { x: W / 2, y: hWall }]],
      guide: {
        title: 'FRENTE',
        showArrow: true,
        rotationDeg: 180,
        fillHex: '#dbeafe',
        accentHex: '#1d4ed8',
      },
      artworkRole: 'hero',
    },
    {
      id: 'roofFront',
      label: 'Techo Frontal',
      rect: { x: 0, y: 0, w: W, h: roofSlant },
      pivot2D: { x: 0, y: D / 2 + hWall },
      contourLocal: [
        { x: -W / 2, y: 0 },
        { x: W / 2, y: 0 },
        { x: W / 2, y: roofSlant },
        { x: -W / 2, y: roofSlant },
      ],
      cutPolylinesLocal: [
        [{ x: -W / 2, y: 0 }, { x: -W / 2, y: roofSlant }],
        [{ x: W / 2, y: 0 }, { x: W / 2, y: roofSlant }],
      ],
      creaseLinesLocal: [
        [{ x: -W / 2 + 0.6, y: roofSlant }, { x: W / 2 - 0.6, y: roofSlant }],
      ],
      guide: {
        title: 'TECHO FRENTE',
        showArrow: true,
        rotationDeg: 180,
        fillHex: '#fce7f3',
        accentHex: '#be185d',
      },
      artworkRole: 'top',
    },
    {
      id: 'handleFront',
      label: 'Asa Frontal',
      rect: { x: 0, y: 0, w: W, h: hHandle },
      pivot2D: { x: 0, y: D / 2 + hWall + roofSlant },
      contourLocal: frontHandleContour,
      holesLocal: [frontHandleHole],
      cutPolylinesLocal: [frontHandleContour],
      creaseLinesLocal: [],
      guide: {
        title: 'ASA',
        showArrow: false,
        subtle: true,
        rotationDeg: 180,
        fillHex: '#fdf2f8',
        accentHex: '#db2777',
      },
      artworkRole: 'flap',
    },
  ];

  // Omit internal hidden topSupportLeft/Right from flat SVG clutter; keep clean real flaps
  const cleanPanels = panelList.filter(
    (p) => p.id !== 'topSupportLeft' && p.id !== 'topSupportRight'
  );

  const boundingBox = normalizePanelsToOrigin(cleanPanels);
  const panels: Record<string, DielinePanelSpec> = {};
  for (const p of cleanPanels) panels[p.id] = p;

  // Massive empty top-right zone beside roofBack & handleBack (above rightBackFlap)
  const roofBackRight = panels.roofBack.rect.x + panels.roofBack.rect.w;
  const rightFlapTop = panels.rightBackFlap.rect.y;
  const infoRect = {
    x: roofBackRight + 2,
    y: 0,
    w: Math.max(45, boundingBox.width - roofBackRight - 2),
    h: Math.max(36, rightFlapTop - 4),
    align: 'right' as const,
  };

  return {
    formatId: 'gable-box',
    formatTitle: 'Caja Lonchera con Asa (Gable Box)',
    input: { width: W, height: H, depth: D, thickness: T },
    boundingBox,
    infoRect,
    panels,
    panelList: cleanPanels,
  };
}

/**
 * Gable Box Choreography (0 -> 1):
 *   0.00 -> 0.35: 4 main walls (including triangular gable side peaks) rise 90°
 *   0.35 -> 0.55: 4 side corner locking flaps fold 90° inward
 *   0.55 -> 0.80: Front & back pitched roof panels close to meet cleanly at center ridge
 *   0.80 -> 1.00: Both die-cut oval handle panels straighten vertically face-to-face at the crest
 */
function GableBoxMesh({
  dimensions,
  foldProgress,
  materialProps,
  showDimensionGuides,
  isLightBg,
}: PackagingFormatComponentProps) {
  const layout = useMemo(() => computeGableBoxLayout(dimensions), [dimensions]);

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
  const flipRootRef = useRef<THREE.Group>(null);

  const leftWallRef = useRef<THREE.Group>(null);
  const leftFrontFlapRef = useRef<THREE.Group>(null);
  const leftBackFlapRef = useRef<THREE.Group>(null);
  const rightWallRef = useRef<THREE.Group>(null);
  const rightFrontFlapRef = useRef<THREE.Group>(null);
  const rightBackFlapRef = useRef<THREE.Group>(null);

  const backWallRef = useRef<THREE.Group>(null);
  const roofBackRef = useRef<THREE.Group>(null);
  const handleBackRef = useRef<THREE.Group>(null);

  const frontWallRef = useRef<THREE.Group>(null);
  const roofFrontRef = useRef<THREE.Group>(null);
  const handleFrontRef = useRef<THREE.Group>(null);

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

  const hWallMm = Math.round(layout.input.height * 0.56);
  const hRoofMm = Math.round(layout.input.height * 0.24);
  const hWall = hWallMm * MM_TO_UNITS;
  const roofSlant = Math.hypot(layout.input.depth / 2, hRoofMm) * MM_TO_UNITS;

  // Exact gable pitch angle from vertical wall to sloped roof
  const roofBendAngle = Math.atan2(layout.input.depth / 2, hRoofMm);

  useFrame(() => {
    const p = foldRef.current;
    const HALF_PI = Math.PI / 2;

    const wallsT = smoothstep(0.0, 0.35, p);
    const flapsT = smoothstep(0.35, 0.55, p);
    const roofT = smoothstep(0.55, 0.8, p);
    const handlesT = smoothstep(0.8, 1.0, p);

    if (flipRootRef.current) {
      flipRootRef.current.rotation.x = smoothstep(0.04, 0.42, p) * Math.PI;
    }

    // Stage 1: Main walls (0–0.35)
    if (leftWallRef.current) leftWallRef.current.rotation.z = wallsT * HALF_PI;
    if (rightWallRef.current) rightWallRef.current.rotation.z = -wallsT * HALF_PI;
    if (backWallRef.current) backWallRef.current.rotation.x = -wallsT * HALF_PI;
    if (frontWallRef.current) frontWallRef.current.rotation.x = wallsT * HALF_PI;

    // Stage 2: Side corner locking flaps (0.35–0.55)
    const flapClear = T * 1.2 * flapsT;
    if (leftFrontFlapRef.current) {
      leftFrontFlapRef.current.rotation.x = flapsT * HALF_PI;
      leftFrontFlapRef.current.position.z = D / 2 - flapClear;
    }
    if (leftBackFlapRef.current) {
      leftBackFlapRef.current.rotation.x = -flapsT * HALF_PI;
      leftBackFlapRef.current.position.z = -D / 2 + flapClear;
    }
    if (rightFrontFlapRef.current) {
      rightFrontFlapRef.current.rotation.x = flapsT * HALF_PI;
      rightFrontFlapRef.current.position.z = D / 2 - flapClear;
    }
    if (rightBackFlapRef.current) {
      rightBackFlapRef.current.rotation.x = -flapsT * HALF_PI;
      rightBackFlapRef.current.position.z = -D / 2 + flapClear;
    }

    // Stage 3: Pitched gable roofs meet cleanly at the top center ridge (0.55–0.80)
    if (roofBackRef.current) {
      roofBackRef.current.rotation.x = -roofT * roofBendAngle;
    }
    if (roofFrontRef.current) {
      roofFrontRef.current.rotation.x = roofT * roofBendAngle;
    }

    // Stage 4: Both die-cut oval handles straighten vertically mating face-to-face (0.80–1.00)
    if (handleBackRef.current) {
      handleBackRef.current.rotation.x = handlesT * roofBendAngle;
      handleBackRef.current.position.z = -roofSlant + T * 0.55 * handlesT;
    }
    if (handleFrontRef.current) {
      handleFrontRef.current.rotation.x = -handlesT * roofBendAngle;
      handleFrontRef.current.position.z = roofSlant - T * 0.55 * handlesT;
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
            <group ref={leftFrontFlapRef} position={[0, 0, D / 2]}>
              {renderPanel('leftFrontFlap')}
            </group>
            <group ref={leftBackFlapRef} position={[0, 0, -D / 2]}>
              {renderPanel('leftBackFlap')}
            </group>
          </group>

          <group ref={rightWallRef} position={[W / 2, 0, 0]}>
            {renderPanel('rightWall')}
            <group ref={rightFrontFlapRef} position={[0, 0, D / 2]}>
              {renderPanel('rightFrontFlap')}
            </group>
            <group ref={rightBackFlapRef} position={[0, 0, -D / 2]}>
              {renderPanel('rightBackFlap')}
            </group>
          </group>

          <group ref={backWallRef} position={[0, 0, -D / 2]}>
            {renderPanel('backWall')}
            <group ref={roofBackRef} position={[0, 0, -hWall]}>
              {renderPanel('roofBack')}
              <group ref={handleBackRef} position={[0, 0, -roofSlant]}>
                {renderPanel('handleBack')}
              </group>
            </group>
          </group>

          <group ref={frontWallRef} position={[0, 0, D / 2]}>
            {renderPanel('frontWall')}
            <group ref={roofFrontRef} position={[0, 0, hWall]}>
              {renderPanel('roofFront')}
              <group ref={handleFrontRef} position={[0, 0, roofSlant]}>
                {renderPanel('handleFront')}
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

export const GABLE_BOX_FORMAT: PackagingFormat = {
  id: 'gable-box',
  name: 'Lonchera con Asa',
  shortName: 'Gable Box',
  shortDescription: 'Caja con techo a dos aguas y asas superiores troqueladas.',
  category: 'Gastronomía',
  defaultDimensions: { width: 160, height: 110, depth: 100, thickness: 0.75 },
  dimensionLimits: {
    width: { min: 100, max: 280, step: 1 },
    height: { min: 80, max: 220, step: 1 },
    depth: { min: 65, max: 180, step: 1 },
    thickness: { min: 0.45, max: 2.0, step: 0.05 },
  },
  computeLayout: computeGableBoxLayout,
  Component: GableBoxMesh,
};
