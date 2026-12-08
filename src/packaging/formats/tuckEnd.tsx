import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  computeFoldAngles,
  computeTuckBoxLayout,
  type TuckPanelId,
} from '../../geometry/tuckBoxLayout';
import type {
  DielineLayout,
  DielinePanelSpec,
  PackagingDimensions,
  PackagingFormat,
  PackagingFormatComponentProps,
  PanelArtworkRole,
  PanelGuideSpec,
} from '../types';
import {
  ArticulatedPanel,
  BaseDimensionGuides,
  buildAllPanelGeometries,
  disposeAllPanelGeometries,
  groundAndCenterAssembly,
  MM_TO_UNITS,
  updateDielineGuideLineOpacity,
} from '../sharedGeometry';

const TUCK_PANEL_GUIDE: Record<TuckPanelId, PanelGuideSpec> = {
  front: {
    title: 'FRENTE',
    showArrow: true,
    fillHex: '#dbeafe',
    accentHex: '#1d4ed8',
  },
  back: {
    title: 'DORSO',
    showArrow: true,
    fillHex: '#e0e7ff',
    accentHex: '#4338ca',
  },
  right: {
    title: 'LATERAL IZQ',
    showArrow: true,
    fillHex: '#dcfce7',
    accentHex: '#15803d',
  },
  left: {
    title: 'LATERAL DER',
    showArrow: true,
    fillHex: '#fef3c7',
    accentHex: '#b45309',
  },
  topLid: {
    title: 'TAPA SUP',
    showArrow: true,
    rotationDeg: 180,
    fillHex: '#fce7f3',
    accentHex: '#be185d',
  },
  bottomLid: {
    title: 'BASE',
    showArrow: true,
    fillHex: '#f1f5f9',
    accentHex: '#475569',
  },
  glueFlap: {
    title: 'PEGADO',
    showArrow: false,
    subtle: true,
    fillHex: '#e2e8f0',
    accentHex: '#64748b',
  },
  topTuck: {
    title: 'LENGÜETA',
    showArrow: false,
    subtle: true,
    rotationDeg: 180,
    fillHex: '#fdf2f8',
    accentHex: '#db2777',
  },
  bottomTuck: {
    title: 'LENGÜETA',
    showArrow: false,
    subtle: true,
    fillHex: '#f8fafc',
    accentHex: '#64748b',
  },
  topDustLeft: {
    title: 'ALETA',
    showArrow: false,
    subtle: true,
    fillHex: '#fef9c3',
    accentHex: '#a16207',
  },
  topDustRight: {
    title: 'ALETA',
    showArrow: false,
    subtle: true,
    fillHex: '#ecfdf5',
    accentHex: '#047857',
  },
  bottomDustLeft: {
    title: 'ALETA',
    showArrow: false,
    subtle: true,
    fillHex: '#fef9c3',
    accentHex: '#a16207',
  },
  bottomDustRight: {
    title: 'ALETA',
    showArrow: false,
    subtle: true,
    fillHex: '#ecfdf5',
    accentHex: '#047857',
  },
};

const TUCK_ARTWORK_ROLE: Record<TuckPanelId, PanelArtworkRole> = {
  front: 'hero',
  back: 'back',
  right: 'sideLeft',
  left: 'sideRight',
  topLid: 'top',
  bottomLid: 'bottom',
  glueFlap: 'glue',
  topTuck: 'flap',
  bottomTuck: 'flap',
  topDustLeft: 'flap',
  topDustRight: 'flap',
  bottomDustLeft: 'flap',
  bottomDustRight: 'flap',
};

/**
 * Adapts the exact existing Tuck End mathematical layout to the unified DielineLayout interface
 * without changing a single millimeter of its geometry or boundingBox.
 */
export function computeUnifiedTuckEndLayout(
  dimensions: PackagingDimensions
): DielineLayout {
  const raw = computeTuckBoxLayout(dimensions);
  const panels: Record<string, DielinePanelSpec> = {};

  for (const p of raw.panelList) {
    panels[p.id] = {
      id: p.id,
      label: p.label,
      rect: p.rect,
      pivot2D: p.pivot2D,
      contourLocal: p.contourLocal,
      cutPolylinesLocal: p.cutPolylinesLocal,
      creaseLinesLocal: p.creaseLinesLocal,
      guide: TUCK_PANEL_GUIDE[p.id],
      artworkRole: TUCK_ARTWORK_ROLE[p.id],
    };
  }

  const frontRect = raw.panels.front.rect;
  return {
    formatId: 'tuck-end',
    formatTitle: 'Troquel Tuck End',
    input: raw.input,
    boundingBox: raw.boundingBox,
    infoRect: {
      x: frontRect.x,
      y: 0,
      w: frontRect.w,
      h: frontRect.y,
      align: 'right',
    },
    panels,
    panelList: Object.values(panels),
  };
}

