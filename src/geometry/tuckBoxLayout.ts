export interface TuckBoxInput {
  width: number;     // W (mm)
  height: number;    // H (mm)
  depth: number;     // D (mm)
  thickness: number; // T (mm)
}

export interface Point2D {
  x: number;
  y: number;
}

export type TuckPanelId =
  | 'back'
  | 'left'
  | 'right'
  | 'front'
  | 'glueFlap'
  | 'topLid'
  | 'topTuck'
  | 'topDustLeft'
  | 'topDustRight'
  | 'bottomLid'
  | 'bottomTuck'
  | 'bottomDustLeft'
  | 'bottomDustRight';

export interface PanelRect2D {
  /** Top-left X in global dieline coordinates (mm, origin at boundingBox top-left) */
  x: number;
  /** Top-left Y in global dieline coordinates (mm, +Y downward for SVG compatibility) */
  y: number;
  /** Bounding width of panel in mm */
  w: number;
  /** Bounding height of panel in mm */
  h: number;
}

export interface PanelLayoutSpec {
  id: TuckPanelId;
  label: string;
  /** 2D bounding rectangle in global dieline space (mm) */
  rect: PanelRect2D;
  /** Hinge / pivot point in global dieline coordinates (mm) */
  pivot2D: Point2D;
  /**
   * Closed 2D polygon contour in panel-local coordinates (mm relative to pivot2D).
   * +X = right, +Y = down (+Z in flat 3D XZ plane).
   * Ordered clockwise in screen/SVG coordinates (X right, Y down).
   */
  contourLocal: Point2D[];
  /**
   * Subset of contour segments that are outer cut lines (excluding crease hinges),
   * as polylines in panel-local coordinates (mm relative to pivot2D).
   */
  cutPolylinesLocal: Point2D[][];
  /**
   * Crease / fold line segment(s) in panel-local coordinates (mm relative to pivot2D).
   */
  creaseLinesLocal: Array<[Point2D, Point2D]>;
}

