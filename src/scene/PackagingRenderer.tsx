import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import {
  MATERIAL_CONFIGS,
  usePackagingStore,
} from '../store/usePackagingStore';
import { getPackagingFormat } from '../packaging/registry';
import { getCardboardTextures } from './textures';
import {
  buildUploadedArtworkTexture,
  createGuideTexture,
  createSampleArtworkTexture,
} from '../utils/artworkTextures';

/**
 * Format-agnostic 3D Packaging Renderer.
 * Creates shared cardboard PBR materials, UV guide / artwork textures with GPU disposal,
 * and delegates hinged 3D geometry strictly to the active registered PackagingFormat.Component.
 */
export function PackagingRenderer({ isLightBg }: { isLightBg: boolean }) {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const material = usePackagingStore((s) => s.material);
  const finish = usePackagingStore((s) => s.finish);
  const inkMode = usePackagingStore((s) => s.inkMode);
  const showUvGuide = usePackagingStore((s) => s.showUvGuide);
  const foldProgress = usePackagingStore((s) => s.foldProgress);
  const uploadedTexture = usePackagingStore((s) => s.uploadedTexture);

  const gl = useThree((s) => s.gl);
  const maxAnisotropy = useMemo(
    () => Math.min(16, gl.capabilities.getMaxAnisotropy()),
    [gl]
  );

  const format = useMemo(() => getPackagingFormat(formatId), [formatId]);
  const layout = useMemo(
    () => format.computeLayout(dimensions),
    [format, dimensions]
  );
  const dielineAspect =
    layout.boundingBox.width / Math.max(1e-5, layout.boundingBox.height);

  // Build exterior overlay texture (UV Guide OR Sample Artwork OR Uploaded PNG/JPG/SVG)
  const [exteriorOverlayTex, setExteriorOverlayTex] =
    useState<THREE.CanvasTexture | null>(null);

  useEffect(() => {
    let cancelled = false;
    let activeTex: THREE.CanvasTexture | null = null;

    if (showUvGuide) {
      activeTex = createGuideTexture(layout, maxAnisotropy);
      setExteriorOverlayTex(activeTex);
      return () => {
        cancelled = true;
        activeTex?.dispose();
      };
    }

    if (!uploadedTexture) {
      setExteriorOverlayTex(null);
      return;
    }

    const texSet = getCardboardTextures(material);
    const cfg = MATERIAL_CONFIGS[material];
    const substrateTile = texSet.exterior.map.image as HTMLCanvasElement;

    if (uploadedTexture.kind === 'sample') {
      const { texture } = createSampleArtworkTexture({
        layout,
        inkMode,
        substrateColorHex: cfg.colorHex,
        substrateTileImage: substrateTile,
        maxAnisotropy,
      });
      activeTex = texture;
      setExteriorOverlayTex(activeTex);
      return () => {
        cancelled = true;
        activeTex?.dispose();
      };
    }

    buildUploadedArtworkTexture({
      url: uploadedTexture.url,
      isSvg: uploadedTexture.kind === 'svg',
      svgText: uploadedTexture.svgText,
      dielineAspect,
      inkMode,
      substrateColorHex: cfg.colorHex,
      substrateTileImage: substrateTile,
      maxAnisotropy,
    })
      .then((tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        activeTex = tex;
        setExteriorOverlayTex(tex);
      })
      .catch(() => {
        if (!cancelled) setExteriorOverlayTex(null);
      });

    return () => {
      cancelled = true;
      activeTex?.dispose();
    };
  }, [
    showUvGuide,
    uploadedTexture,
    layout,
    dielineAspect,
    material,
    inkMode,
    maxAnisotropy,
  ]);

  // Differentiated PBR paperboard materials: [0] Exterior, [1] Raw Interior, [2] Cut Edge
  const boardMaterials = useMemo(() => {
    const texSet = getCardboardTextures(material);
    const isSatin = finish === 'satin';

    // Maximize GPU anisotropic filtering on all paperboard maps for razor-sharp oblique detail
    const allMaps = [
      texSet.exterior.map,
      texSet.exterior.bumpMap,
      texSet.exterior.roughnessMap,
      texSet.interior.map,
      texSet.interior.bumpMap,
      texSet.interior.roughnessMap,
    ];
    for (const tex of allMaps) {
      if (tex.anisotropy !== maxAnisotropy) {
        tex.anisotropy = maxAnisotropy;
        tex.needsUpdate = true;
      }
    }

    const exteriorMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: exteriorOverlayTex ?? texSet.exterior.map,
      bumpMap: texSet.exterior.bumpMap,
      bumpScale: material === 'kraft' ? 0.0046 : 0.002,
      roughnessMap: texSet.exterior.roughnessMap,
      roughness: isSatin ? 0.58 : 0.9,
      metalness: 0,
      envMapIntensity: isSatin ? 0.42 : 0.28,
    });

    const interiorMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: texSet.interior.map,
      bumpMap: texSet.interior.bumpMap,
      bumpScale: 0.0042,
      roughnessMap: texSet.interior.roughnessMap,
      roughness: 0.94,
      metalness: 0,
      envMapIntensity: 0.24,
    });

    const edgeMat = new THREE.MeshStandardMaterial({
      color: texSet.edgeHex,
      roughness: 0.95,
      metalness: 0,
      envMapIntensity: 0.2,
    });

    return [exteriorMat, interiorMat, edgeMat];
  }, [material, finish, exteriorOverlayTex, maxAnisotropy]);

  useEffect(() => {
    return () => boardMaterials.forEach((m) => m.dispose());
  }, [boardMaterials]);

  const isPresentation = appScreen === 'presentation';

  const { cutLineMaterial, creaseLineMaterial } = useMemo(() => {
    const cutColor =
      material === 'black-cardboard'
        ? '#71717a'
        : isLightBg
          ? '#27272a'
          : '#52525b';
    const cut = new THREE.LineBasicMaterial({
      color: cutColor,
      transparent: true,
      opacity: isPresentation ? 0 : 0.65,
      visible: !isPresentation,
      depthWrite: false,
    });
    cut.userData.suppressInPresentation = isPresentation;

    const crease = new THREE.LineDashedMaterial({
      color: '#0d99ff',
      dashSize: 0.045,
      gapSize: 0.032,
      transparent: true,
      opacity: isPresentation ? 0 : 0.85,
      visible: !isPresentation,
      depthWrite: false,
    });
    crease.userData.suppressInPresentation = isPresentation;

    return { cutLineMaterial: cut, creaseLineMaterial: crease };
  }, [material, isLightBg, isPresentation]);

  useEffect(() => {
    return () => {
      cutLineMaterial.dispose();
      creaseLineMaterial.dispose();
    };
  }, [cutLineMaterial, creaseLineMaterial]);

  const materialProps = useMemo(
    () => ({
      boardMaterials,
      cutLineMaterial,
      creaseLineMaterial,
    }),
    [boardMaterials, cutLineMaterial, creaseLineMaterial]
  );

  const FormatComponent = format.Component;

  return (
    <FormatComponent
      key={format.id}
      dimensions={dimensions}
      foldProgress={foldProgress}
      materialProps={materialProps}
      artworkTexture={exteriorOverlayTex}
      showDimensionGuides={false}
      isLightBg={isLightBg}
    />
  );
}
