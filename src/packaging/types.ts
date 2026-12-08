import type { ComponentType } from 'react';
import type * as THREE from 'three';

export type PackagingFormatId =
  | 'tuck-end'
  | 'mailer-box'
  | 'sleeve'
  | 'pizza-square'
  | 'pizza-octagonal'
  | 'wedge-box'
  | 'burger-box'
  | 'sandwich-box'
  | 'coaster-round'
  | 'coaster-square'
  | 'coffee-sleeve'
  | 'gable-box';

export type PresetCategory =
  | 'Retail'
  | 'E-commerce'
  | 'Gastronomía'
  | 'Café & Bar';

export interface PackagingDimensions {
  width: number;     // Ancho W (mm)
  height: number;    // Alto H (mm)
  depth: number;     // Profundidad / Largo D (mm)
  thickness: number; // Grosor del cartón/cartulina T (mm)
}

export interface DimensionRange {
  min: number;
  max: number;
  step: number;
}

export type DimensionLimits = Record<keyof PackagingDimensions, DimensionRange>;

export interface Point2D {
  x: number;
  y: number;
}

export interface PanelRect2D {
  /** Top-left X in global dieline coordinates (mm, origin at boundingBox top-left) */
  x: number;
  /** Top-left Y in global dieline coordinates (mm, +Y downward for SVG) */
  y: number;
  /** Bounding width in mm */
  w: number;
  /** Bounding height in mm */
  h: number;
}

export type PanelArtworkRole =
  | 'hero'
  | 'back'
  | 'sideLeft'
  | 'sideRight'
  | 'top'
  | 'bottom'
  | 'flap'
  | 'glue';

export interface PanelGuideSpec {
  title: string;
  showArrow: boolean;
  /**
   * Rotation in degrees in flat 2D SVG/Canvas space (0, 90, -90, 180)
   * so the label & artwork read upright on the closed 3D packaging.
   */
  rotationDeg?: number;
  /** True for secondary tabs/ears/glue flaps */
  subtle?: boolean;
  fillHex: string;
  accentHex: string;
}

export interface DielinePanelSpec {
  id: string;
  label: string;
  rect: PanelRect2D;
  pivot2D: Point2D;
  /**
   * Optional 2D rotation angle (radians) of this panel's local frame in the flat dieline
   * (+X right, +Y down). Matches Three.js group rotation.y = -frameAngleRad so angled
   * hinges (45° octagons, triangle sides, hypotenuses) map 1:1 between 3D, UVs, and SVG.
   */
  frameAngleRad?: number;
  contourLocal: Point2D[];
  /** Optional interior die-cut holes (e.g. oval handle cutouts on gable boxes) */
  holesLocal?: Point2D[][];
  cutPolylinesLocal: Point2D[][];
  creaseLinesLocal: Array<[Point2D, Point2D]>;
  guide: PanelGuideSpec;
  artworkRole: PanelArtworkRole;
}

export interface DielineBoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface InfoPanelRect {
  x: number;
  y: number;
  w: number;
  h: number;
  align: 'left' | 'right';
}

export interface DielineLayout {
  formatId: PackagingFormatId;
  formatTitle: string;
  input: PackagingDimensions;
  boundingBox: DielineBoundingBox;
  /** Guaranteed empty zone inside boundingBox for SVG <g id="info-panel"> */
  infoRect: InfoPanelRect;
  panels: Record<string, DielinePanelSpec>;
  panelList: DielinePanelSpec[];
}

export interface PackagingMaterialProps {
  boardMaterials: THREE.Material[];
  cutLineMaterial: THREE.LineBasicMaterial;
  creaseLineMaterial: THREE.LineDashedMaterial;
}

export interface PackagingFormatComponentProps {
  dimensions: PackagingDimensions;
  foldProgress: number;
  materialProps: PackagingMaterialProps;
  artworkTexture: THREE.Texture | null;
  showDimensionGuides: boolean;
  isLightBg: boolean;
}

export interface PackagingFormat {
  id: PackagingFormatId;
  name: string;
  shortName: string;
  shortDescription: string;
  category: string;
  defaultDimensions: PackagingDimensions;
  dimensionLimits: DimensionLimits;
  computeLayout: (dimensions: PackagingDimensions) => DielineLayout;
  Component: ComponentType<PackagingFormatComponentProps>;
}