export interface DielineBoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface TuckBoxLayout {
  input: TuckBoxInput;
  derived: {
    glueWidth: number;
    tuckLength: number;
    dustLength: number;
    tuckInset: number;
  };
  boundingBox: DielineBoundingBox;
  /** Center of the flat dieline in coordinates relative to `back` panel center */
  flatCenterOffsetFromBack: Point2D;
  panels: Record<TuckPanelId, PanelLayoutSpec>;
  panelList: PanelLayoutSpec[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * Generates points along a quarter-circle arc for rounded tuck-flap corners.
 */
function sampleArc(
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

/**
 * Pure mathematical layout engine for a Straight Tuck End (STE) folding carton.
 *
 * Unfolded 2D dieline layout (exterior facing viewer, +X right, +Y down):
 *
 *                                  [  topTuck  ]
 *                                  [   topLid  ]
 *                    [topDustL]    [           ]   [topDustR]
 *          [glueFlap][  left  ]    [   back    ]   [  right ] [   front   ]
 *                    [botDustL]    [           ]   [botDustR]
 *                                  [ bottomLid ]
 *                                  [bottomTuck ]
 *
 * All coordinates are in millimeters (mm).
 */
export function computeTuckBoxLayout(input: TuckBoxInput): TuckBoxLayout {
  const W = Math.max(20, input.width);
  const H = Math.max(20, input.height);
  const D = Math.max(20, input.depth);
  const T = Math.max(0.2, input.thickness);

  // Realistic structural ratios for fine folding carton
  const glueWidth = clamp(Math.min(D * 0.34, 18), 10, 22);
  const glueBevel = clamp(Math.min(H * 0.08, 6), 2.5, 7);

  const tuckLength = clamp(Math.min(D * 0.36, 20), 11, 24);
  const tuckInset = clamp(Math.max(0.8, T * 0.8), 0.8, 2.2);
  const tuckRadius = clamp(Math.min(tuckLength * 0.48, (W - 2 * tuckInset) * 0.2, 8), 2, 8);

  // Dust flaps must never collide in the middle when both fold 90° inward (<= 0.45 * W)
  const dustLength = clamp(Math.min(W * 0.44, D * 0.65), 10, W * 0.45);
  const dustShoulder = clamp(Math.min(D * 0.14, 5), 1.5, 6);
  const dustOuterInset = clamp(Math.min(D * 0.22, 10), 2.5, 11);

  // Global 2D dieline coordinates (origin (0, 0) at top-left of total bounding box)
  const topExtension = D + tuckLength;
  const bottomExtension = D + tuckLength;

  const xGlue = 0;
  const xLeft = glueWidth;
  const xBack = glueWidth + D;
  const xRight = xBack + W;
  const xFront = xRight + D;
  const totalWidth = xFront + W;

  const yTopBody = topExtension;
  const yBotBody = yTopBody + H;
  const totalHeight = yBotBody + bottomExtension;

  const boundingBox: DielineBoundingBox = {
    minX: 0,
    minY: 0,
    maxX: totalWidth,
    maxY: totalHeight,
    width: totalWidth,
    height: totalHeight,
  };

  // Back center in global dieline coordinates
  const backCenterX = xBack + W / 2;
  const backCenterY = yTopBody + H / 2;

  const flatCenterOffsetFromBack: Point2D = {
    x: totalWidth / 2 - backCenterX,
    y: totalHeight / 2 - backCenterY,
  };

  // --- 1. BACK PANEL (central anchor, pivot at its center) ---
  const backPanel: PanelLayoutSpec = {
    id: 'back',
    label: 'Trasera (Ancla)',
    rect: { x: xBack, y: yTopBody, w: W, h: H },
    pivot2D: { x: backCenterX, y: backCenterY },
    contourLocal: [
      { x: -W / 2, y: -H / 2 },
      { x: W / 2, y: -H / 2 },
      { x: W / 2, y: H / 2 },
      { x: -W / 2, y: H / 2 },
    ],
    cutPolylinesLocal: [], // All 4 edges of back are hinges!
    creaseLinesLocal: [
      [{ x: -W / 2, y: -H / 2 }, { x: W / 2, y: -H / 2 }], // topLid hinge
      [{ x: -W / 2, y: H / 2 }, { x: W / 2, y: H / 2 }],   // bottomLid hinge
      [{ x: -W / 2, y: -H / 2 }, { x: -W / 2, y: H / 2 }], // left hinge
      [{ x: W / 2, y: -H / 2 }, { x: W / 2, y: H / 2 }],   // right hinge
    ],
  };

  // --- 2. LEFT WALL (pivot on its right edge at xLeft + D = xBack, center Y) ---
  const leftPanel: PanelLayoutSpec = {
    id: 'left',
    label: 'Lateral Izquierdo',
    rect: { x: xLeft, y: yTopBody, w: D, h: H },
    pivot2D: { x: xBack, y: backCenterY },
    contourLocal: [
      { x: -D, y: -H / 2 },
      { x: 0, y: -H / 2 },
      { x: 0, y: H / 2 },
      { x: -D, y: H / 2 },
    ],
    cutPolylinesLocal: [], // Hinged on all 4 edges (back, glueFlap, topDustLeft, bottomDustLeft)
    creaseLinesLocal: [
      [{ x: -D, y: -H / 2 }, { x: -D, y: H / 2 }], // glueFlap hinge
      [{ x: -D, y: -H / 2 }, { x: 0, y: -H / 2 }], // topDustLeft hinge
      [{ x: -D, y: H / 2 }, { x: 0, y: H / 2 }],   // bottomDustLeft hinge
    ],
  };

  // --- 3. GLUE FLAP (pivot on its right edge at xLeft, center Y; beveled outer corners) ---
  const glueContour: Point2D[] = [
    { x: -glueWidth, y: -H / 2 + glueBevel },
    { x: 0, y: -H / 2 },
    { x: 0, y: H / 2 },
    { x: -glueWidth, y: H / 2 - glueBevel },
  ];
  const glueFlapPanel: PanelLayoutSpec = {
    id: 'glueFlap',
    label: 'Pestaña de Pegado',
    rect: { x: xGlue, y: yTopBody, w: glueWidth, h: H },
    pivot2D: { x: xLeft, y: backCenterY },
    contourLocal: glueContour,
    cutPolylinesLocal: [
      [
        { x: 0, y: -H / 2 },
        { x: -glueWidth, y: -H / 2 + glueBevel },
        { x: -glueWidth, y: H / 2 - glueBevel },
        { x: 0, y: H / 2 },
      ],
    ],
    creaseLinesLocal: [],
  };

  // --- 4. RIGHT WALL (pivot on its left edge at xRight, center Y) ---
  const rightPanel: PanelLayoutSpec = {
    id: 'right',
    label: 'Lateral Derecho',
    rect: { x: xRight, y: yTopBody, w: D, h: H },
    pivot2D: { x: xRight, y: backCenterY },
    contourLocal: [
      { x: 0, y: -H / 2 },
      { x: D, y: -H / 2 },
      { x: D, y: H / 2 },
      { x: 0, y: H / 2 },
    ],
    cutPolylinesLocal: [], // Hinged on all 4 edges (back, front, topDustRight, bottomDustRight)
    creaseLinesLocal: [
      [{ x: D, y: -H / 2 }, { x: D, y: H / 2 }], // front hinge
      [{ x: 0, y: -H / 2 }, { x: D, y: -H / 2 }], // topDustRight hinge
      [{ x: 0, y: H / 2 }, { x: D, y: H / 2 }],   // bottomDustRight hinge
    ],
  };

  // --- 5. FRONT WALL (pivot on its left edge at xFront, center Y) ---
  const frontPanel: PanelLayoutSpec = {
    id: 'front',
    label: 'Cara Frontal',
    rect: { x: xFront, y: yTopBody, w: W, h: H },
    pivot2D: { x: xFront, y: backCenterY },
    contourLocal: [
      { x: 0, y: -H / 2 },
      { x: W, y: -H / 2 },
      { x: W, y: H / 2 },
      { x: 0, y: H / 2 },
    ],
    cutPolylinesLocal: [
      [
        { x: 0, y: -H / 2 },
        { x: W, y: -H / 2 },
        { x: W, y: H / 2 },
        { x: 0, y: H / 2 },
      ],
    ],
    creaseLinesLocal: [],
  };

  // --- 6. TOP LID (attached to back top edge; pivot at (backCenterX, yTopBody)) ---
  const topLidPanel: PanelLayoutSpec = {
    id: 'topLid',
    label: 'Tapa Superior',
    rect: { x: xBack, y: yTopBody - D, w: W, h: D },
    pivot2D: { x: backCenterX, y: yTopBody },
    contourLocal: [
      { x: -W / 2, y: -D },
      { x: W / 2, y: -D },
      { x: W / 2, y: 0 },
      { x: -W / 2, y: 0 },
    ],
    cutPolylinesLocal: [
      [{ x: -W / 2, y: 0 }, { x: -W / 2, y: -D }],
      [{ x: W / 2, y: 0 }, { x: W / 2, y: -D }],
    ],
    creaseLinesLocal: [
      [{ x: -W / 2 + tuckInset, y: -D }, { x: W / 2 - tuckInset, y: -D }], // topTuck hinge
    ],
  };

  // --- 7. TOP TUCK (rounded corners; pivot at (backCenterX, yTopBody - D)) ---
  const halfTuckW = W / 2 - tuckInset;
  const topLeftArc = sampleArc(
    -halfTuckW + tuckRadius,
    -tuckLength + tuckRadius,
    tuckRadius,
    Math.PI,
    Math.PI * 1.5,
    6
  );
  const topRightArc = sampleArc(
    halfTuckW - tuckRadius,
    -tuckLength + tuckRadius,
    tuckRadius,
    -Math.PI / 2,
    0,
    6
  );
  const topTuckContour: Point2D[] = [
    { x: -halfTuckW, y: 0 },
    ...topLeftArc,
    ...topRightArc,
    { x: halfTuckW, y: 0 },
  ];
  const topTuckPanel: PanelLayoutSpec = {
    id: 'topTuck',
    label: 'Lengüeta Superior',
    rect: {
      x: xBack + tuckInset,
      y: yTopBody - D - tuckLength,
      w: W - 2 * tuckInset,
      h: tuckLength,
    },
    pivot2D: { x: backCenterX, y: yTopBody - D },
    contourLocal: topTuckContour,
    cutPolylinesLocal: [topTuckContour],
    creaseLinesLocal: [],
  };

  // --- 8. BOTTOM LID (attached to back bottom edge; pivot at (backCenterX, yBotBody)) ---
  const bottomLidPanel: PanelLayoutSpec = {
    id: 'bottomLid',
    label: 'Tapa Inferior',
    rect: { x: xBack, y: yBotBody, w: W, h: D },
    pivot2D: { x: backCenterX, y: yBotBody },
    contourLocal: [
      { x: -W / 2, y: 0 },
      { x: W / 2, y: 0 },
      { x: W / 2, y: D },
      { x: -W / 2, y: D },
    ],
    cutPolylinesLocal: [
      [{ x: -W / 2, y: 0 }, { x: -W / 2, y: D }],
      [{ x: W / 2, y: 0 }, { x: W / 2, y: D }],
    ],
    creaseLinesLocal: [
      [{ x: -W / 2 + tuckInset, y: D }, { x: W / 2 - tuckInset, y: D }], // bottomTuck hinge
    ],
  };

  // --- 9. BOTTOM TUCK (rounded corners; pivot at (backCenterX, yBotBody + D)) ---
  const botRightArc = sampleArc(
    halfTuckW - tuckRadius,
    tuckLength - tuckRadius,
    tuckRadius,
    0,
    Math.PI / 2,
    6
  );
  const botLeftArc = sampleArc(
    -halfTuckW + tuckRadius,
    tuckLength - tuckRadius,
    tuckRadius,
    Math.PI / 2,
    Math.PI,
    6
  );
  const bottomTuckContour: Point2D[] = [
    { x: halfTuckW, y: 0 },
    ...botRightArc,
    ...botLeftArc,
    { x: -halfTuckW, y: 0 },
  ];
  const bottomTuckPanel: PanelLayoutSpec = {
    id: 'bottomTuck',
    label: 'Lengüeta Inferior',
    rect: {
      x: xBack + tuckInset,
      y: yBotBody + D,
      w: W - 2 * tuckInset,
      h: tuckLength,
    },
    pivot2D: { x: backCenterX, y: yBotBody + D },
    contourLocal: bottomTuckContour,
    cutPolylinesLocal: [bottomTuckContour],
    creaseLinesLocal: [],
  };

  // --- 10. TOP DUST LEFT (child of left; pivot at (xBack, yTopBody) in global, (0, -H/2) in left) ---
  // In left local X, panel spans [-D, 0]; shoulder tapers cleanly near back & front edges
  const topDustLeftContour: Point2D[] = [
    { x: -D + 0.6, y: 0 },
    { x: -D + dustOuterInset, y: -dustLength },
    { x: -dustShoulder, y: -dustLength },
    { x: -0.6, y: -dustLength * 0.3 },
    { x: -0.6, y: 0 },
  ];
  const topDustLeftPanel: PanelLayoutSpec = {
    id: 'topDustLeft',
    label: 'Aleta Guardapolvo Sup. Izq.',
    rect: { x: xLeft, y: yTopBody - dustLength, w: D, h: dustLength },
    pivot2D: { x: xBack, y: yTopBody },
    contourLocal: topDustLeftContour,
    cutPolylinesLocal: [topDustLeftContour],
    creaseLinesLocal: [],
  };

  // --- 11. BOTTOM DUST LEFT (mirror vertically of topDustLeft) ---
  const bottomDustLeftContour: Point2D[] = [
    { x: -0.6, y: 0 },
    { x: -0.6, y: dustLength * 0.3 },
    { x: -dustShoulder, y: dustLength },
    { x: -D + dustOuterInset, y: dustLength },
    { x: -D + 0.6, y: 0 },
  ];
  const bottomDustLeftPanel: PanelLayoutSpec = {
    id: 'bottomDustLeft',
    label: 'Aleta Guardapolvo Inf. Izq.',
    rect: { x: xLeft, y: yBotBody, w: D, h: dustLength },
    pivot2D: { x: xBack, y: yBotBody },
    contourLocal: bottomDustLeftContour,
    cutPolylinesLocal: [bottomDustLeftContour],
    creaseLinesLocal: [],
  };

  // --- 12. TOP DUST RIGHT (child of right; pivot at (xRight, yTopBody), spans [0, D]) ---
  const topDustRightContour: Point2D[] = [
    { x: 0.6, y: 0 },
    { x: 0.6, y: -dustLength * 0.3 },
    { x: dustShoulder, y: -dustLength },
    { x: D - dustOuterInset, y: -dustLength },
    { x: D - 0.6, y: 0 },
  ];
  const topDustRightPanel: PanelLayoutSpec = {
    id: 'topDustRight',
    label: 'Aleta Guardapolvo Sup. Der.',
    rect: { x: xRight, y: yTopBody - dustLength, w: D, h: dustLength },
    pivot2D: { x: xRight, y: yTopBody },
    contourLocal: topDustRightContour,
    cutPolylinesLocal: [topDustRightContour],
    creaseLinesLocal: [],
  };

  // --- 13. BOTTOM DUST RIGHT (mirror vertically of topDustRight) ---
  const bottomDustRightContour: Point2D[] = [
    { x: D - 0.6, y: 0 },
    { x: D - dustOuterInset, y: dustLength },
    { x: dustShoulder, y: dustLength },
    { x: 0.6, y: dustLength * 0.3 },
    { x: 0.6, y: 0 },
  ];
  const bottomDustRightPanel: PanelLayoutSpec = {
    id: 'bottomDustRight',
    label: 'Aleta Guardapolvo Inf. Der.',
    rect: { x: xRight, y: yBotBody, w: D, h: dustLength },
    pivot2D: { x: xRight, y: yBotBody },
    contourLocal: bottomDustRightContour,
    cutPolylinesLocal: [bottomDustRightContour],
    creaseLinesLocal: [],
  };

  const panels: Record<TuckPanelId, PanelLayoutSpec> = {
    back: backPanel,
    left: leftPanel,
    right: rightPanel,
    front: frontPanel,
    glueFlap: glueFlapPanel,
    topLid: topLidPanel,
    topTuck: topTuckPanel,
    topDustLeft: topDustLeftPanel,
    topDustRight: topDustRightPanel,
    bottomLid: bottomLidPanel,
    bottomTuck: bottomTuckPanel,
    bottomDustLeft: bottomDustLeftPanel,
    bottomDustRight: bottomDustRightPanel,
  };

  return {
    input: { width: W, height: H, depth: D, thickness: T },
    derived: {
      glueWidth,
      tuckLength,
      dustLength,
      tuckInset,
    },
    boundingBox,
    flatCenterOffsetFromBack,
    panels,
    panelList: Object.values(panels),
  };
}

/**
 * Smoothstep utility in [0, 1] for organic hinge easing.
 */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export interface FoldAngles {
  left: number;       // +Z rotation (0 -> +PI/2)
  glueFlap: number;   // +Z rotation (0 -> +PI/2)
  right: number;      // +Z rotation (0 -> -PI/2)
  front: number;      // +Z rotation (0 -> -PI/2)
  topDust: number;    // +X rotation (0 -> -PI/2)
  bottomDust: number; // +X rotation (0 -> +PI/2)
  topLid: number;     // +X rotation (0 -> -PI/2)
  bottomLid: number;  // +X rotation (0 -> +PI/2)
  topTuck: number;    // +X rotation (0 -> -PI/2)
  bottomTuck: number; // +X rotation (0 -> +PI/2)
  /** Normalized stage progress for micro-clearances */
  wallProgress: number;
  dustProgress: number;
  lidProgress: number;
  tuckProgress: number;
  /** Root pitch angle so flat dieline stands smoothly upright when closed (0 -> +PI/2) */
  standPitch: number;
}

/**
 * Computes exact sequential folding choreography from foldProgress in [0, 1]:
 *   0.00 -> 0.45: Main walls (left, right, front, glueFlap) fold 90° into tubular body
 *   0.45 -> 0.70: 4 dust flaps fold 90° inward
 *   0.70 -> 0.90: Top & bottom lids close 90°
 *   0.90 -> 1.00: Top & bottom tuck tongues slide 90° inside the box
 */
export function computeFoldAngles(foldProgress: number): FoldAngles {
  const p = clamp(foldProgress, 0, 1);
  const HALF_PI = Math.PI / 2;

  // Stage 1: Main walls (0.00 -> 0.45)
  // Tiny lead on glueFlap so it clears front cleanly right as the tube closes
  const leftT = smoothstep(0.0, 0.42, p);
  const glueT = smoothstep(0.0, 0.38, p);
  const rightT = smoothstep(0.0, 0.42, p);
  const frontT = smoothstep(0.04, 0.45, p);
  const wallProgress = smoothstep(0.0, 0.45, p);

  // Stage 2: Dust flaps (0.45 -> 0.70)
  const dustProgress = smoothstep(0.45, 0.70, p);

  // Stage 3: Top & bottom lids (0.70 -> 0.90)
  const lidProgress = smoothstep(0.70, 0.90, p);

  // Stage 4: Tuck tongues (0.90 -> 1.00)
  const tuckProgress = smoothstep(0.90, 1.00, p);

  // Smooth stand-up pitch so at 0 it's flat on floor and at 1 it stands upright on bottomLid
  const standPitch = smoothstep(0.08, 0.92, p) * HALF_PI;

  return {
    left: leftT * HALF_PI,
    glueFlap: glueT * HALF_PI,
    right: -rightT * HALF_PI,
    front: -frontT * HALF_PI,
    topDust: -dustProgress * HALF_PI,
    bottomDust: dustProgress * HALF_PI,
    topLid: -lidProgress * HALF_PI,
    bottomLid: lidProgress * HALF_PI,
    topTuck: -tuckProgress * HALF_PI,
    bottomTuck: tuckProgress * HALF_PI,
    wallProgress,
    dustProgress,
    lidProgress,
    tuckProgress,
    standPitch,
  };
}
