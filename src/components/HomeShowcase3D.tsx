import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getPackagingFormat } from '../packaging/registry';
import type {
  PackagingDimensions,
  PackagingFormatId,
  PackagingMaterialProps,
} from '../packaging/types';
import { getCardboardTextures } from '../scene/textures';
import { usePackagingStore } from '../store/usePackagingStore';

interface ShowcasePiece {
  key: string;
  formatId: PackagingFormatId;
  dimensions: PackagingDimensions;
  position: [number, number, number];
  rotationY: number;
  /** Direction vector used to glide the piece gracefully aside during Home -> Studio transition */
  exitOffset: [number, number, number];
}

/**
 * Curated 7-piece architectural all-white packaging lineup at true relative millimeter scale.
 * Each piece uses its real registered parametric format component folded to 100% and resting on y = 0.
 */
const SHOWCASE_COLLECTION: ShowcasePiece[] = [
  {
    key: 'tuck-tall',
    formatId: 'tuck-end',
    dimensions: { width: 64, height: 168, depth: 56, thickness: 0.6 },
    position: [-4.1, 0, 0.18],
    rotationY: 0.28,
    exitOffset: [-3.2, 0, 1.4],
  },
  {
    key: 'burger-clamshell',
    formatId: 'burger-box',
    dimensions: { width: 112, height: 92, depth: 112, thickness: 0.85 },
    position: [-2.75, 0, -0.22],
    rotationY: 0.16,
    exitOffset: [-2.2, 0, 1.1],
  },
  {
    key: 'mailer-center',
    formatId: 'mailer-box',
    dimensions: { width: 205, height: 68, depth: 148, thickness: 1.5 },
    position: [-0.78, 0, 0.14],
    rotationY: -0.07,
    exitOffset: [-1.4, 0, 1.8],
  },
  {
    key: 'coaster-front',
    formatId: 'coaster-round',
    dimensions: { width: 92, height: 2.4, depth: 92, thickness: 2.4 },
    position: [-1.45, 0, -1.3],
    rotationY: 0.2,
    exitOffset: [-1.8, -0.4, -1.2],
  },
  {
    key: 'gable-bakery',
    formatId: 'gable-box',
    dimensions: { width: 146, height: 124, depth: 92, thickness: 0.75 },
    position: [1.28, 0, 0.08],
    rotationY: -0.22,
    exitOffset: [1.6, 0, 1.4],
  },
  {
    key: 'coffee-cone',
    formatId: 'coffee-sleeve',
    dimensions: { width: 82, height: 70, depth: 68, thickness: 0.75 },
    position: [2.55, 0, -0.46],
    rotationY: -0.1,
    exitOffset: [2.4, 0, 1.0],
  },
  {
    key: 'wedge-slice',
    formatId: 'wedge-box',
    dimensions: { width: 132, height: 50, depth: 175, thickness: 0.9 },
    position: [3.82, 0, 0.18],
    rotationY: -0.36,
    exitOffset: [3.4, 0, 1.4],
  },
];

/**
 * Minimalist gallery-white sculptural 3D collection for the Home screen.
 * Unmounted cleanly when appScreen === 'studio' so it costs zero GPU resources in the editor.
 */
export function HomeShowcase3D() {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const transitionDirection = usePackagingStore((s) => s.transitionDirection);

  // Monochromatic matte fine white cardboard materials shared across all 7 sculptures
  const whiteGalleryMaterials = useMemo<PackagingMaterialProps>(() => {
    const texSet = getCardboardTextures('white-cardboard');

    const exteriorMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: texSet.exterior.map,
      bumpMap: texSet.exterior.bumpMap,
      bumpScale: 0.0018,
      roughnessMap: texSet.exterior.roughnessMap,
      roughness: 0.88,
      metalness: 0,
      envMapIntensity: 0.42,
      transparent: false,
      opacity: 1,
    });

    const interiorMat = new THREE.MeshStandardMaterial({
      color: '#f5f4f0',
      map: texSet.exterior.map,
      bumpMap: texSet.exterior.bumpMap,
      bumpScale: 0.002,
      roughnessMap: texSet.exterior.roughnessMap,
      roughness: 0.93,
      metalness: 0,
      envMapIntensity: 0.28,
      transparent: false,
      opacity: 1,
    });

    const edgeMat = new THREE.MeshStandardMaterial({
      color: '#eae8e2',
      roughness: 0.95,
      metalness: 0,
      envMapIntensity: 0.24,
      transparent: false,
      opacity: 1,
    });

    const cutLineMaterial = new THREE.LineBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0,
      visible: false,
      depthWrite: false,
    });

    const creaseLineMaterial = new THREE.LineDashedMaterial({
      color: '#94a3b8',
      dashSize: 0.04,
      gapSize: 0.03,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      visible: false,
    });

    return {
      boardMaterials: [exteriorMat, interiorMat, edgeMat],
      cutLineMaterial,
      creaseLineMaterial,
    };
  }, []);

  useEffect(() => {
    return () => {
      whiteGalleryMaterials.boardMaterials.forEach((m) => m.dispose());
      whiteGalleryMaterials.cutLineMaterial.dispose();
      whiteGalleryMaterials.creaseLineMaterial.dispose();
    };
  }, [whiteGalleryMaterials]);

  const pieceRefs = useRef<Array<THREE.Group | null>>([]);
  const exitProgressRef = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetExit =
      appScreen === 'transitioning' && transitionDirection === 'to-studio'
        ? 1
        : 0;

    // Smooth museum glide (ease-out exponential)
    exitProgressRef.current = THREE.MathUtils.lerp(
      exitProgressRef.current,
      targetExit,
      1 - Math.exp(-6.2 * dt)
    );

    const t = exitProgressRef.current;
    const ease = t * t * (3 - 2 * t);
    const opacity = Math.max(0, 1 - ease * 1.18);
    const isFading = opacity < 0.99;

    whiteGalleryMaterials.boardMaterials.forEach((m) => {
      if (m.transparent !== isFading) {
        m.transparent = isFading;
        m.needsUpdate = true;
      }
      m.opacity = opacity;
      m.depthWrite = opacity > 0.35;
    });
    whiteGalleryMaterials.cutLineMaterial.visible = false;

    for (let i = 0; i < SHOWCASE_COLLECTION.length; i++) {
      const grp = pieceRefs.current[i];
      if (!grp) continue;
      const spec = SHOWCASE_COLLECTION[i];
      grp.position.set(
        spec.position[0] + spec.exitOffset[0] * ease,
        spec.position[1] + spec.exitOffset[1] * ease,
        spec.position[2] + spec.exitOffset[2] * ease
      );
      const s = 1 - ease * 0.14;
      grp.scale.setScalar(s);
    }
  });

  return (
    <group name="home-showcase-collection">
      {SHOWCASE_COLLECTION.map((piece, idx) => {
        const format = getPackagingFormat(piece.formatId);
        const FormatComponent = format.Component;

        return (
          <group
            key={piece.key}
            ref={(el) => {
              pieceRefs.current[idx] = el;
            }}
            position={piece.position}
            rotation={[0, piece.rotationY, 0]}
          >
            <FormatComponent
              dimensions={piece.dimensions}
              foldProgress={1}
              materialProps={whiteGalleryMaterials}
              artworkTexture={null}
              showDimensionGuides={false}
              isLightBg
            />
          </group>
        );
      })}
    </group>
  );
}