function TuckEndMesh({
  dimensions,
  foldProgress,
  materialProps,
  showDimensionGuides,
  isLightBg,
}: PackagingFormatComponentProps) {
  const layout = useMemo(
    () => computeUnifiedTuckEndLayout(dimensions),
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

  useEffect(() => {
    return () => disposeAllPanelGeometries(panelGeometries);
  }, [panelGeometries]);

  const positionWrapperRef = useRef<THREE.Group>(null);
  const standPitchRef = useRef<THREE.Group>(null);

  const leftHingeRef = useRef<THREE.Group>(null);
  const glueHingeRef = useRef<THREE.Group>(null);
  const topDustLeftRef = useRef<THREE.Group>(null);
  const bottomDustLeftRef = useRef<THREE.Group>(null);

  const rightHingeRef = useRef<THREE.Group>(null);
  const frontHingeRef = useRef<THREE.Group>(null);
  const topDustRightRef = useRef<THREE.Group>(null);
  const bottomDustRightRef = useRef<THREE.Group>(null);

  const topLidRef = useRef<THREE.Group>(null);
  const topTuckRef = useRef<THREE.Group>(null);
  const bottomLidRef = useRef<THREE.Group>(null);
  const bottomTuckRef = useRef<THREE.Group>(null);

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
    const angles = computeFoldAngles(p);

    if (standPitchRef.current) {
      standPitchRef.current.rotation.x = angles.standPitch;
    }

    if (leftHingeRef.current) leftHingeRef.current.rotation.z = angles.left;
    if (glueHingeRef.current) {
      glueHingeRef.current.rotation.z = angles.glueFlap;
      glueHingeRef.current.position.x = -D + T * 1.15 * angles.wallProgress;
    }
    if (rightHingeRef.current) rightHingeRef.current.rotation.z = angles.right;
    if (frontHingeRef.current) frontHingeRef.current.rotation.z = angles.front;

    const dustClearance = T * 1.15 * angles.dustProgress;
    if (topDustLeftRef.current) {
      topDustLeftRef.current.rotation.x = angles.topDust;
      topDustLeftRef.current.position.z = -H / 2 + dustClearance;
    }
    if (bottomDustLeftRef.current) {
      bottomDustLeftRef.current.rotation.x = angles.bottomDust;
      bottomDustLeftRef.current.position.z = H / 2 - dustClearance;
    }
    if (topDustRightRef.current) {
      topDustRightRef.current.rotation.x = angles.topDust;
      topDustRightRef.current.position.z = -H / 2 + dustClearance;
    }
    if (bottomDustRightRef.current) {
      bottomDustRightRef.current.rotation.x = angles.bottomDust;
      bottomDustRightRef.current.position.z = H / 2 - dustClearance;
    }

    if (topLidRef.current) topLidRef.current.rotation.x = angles.topLid;
    if (bottomLidRef.current) bottomLidRef.current.rotation.x = angles.bottomLid;

    const tuckClearance = T * 1.25 * angles.tuckProgress;
    if (topTuckRef.current) {
      topTuckRef.current.rotation.x = angles.topTuck;
      topTuckRef.current.position.z = -D + tuckClearance;
    }
    if (bottomTuckRef.current) {
      bottomTuckRef.current.rotation.x = angles.bottomTuck;
      bottomTuckRef.current.position.z = D - tuckClearance;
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
        <group ref={standPitchRef}>
          {renderPanel('back')}

          <group ref={leftHingeRef} position={[-W / 2, 0, 0]}>
            {renderPanel('left')}
            <group ref={glueHingeRef} position={[-D, 0, 0]}>
              {renderPanel('glueFlap')}
            </group>
            <group ref={topDustLeftRef} position={[0, 0, -H / 2]}>
              {renderPanel('topDustLeft')}
            </group>
            <group ref={bottomDustLeftRef} position={[0, 0, H / 2]}>
              {renderPanel('bottomDustLeft')}
            </group>
          </group>

          <group ref={rightHingeRef} position={[W / 2, 0, 0]}>
            {renderPanel('right')}
            <group ref={frontHingeRef} position={[D, 0, 0]}>
              {renderPanel('front')}
            </group>
            <group ref={topDustRightRef} position={[0, 0, -H / 2]}>
              {renderPanel('topDustRight')}
            </group>
            <group ref={bottomDustRightRef} position={[0, 0, H / 2]}>
              {renderPanel('bottomDustRight')}
            </group>
          </group>

          <group ref={topLidRef} position={[0, 0, -H / 2]}>
            {renderPanel('topLid')}
            <group ref={topTuckRef} position={[0, 0, -D]}>
              {renderPanel('topTuck')}
            </group>
          </group>

          <group ref={bottomLidRef} position={[0, 0, H / 2]}>
            {renderPanel('bottomLid')}
            <group ref={bottomTuckRef} position={[0, 0, D]}>
              {renderPanel('bottomTuck')}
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

export const TUCK_END_FORMAT: PackagingFormat = {
  id: 'tuck-end',
  name: 'Estuche Clásico',
  shortName: 'Tuck End',
  shortDescription: 'Caja vertical con solapas superiores e inferiores encastrables.',
  category: 'Retail',
  defaultDimensions: { width: 55, height: 130, depth: 55, thickness: 0.6 },
  dimensionLimits: {
    width: { min: 30, max: 350, step: 1 },
    height: { min: 40, max: 420, step: 1 },
    depth: { min: 25, max: 300, step: 1 },
    thickness: { min: 0.3, max: 2.5, step: 0.05 },
  },
  computeLayout: computeUnifiedTuckEndLayout,
  Component: TuckEndMesh,
};
