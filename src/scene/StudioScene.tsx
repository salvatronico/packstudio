import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Grid,
  Lightformer,
  OrbitControls,
} from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  Box,
  Check,
  Download,
  GraduationCap,
  Grid3X3,
  HelpCircle,
  Image as ImageIcon,
  LayoutPanelTop,
  RotateCcw,
  Ruler,
  Upload,
  X,
} from 'lucide-react';
import {
  usePackagingStore,
  type CameraPreset,
} from '../store/usePackagingStore';
import { getPackagingFormat } from '../packaging/registry';
import { MM_TO_UNITS } from '../packaging/sharedGeometry';
import { downloadDielineSvg } from '../utils/exportDielineSvg';
import { PackagingRenderer } from './PackagingRenderer';
import { HomeShowcase3D } from '../components/HomeShowcase3D';
import { DimensionCallouts3D } from '../components/DimensionCallouts3D';
import { CanvasQuickDimsPopover } from '../components/CanvasQuickDimsPopover';
import { PresentationStage3D } from '../components/PresentationStage3D';
import {
  computeAspectCropRect,
  registerPresentationCaptureHandlers,
  registerStudioCaptureHandler,
  type PngCaptureOptions,
  type PresentationPhotoOptions,
  type ProductCutoutOptions,
  type ProductCutoutResult,
} from '../utils/studioCaptureBridge';

const HOME_GALLERY_BG = '#f8f9fa';
const LEFT_PANEL_EXPANDED_W = 280;
const RIGHT_PANEL_EXPANDED_W = 296;
const PRESENTATION_PANEL_EXPANDED_W = 310;
const COLLAPSED_PANEL_W = 44;
const TOP_BAR_H = 48;

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.52;
}

function createRadialFadeAlphaMap(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, size * 0.04, cx, cx, size * 0.5);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.88)');
  grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.3)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function StudioSoftboxEnvironment({ effectiveBg }: { effectiveBg: string }) {
  const floorBounceColor = useMemo(() => {
    const c = new THREE.Color(effectiveBg);
    return `#${c.lerp(new THREE.Color('#ffffff'), 0.25).getHexString()}`;
  }, [effectiveBg]);

  return (
    <Environment resolution={256} frames={1}>
      <Lightformer
        form="rect"
        intensity={0.62}
        position={[0, 8.5, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[16, 16, 1]}
        color="#fafbfd"
      />
      <Lightformer
        form="rect"
        intensity={1.08}
        position={[-6.5, 5.2, -5.5]}
        target={[0, 0.5, 0]}
        scale={[10, 7, 1]}
        color="#fff6ec"
      />
      <Lightformer
        form="rect"
        intensity={0.54}
        position={[7.5, 3.6, -2.5]}
        target={[0, 0.5, 0]}
        scale={[11, 7, 1]}
        color="#e8f0ff"
      />
      <Lightformer
        form="rect"
        intensity={0.44}
        position={[1.5, 4.2, 7.5]}
        target={[0, 0.5, 0]}
        scale={[12, 5, 1]}
        color="#fff7ee"
      />
      <Lightformer
        form="rect"
        intensity={0.36}
        position={[0, -4.5, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[20, 20, 1]}
        color={floorBounceColor}
      />
    </Environment>
  );
}

/**
 * Smoothly animates scene background & fog color between gallery-white Home (#f8f9fa)
 * and the user's selected studioBg without any visual jump.
 */
function AnimatedAtmosphere({ targetBg }: { targetBg: string }) {
  const { scene } = useThree();
  const currentColorRef = useRef(new THREE.Color(targetBg));
  const targetColorRef = useRef(new THREE.Color(targetBg));

  useEffect(() => {
    targetColorRef.current.set(targetBg);
  }, [targetBg]);

  useEffect(() => {
    scene.background = currentColorRef.current;
    scene.fog = new THREE.Fog(currentColorRef.current, 18, 46);
  }, [scene]);

  useFrame((_, delta) => {
    const step = 1 - Math.exp(-6.5 * Math.min(delta, 0.05));
    currentColorRef.current.lerp(targetColorRef.current, step);
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(currentColorRef.current);
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(currentColorRef.current);
    }
  });

  return null;
}

/**
 * Smooth scale/elevation entrance for the active studio packaging during Home -> Studio transition.
 */
function StudioHeroReveal({ children }: { children: ReactNode }) {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const transitionDirection = usePackagingStore((s) => s.transitionDirection);
  const groupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(
    appScreen === 'studio' || appScreen === 'presentation' ? 1 : 0
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const target =
      appScreen === 'studio' ||
      appScreen === 'presentation' ||
      (appScreen === 'transitioning' && transitionDirection === 'to-studio')
        ? 1
        : 0;

    progressRef.current = THREE.MathUtils.lerp(
      progressRef.current,
      target,
      1 - Math.exp(-7 * dt)
    );

    const g = groupRef.current;
    if (!g) return;
    const p = progressRef.current;
    const s = 0.88 + p * 0.12;
    g.scale.setScalar(s);
    g.position.y = (1 - p) * -0.08;
    g.visible = p > 0.04;
  });

  return <group ref={groupRef}>{children}</group>;
}

function InfiniteStudioFloor({
  effectiveBg,
  isLightBg,
  shadowScale,
  cycloramaMeshRef,
}: {
  effectiveBg: string;
  isLightBg: boolean;
  shadowScale: number;
  cycloramaMeshRef: RefObject<THREE.Mesh | null>;
}) {
  const alphaMap = useMemo(() => createRadialFadeAlphaMap(), []);

  useEffect(() => {
    return () => alphaMap.dispose();
  }, [alphaMap]);

  const floorTone = useMemo(() => {
    const bg = new THREE.Color(effectiveBg);
    const target = isLightBg
      ? new THREE.Color('#ffffff')
      : new THREE.Color('#343740');
    return `#${bg.clone().lerp(target, isLightBg ? 0.62 : 0.22).getHexString()}`;
  }, [effectiveBg, isLightBg]);

  return (
    <group>
      <mesh
        ref={cycloramaMeshRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.0012, 0]}
      >
        <circleGeometry args={[34, 64]} />
        {isLightBg ? (
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={0.55}
            alphaMap={alphaMap}
            depthWrite={false}
            toneMapped={false}
          />
        ) : (
          <meshStandardMaterial
            color={floorTone}
            roughness={0.96}
            metalness={0}
            envMapIntensity={0.18}
            transparent
            opacity={0.72}
            alphaMap={alphaMap}
            depthWrite={false}
          />
        )}
      </mesh>

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.0001, 0]}
        receiveShadow
      >
        <planeGeometry args={[32, 32]} />
        <shadowMaterial
          transparent
          opacity={isLightBg ? 0.11 : 0.24}
          color={isLightBg ? '#1e2533' : '#000000'}
        />
      </mesh>

      <ContactShadows
        position={[0, 0.0006, 0]}
        opacity={isLightBg ? 0.36 : 0.52}
        scale={shadowScale}
        blur={2.2}
        far={3.8}
        resolution={512}
        color={isLightBg ? '#1e2533' : '#000000'}
      />
    </group>
  );
}

/**
 * Registers an on-demand HD WebGL capture handler (1x / 2x / 3x + Transparent PNG).
 * Cleanly hides grid & dimension callouts and crops to the current unobstructed studio workspace.
 */
function StudioCaptureController({
  cycloramaMeshRef,
  gridGroupRef,
}: {
  cycloramaMeshRef: RefObject<THREE.Mesh | null>;
  gridGroupRef: RefObject<THREE.Group | null>;
}) {
  const { gl, scene, camera, size } = useThree();

  useEffect(() => {
    const handler = async (opts: PngCaptureOptions) => {
      const store = usePackagingStore.getState();
      const leftW = store.leftPanelCollapsed
        ? COLLAPSED_PANEL_W
        : LEFT_PANEL_EXPANDED_W;
      const rightW = store.rightPanelCollapsed
        ? COLLAPSED_PANEL_W
        : RIGHT_PANEL_EXPANDED_W;

      const prevDpr = gl.getPixelRatio();
      const prevBg = scene.background;
      const prevFog = scene.fog;
      const prevClearColor = new THREE.Color();
      gl.getClearColor(prevClearColor);
      const prevClearAlpha = gl.getClearAlpha();

      const prevFloorVisible = cycloramaMeshRef.current?.visible ?? true;
      const prevGridVisible = gridGroupRef.current?.visible ?? true;
      const calloutsObj = scene.getObjectByName('dimension-callouts-3d');
      const prevCalloutsVisible = calloutsObj?.visible ?? true;

      store.setIsExportingPng(true);

      try {
        const maxSide = Math.max(size.width, size.height, 1);
        const safeScale = Math.min(opts.scale, 4096 / maxSide);
        const dpr = Math.max(1, safeScale);
        gl.setPixelRatio(dpr);
        gl.setSize(size.width, size.height, false);

        // Hide technical grid & 3D callouts so the final mockup render is clean
        if (gridGroupRef.current) gridGroupRef.current.visible = false;
        if (calloutsObj) calloutsObj.visible = false;

        if (opts.background === 'transparent') {
          scene.background = null;
          scene.fog = null;
          gl.setClearColor(0x000000, 0);
          if (cycloramaMeshRef.current) cycloramaMeshRef.current.visible = false;
        }

        gl.render(scene, camera);

        const srcCanvas = gl.domElement;
        const canCrop =
          size.width > leftW + rightW + 200 && size.height > TOP_BAR_H + 200;

        let dataUrl: string;
        if (canCrop) {
          const sx = Math.round(leftW * dpr);
          const sy = Math.round(TOP_BAR_H * dpr);
          const sw = Math.round((size.width - leftW - rightW) * dpr);
          const sh = Math.round((size.height - TOP_BAR_H) * dpr);

          const outCanvas = document.createElement('canvas');
          outCanvas.width = sw;
          outCanvas.height = sh;
          const ctx = outCanvas.getContext('2d')!;
          ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
          dataUrl = outCanvas.toDataURL('image/png');
        } else {
          dataUrl = srcCanvas.toDataURL('image/png');
        }

        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = opts.filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } finally {
        scene.background = prevBg;
        scene.fog = prevFog;
        gl.setClearColor(prevClearColor, prevClearAlpha);
        if (cycloramaMeshRef.current)
          cycloramaMeshRef.current.visible = prevFloorVisible;
        if (gridGroupRef.current) gridGroupRef.current.visible = prevGridVisible;
        if (calloutsObj) calloutsObj.visible = prevCalloutsVisible;

        gl.setPixelRatio(prevDpr);
        gl.setSize(size.width, size.height, false);
        gl.render(scene, camera);
        usePackagingStore.getState().setIsExportingPng(false);
      }
    };

    const presentationPhotoHandler = async (opts: PresentationPhotoOptions) => {
      const store = usePackagingStore.getState();
      const rightW = store.presentationPanelCollapsed
        ? COLLAPSED_PANEL_W
        : PRESENTATION_PANEL_EXPANDED_W;
      const availW = Math.max(200, size.width - rightW);
      const availH = Math.max(200, size.height - TOP_BAR_H);
      const crop = computeAspectCropRect(availW, availH, opts.aspect, 28);

      const prevDpr = gl.getPixelRatio();
      store.setIsExportingPng(true);
      try {
        const maxSide = Math.max(size.width, size.height, 1);
        const dpr = Math.max(1, Math.min(opts.scale, 4096 / maxSide));
        gl.setPixelRatio(dpr);
        gl.setSize(size.width, size.height, false);
        gl.render(scene, camera);

        const sx = Math.round(crop.x * dpr);
        const sy = Math.round((TOP_BAR_H + crop.y) * dpr);
        const sw = Math.max(1, Math.round(crop.width * dpr));
        const sh = Math.max(1, Math.round(crop.height * dpr));

        const outCanvas = document.createElement('canvas');
        outCanvas.width = sw;
        outCanvas.height = sh;
        const ctx = outCanvas.getContext('2d')!;
        ctx.drawImage(gl.domElement, sx, sy, sw, sh, 0, 0, sw, sh);

        const link = document.createElement('a');
        link.href = outCanvas.toDataURL('image/png');
        link.download = opts.filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } finally {
        gl.setPixelRatio(prevDpr);
        gl.setSize(size.width, size.height, false);
        gl.render(scene, camera);
        usePackagingStore.getState().setIsExportingPng(false);
      }
    };

    const productCutoutHandler = async (
      opts?: ProductCutoutOptions
    ): Promise<ProductCutoutResult> => {
      const store = usePackagingStore.getState();
      const scale = opts?.scale ?? 2;
      const aspect = opts?.aspect ?? store.presentationAspect;
      const rightW = store.presentationPanelCollapsed
        ? COLLAPSED_PANEL_W
        : PRESENTATION_PANEL_EXPANDED_W;
      const availW = Math.max(200, size.width - rightW);
      const availH = Math.max(200, size.height - TOP_BAR_H);
      const crop = computeAspectCropRect(availW, availH, aspect, 28);

      const prevDpr = gl.getPixelRatio();
      const prevBg = scene.background;
      const prevFog = scene.fog;
      const prevClearColor = new THREE.Color();
      gl.getClearColor(prevClearColor);
      const prevClearAlpha = gl.getClearAlpha();

      const stageEnvObj = scene.getObjectByName('presentation-stage-env');
      const prevStageEnvVisible = stageEnvObj?.visible ?? true;
      const prevFloorVisible = cycloramaMeshRef.current?.visible ?? true;
      const prevGridVisible = gridGroupRef.current?.visible ?? true;
      const calloutsObj = scene.getObjectByName('dimension-callouts-3d');
      const prevCalloutsVisible = calloutsObj?.visible ?? true;

      store.setIsExportingPng(true);
      try {
        const maxSide = Math.max(size.width, size.height, 1);
        const dpr = Math.max(1, Math.min(scale, 4096 / maxSide));
        gl.setPixelRatio(dpr);
        gl.setSize(size.width, size.height, false);

        // Keep Presentation lights active on the packaging, hide stage surface/dome & background
        scene.background = null;
        scene.fog = null;
        gl.setClearColor(0x000000, 0);
        if (stageEnvObj) stageEnvObj.visible = false;
        if (cycloramaMeshRef.current) cycloramaMeshRef.current.visible = false;
        if (gridGroupRef.current) gridGroupRef.current.visible = false;
        if (calloutsObj) calloutsObj.visible = false;

        gl.render(scene, camera);

        const sx = Math.round(crop.x * dpr);
        const sy = Math.round((TOP_BAR_H + crop.y) * dpr);
        const sw = Math.max(1, Math.round(crop.width * dpr));
        const sh = Math.max(1, Math.round(crop.height * dpr));

        const outCanvas = document.createElement('canvas');
        outCanvas.width = sw;
        outCanvas.height = sh;
        const ctx = outCanvas.getContext('2d')!;
        ctx.drawImage(gl.domElement, sx, sy, sw, sh, 0, 0, sw, sh);

        const dataUrl = outCanvas.toDataURL('image/png');
        const base64 = dataUrl.split(',')[1] ?? '';
        const blob = await new Promise<Blob>((resolve, reject) => {
          outCanvas.toBlob((b) => {
            if (b) resolve(b);
            else reject(new Error('Failed to encode PNG cutout blob'));
          }, 'image/png');
        });

        return { dataUrl, base64, blob, width: sw, height: sh };
      } finally {
        scene.background = prevBg;
        scene.fog = prevFog;
        gl.setClearColor(prevClearColor, prevClearAlpha);
        if (stageEnvObj) stageEnvObj.visible = prevStageEnvVisible;
        if (cycloramaMeshRef.current)
          cycloramaMeshRef.current.visible = prevFloorVisible;
        if (gridGroupRef.current) gridGroupRef.current.visible = prevGridVisible;
        if (calloutsObj) calloutsObj.visible = prevCalloutsVisible;

        gl.setPixelRatio(prevDpr);
        gl.setSize(size.width, size.height, false);
        gl.render(scene, camera);
        usePackagingStore.getState().setIsExportingPng(false);
      }
    };

    registerStudioCaptureHandler(handler);
    registerPresentationCaptureHandlers(
      presentationPhotoHandler,
      productCutoutHandler
    );
    return () => {
      registerStudioCaptureHandler(null);
      registerPresentationCaptureHandlers(null, null);
    };
  }, [gl, scene, camera, size, cycloramaMeshRef, gridGroupRef]);

  return null;
}

/**
 * Unified Camera Controller managing:
 * - Home Gallery mode: interactive OrbitControls with initial wide framing and smooth return glide
 * - Smooth optical centering (camera.setViewOffset) when sidebars collapse/expand in Studio
 * - Format-aware auto-framing inside the live unobstructed workspace
 */
function CameraController() {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const transitionDirection = usePackagingStore((s) => s.transitionDirection);
  const cameraRequest = usePackagingStore((s) => s.cameraRequest);
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const leftPanelCollapsed = usePackagingStore((s) => s.leftPanelCollapsed);
  const rightPanelCollapsed = usePackagingStore((s) => s.rightPanelCollapsed);
  const presentationPanelCollapsed = usePackagingStore(
    (s) => s.presentationPanelCollapsed
  );
  const presentationFocalLength = usePackagingStore(
    (s) => s.presentationFocalLength
  );
  const presentationExposure = usePackagingStore((s) => s.presentationExposure);
  const { camera, controls, size, gl } = useThree();

  const targetPos = useRef<THREE.Vector3 | null>(null);
  const targetLook = useRef<THREE.Vector3 | null>(null);
  const homeInitializedRef = useRef(false);
  const viewOffsetSmoothRef = useRef({ x: 0, y: 0 });

  const computeHomeFraming = () => {
    const persp = camera as THREE.PerspectiveCamera;
    const vFov = THREE.MathUtils.degToRad(persp.fov || 35);
    const aspect = Math.max(0.5, size.width / Math.max(1, size.height));
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    const distW = 5.2 / Math.tan(hFov / 2);
    const dist = Math.max(8.2, Math.min(16.8, distW * 1.15));
    const look = new THREE.Vector3(0, 0.56, -0.1);
    const pos = new THREE.Vector3(0, 1.85 + dist * 0.09, -dist);
    return { pos, look };
  };

  const computeStudioFraming = (preset: CameraPreset) => {
    const format = getPackagingFormat(formatId);
    const layout = format.computeLayout(dimensions);
    const w = dimensions.width * MM_TO_UNITS;
    const h = dimensions.height * MM_TO_UNITS;
    const d = dimensions.depth * MM_TO_UNITS;

    const isPres = appScreen === 'presentation';
    const leftW = isPres
      ? 0
      : leftPanelCollapsed
        ? COLLAPSED_PANEL_W
        : LEFT_PANEL_EXPANDED_W;
    const rightW = isPres
      ? presentationPanelCollapsed
        ? COLLAPSED_PANEL_W
        : PRESENTATION_PANEL_EXPANDED_W
      : rightPanelCollapsed
        ? COLLAPSED_PANEL_W
        : RIGHT_PANEL_EXPANDED_W;

    const visibleW = Math.max(300, size.width - leftW - rightW);
    const visibleH = Math.max(300, size.height - TOP_BAR_H);

    const effectiveFovDeg = isPres
      ? 2 * THREE.MathUtils.radToDeg(Math.atan(24 / (2 * presentationFocalLength)))
      : 35;
    const vFov = THREE.MathUtils.degToRad(effectiveFovDeg);
    const fullAspect = Math.max(0.4, size.width / Math.max(1, size.height));
    const fullHFov = 2 * Math.atan(Math.tan(vFov / 2) * fullAspect);

    const widthRatio = visibleW / Math.max(1, size.width);
    const heightRatio = visibleH / Math.max(1, size.height);
    const effVFov = 2 * Math.atan(Math.tan(vFov / 2) * heightRatio);
    const effHFov = 2 * Math.atan(Math.tan(fullHFov / 2) * widthRatio);

    const isCoaster =
      formatId === 'coaster-round' || formatId === 'coaster-square';
    const effectiveH = isCoaster ? Math.max(w, d) * 0.25 : h;
    const centerY = effectiveH * 0.5;
    const look = new THREE.Vector3(0, centerY, 0);
    const pos = new THREE.Vector3();

    if (preset === 'top') {
      const flatW = layout.boundingBox.width * MM_TO_UNITS;
      const flatH = layout.boundingBox.height * MM_TO_UNITS;
      const distH = (flatH * 0.5) / Math.tan(effVFov / 2);
      const distW = (flatW * 0.5) / Math.tan(effHFov / 2);
      const dist = Math.max(1.9, Math.max(distH, distW) * 1.28);
      look.set(0, 0, 0);
      pos.set(0, dist, 0.015);
      return { pos, look };
    }

    const radius = Math.hypot(w, effectiveH, d) * 0.5;
    const limitingHalfFov = Math.min(effVFov, effHFov) / 2;
    const dist = Math.max(1.45, (radius / Math.sin(limitingHalfFov)) * 1.54);
    const isLowProfile = effectiveH < Math.max(w, d) * 0.55;

    switch (preset) {
      case 'front':
        pos.set(0, centerY + dist * (isLowProfile ? 0.2 : 0.06), -dist);
        break;
      case 'back':
        pos.set(0, centerY + dist * (isLowProfile ? 0.2 : 0.06), dist);
        break;
      case 'side':
        pos.set(-dist, centerY + dist * (isLowProfile ? 0.2 : 0.06), 0);
        break;
      case 'iso':
      default: {
        const dir = new THREE.Vector3(
          -0.66,
          isCoaster ? 0.82 : isLowProfile ? 0.58 : isPres ? 0.26 : 0.46,
          -0.78
        ).normalize();
        pos.copy(look).addScaledVector(dir, dist);
        break;
      }
    }

    return { pos, look };
  };

  // Snap to wide gallery view on initial Home mount
  useEffect(() => {
    if (homeInitializedRef.current || size.width === 0 || size.height === 0) {
      return;
    }
    homeInitializedRef.current = true;
    const { pos, look } =
      appScreen === 'studio'
        ? computeStudioFraming('iso')
        : computeHomeFraming();
    camera.position.copy(pos);
    const orbit = controls as OrbitControlsImpl | null;
    if (orbit) {
      orbit.target.copy(look);
      orbit.update();
    } else {
      camera.lookAt(look);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height, controls]);

  // Glide smoothly back to Home gallery view when returning from Studio
  useEffect(() => {
    if (appScreen === 'transitioning' && transitionDirection === 'to-home') {
      const { pos, look } = computeHomeFraming();
      targetPos.current = pos;
      targetLook.current = look;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appScreen, transitionDirection]);

  // Trigger smooth camera glide on studio cameraRequest
  useEffect(() => {
    if (!cameraRequest) return;
    if (
      appScreen === 'home' ||
      (appScreen === 'transitioning' && transitionDirection === 'to-home')
    ) {
      return;
    }
    const { pos, look } = computeStudioFraming(cameraRequest.preset);
    targetPos.current = pos;
    targetLook.current = look;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraRequest]);

  // Cancel any scripted camera glide the instant the user grabs OrbitControls
  useEffect(() => {
    const orbit = controls as OrbitControlsImpl | null;
    if (!orbit) return;
    const onStart = () => {
      if (usePackagingStore.getState().appScreen !== 'transitioning') {
        targetPos.current = null;
        targetLook.current = null;
      }
    };
    orbit.addEventListener('start', onStart);
    return () => orbit.removeEventListener('start', onStart);
  }, [controls]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const orbit = controls as OrbitControlsImpl | null;
    const persp = camera as THREE.PerspectiveCamera;

    // Smooth DSLR focal length -> vertical FOV + toneMappingExposure transition
    const isPres = appScreen === 'presentation';
    const targetFov = isPres
      ? 2 * THREE.MathUtils.radToDeg(Math.atan(24 / (2 * presentationFocalLength)))
      : 35;
    const lensStep = 1 - Math.exp(-7.5 * dt);
    if (Math.abs(persp.fov - targetFov) > 0.02) {
      persp.fov = THREE.MathUtils.lerp(persp.fov, targetFov, lensStep);
      persp.updateProjectionMatrix();
    }

    const targetExposure = isPres ? presentationExposure : 1.05;
    if (Math.abs(gl.toneMappingExposure - targetExposure) > 0.002) {
      gl.toneMappingExposure = THREE.MathUtils.lerp(
        gl.toneMappingExposure,
        targetExposure,
        lensStep
      );
    }

    // Smooth optical frustum centering inside unobstructed space between sidebars
    const isStudioOrEntering =
      appScreen === 'studio' ||
      isPres ||
      (appScreen === 'transitioning' && transitionDirection === 'to-studio');
    const leftW = isPres
      ? 0
      : leftPanelCollapsed
        ? COLLAPSED_PANEL_W
        : LEFT_PANEL_EXPANDED_W;
    const rightW = isPres
      ? presentationPanelCollapsed
        ? COLLAPSED_PANEL_W
        : PRESENTATION_PANEL_EXPANDED_W
      : rightPanelCollapsed
        ? COLLAPSED_PANEL_W
        : RIGHT_PANEL_EXPANDED_W;

    const desiredOffsetX = isStudioOrEntering ? (rightW - leftW) * 0.5 : 0;
    const desiredOffsetY = isStudioOrEntering ? -TOP_BAR_H * 0.5 : 0;

    const offStep = 1 - Math.exp(-8 * dt);
    viewOffsetSmoothRef.current.x = THREE.MathUtils.lerp(
      viewOffsetSmoothRef.current.x,
      desiredOffsetX,
      offStep
    );
    viewOffsetSmoothRef.current.y = THREE.MathUtils.lerp(
      viewOffsetSmoothRef.current.y,
      desiredOffsetY,
      offStep
    );

    if (size.width > 0 && size.height > 0) {
      const ox = viewOffsetSmoothRef.current.x;
      const oy = viewOffsetSmoothRef.current.y;
      if (Math.abs(ox) > 0.25 || Math.abs(oy) > 0.25) {
        persp.setViewOffset(
          size.width,
          size.height,
          ox,
          oy,
          size.width,
          size.height
        );
      } else if (persp.view && persp.view.enabled) {
        persp.clearViewOffset();
      }
    }

    // Scripted camera glide (Home <-> Studio transition or perspective preset)
    if (!targetPos.current || !targetLook.current) return;
    const step = 1 - Math.exp(-5.4 * dt);

    camera.position.lerp(targetPos.current, step);
    if (orbit) {
      orbit.target.lerp(targetLook.current, step);
      orbit.update();
    }

    if (camera.position.distanceTo(targetPos.current) < 0.014) {
      camera.position.copy(targetPos.current);
      if (orbit) {
        orbit.target.copy(targetLook.current);
        orbit.update();
      }
      targetPos.current = null;
      targetLook.current = null;
    }
  });

  return null;
}

const CAMERA_BUTTONS: Array<{ id: CameraPreset; label: string; keyHint: string }> = [
  { id: 'iso', label: '3/4', keyHint: '1' },
  { id: 'front', label: 'Frente', keyHint: '2' },
  { id: 'back', label: 'Dorso', keyHint: '3' },
  { id: 'side', label: 'Lateral', keyHint: '4' },
  { id: 'top', label: 'Superior', keyHint: '5' },
];

const SHORTCUT_ITEMS: Array<{ keys: string; desc: string }> = [
  { keys: 'Ctrl + Z', desc: 'Deshacer último cambio' },
  { keys: 'Ctrl + Shift + Z', desc: 'Rehacer cambio' },
  { keys: 'Espacio', desc: 'Alternar 3D Armado / Troquel Plano' },
  { keys: 'G', desc: 'Mostrar / ocultar Guía de diseño 3D' },
  { keys: 'R', desc: 'Resetear y centrar cámara (3/4)' },
  { keys: '1 – 5', desc: 'Vistas: 3/4, Frente, Dorso, Lateral, Superior' },
  { keys: '\\ o Tab', desc: 'Minimizar / expandir paneles laterales' },
];

export function StudioScene() {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const transitionDirection = usePackagingStore((s) => s.transitionDirection);
  const formatId = usePackagingStore((s) => s.formatId);
  const studioBg = usePackagingStore((s) => s.studioBg);
  const uiTheme = usePackagingStore((s) => s.uiTheme);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const foldProgress = usePackagingStore((s) => s.foldProgress);
  const viewMode = usePackagingStore((s) => s.viewMode);
  const showFloorGrid = usePackagingStore((s) => s.showFloorGrid);
  const showDimensionGuides = usePackagingStore((s) => s.showDimensionGuides);
  const uploadedTexture = usePackagingStore((s) => s.uploadedTexture);
  const isExportingPng = usePackagingStore((s) => s.isExportingPng);
  const leftPanelCollapsed = usePackagingStore((s) => s.leftPanelCollapsed);
  const rightPanelCollapsed = usePackagingStore((s) => s.rightPanelCollapsed);

  const requestCameraPreset = usePackagingStore((s) => s.requestCameraPreset);
  const animateToViewMode = usePackagingStore((s) => s.animateToViewMode);
  const setFoldProgress = usePackagingStore((s) => s.setFoldProgress);
  const setShowFloorGrid = usePackagingStore((s) => s.setShowFloorGrid);
  const setShowDimensionGuides = usePackagingStore(
    (s) => s.setShowDimensionGuides
  );
  const setUploadedTexture = usePackagingStore((s) => s.setUploadedTexture);
  const loadArtworkFile = usePackagingStore((s) => s.loadArtworkFile);
  const startOnboarding = usePackagingStore((s) => s.startOnboarding);

  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [svgFeedback, setSvgFeedback] = useState<'idle' | 'downloaded'>('idle');
  const [quickDimsPos, setQuickDimsPos] = useState<{ x: number; y: number } | null>(null);
  const [isHomeDragging, setIsHomeDragging] = useState(false);
  const rightDragRef = useRef<{ x: number; y: number; dragged: boolean } | null>(null);
  const homeDriftResumeTimerRef = useRef<number | null>(null);
  const shortcutsRef = useRef<HTMLDivElement>(null);
  const dockFileInputRef = useRef<HTMLInputElement>(null);
  const cycloramaMeshRef = useRef<THREE.Mesh>(null);
  const gridGroupRef = useRef<THREE.Group>(null);

  const handleDockDownloadSvg = () => {
    downloadDielineSvg(formatId, dimensions);
    setSvgFeedback('downloaded');
    window.setTimeout(() => setSvgFeedback('idle'), 2000);
  };

  const handleDockArtworkChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void loadArtworkFile(file);
    e.target.value = '';
  };

  const isStudio = appScreen === 'studio';
  const isHome = appScreen === 'home';
  const isPresentation = appScreen === 'presentation';
  const showHomeCollection =
    appScreen === 'home' || appScreen === 'transitioning';
  const showStudioHero =
    appScreen === 'studio' ||
    appScreen === 'presentation' ||
    (appScreen === 'transitioning' && transitionDirection === 'to-studio');

  const effectiveBg =
    appScreen === 'home' ||
    (appScreen === 'transitioning' && transitionDirection === 'to-home')
      ? HOME_GALLERY_BG
      : studioBg;

  const isLightBg = useMemo(() => isLightHex(effectiveBg), [effectiveBg]);
  const activeFormat = useMemo(() => getPackagingFormat(formatId), [formatId]);

  const leftOffsetPx = leftPanelCollapsed
    ? COLLAPSED_PANEL_W
    : LEFT_PANEL_EXPANDED_W;
  const rightOffsetPx = rightPanelCollapsed
    ? COLLAPSED_PANEL_W
    : RIGHT_PANEL_EXPANDED_W;

  const hemiGroundColor = useMemo(() => {
    const c = new THREE.Color(effectiveBg);
    return `#${c.lerp(new THREE.Color('#ffffff'), isLightBg ? 0.35 : 0.1).getHexString()}`;
  }, [effectiveBg, isLightBg]);

  const shadowScale = useMemo(() => {
    if (showHomeCollection) return 18;
    const maxFootprint = Math.max(dimensions.width, dimensions.depth) * MM_TO_UNITS;
    return Math.max(10, maxFootprint * 5.2);
  }, [showHomeCollection, dimensions.width, dimensions.depth]);

  const toneMapping =
    THREE.AgXToneMapping !== undefined
      ? THREE.AgXToneMapping
      : THREE.ACESFilmicToneMapping;

  const foldPercent = Math.round(foldProgress * 100);

  // Clean up Home auto-drift resume timer
  useEffect(() => {
    return () => {
      if (homeDriftResumeTimerRef.current !== null) {
        window.clearTimeout(homeDriftResumeTimerRef.current);
      }
    };
  }, []);

  // Global keyboard shortcuts (Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y; Enter on Home; Space, G, R, 1-5, \, Tab in Studio)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextTyping =
        target &&
        ((target.tagName === 'INPUT' &&
          (target as HTMLInputElement).type !== 'range' &&
          (target as HTMLInputElement).type !== 'checkbox' &&
          (target as HTMLInputElement).type !== 'color') ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const state = usePackagingStore.getState();

      // Undo / Redo (Ctrl+Z / Cmd+Z, Ctrl+Shift+Z / Cmd+Shift+Z / Ctrl+Y)
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (isTextTyping) return;
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey) {
          if (state.appScreen === 'studio' || state.appScreen === 'presentation') {
            e.preventDefault();
            state.undo();
          }
          return;
        }
        if ((k === 'z' && e.shiftKey) || k === 'y') {
          if (state.appScreen === 'studio' || state.appScreen === 'presentation') {
            e.preventDefault();
            state.redo();
          }
          return;
        }
        return;
      }

      if (e.altKey || isTextTyping) return;

      if (state.appScreen === 'home') {
        if (e.key === 'Enter') {
          e.preventDefault();
          state.enterStudio();
        }
        return;
      }

      if (state.appScreen === 'presentation') {
        if (e.key === '\\') {
          e.preventDefault();
          state.setPresentationPanelCollapsed(!state.presentationPanelCollapsed);
        }
        return;
      }

      if (state.appScreen !== 'studio') return;

      // Toggle both sidebars cleanly with \ (or Tab when no control has focus)
      if (
        e.key === '\\' ||
        (e.key === 'Tab' && (!target || target === document.body))
      ) {
        e.preventDefault();
        state.toggleBothPanels();
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        state.animateToViewMode(
          state.viewMode === 'dieline' ? '3d' : 'dieline',
          1200
        );
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'g') {
        e.preventDefault();
        state.setShowUvGuide(!state.showUvGuide);
      } else if (key === 'r') {
        e.preventDefault();
        state.requestCameraPreset('iso');
      } else if (key === '1') {
        state.requestCameraPreset('iso');
      } else if (key === '2') {
        state.requestCameraPreset('front');
      } else if (key === '3') {
        state.requestCameraPreset('back');
      } else if (key === '4') {
        state.requestCameraPreset('side');
      } else if (key === '5') {
        state.requestCameraPreset('top');
      } else if (key === 'escape') {
        setShortcutsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!isStudio) {
      setShortcutsOpen(false);
      setQuickDimsPos(null);
    }
  }, [isStudio]);

  // Track right-button drag distance across window so right-drag pans OrbitControls while clean right-click (<5px) opens quick popover
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const start = rightDragRef.current;
      if (!start || start.dragged) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) >= 5) {
        start.dragged = true;
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 2) {
        // Keep dragged flag briefly until contextmenu fires on the same tick
        window.setTimeout(() => {
          rightDragRef.current = null;
        }, 40);
      }
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  useEffect(() => {
    if (!shortcutsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        shortcutsRef.current &&
        !shortcutsRef.current.contains(e.target as Node)
      ) {
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [shortcutsOpen]);

  return (
    <div
      data-tour="viewport"
      className="fixed inset-0 z-0 overflow-hidden bg-[#f8f9fa]"
      onPointerDown={(e) => {
        if (e.button === 2 && e.target instanceof HTMLCanvasElement) {
          rightDragRef.current = { x: e.clientX, y: e.clientY, dragged: false };
        }
      }}
      onContextMenu={(e) => {
        if (!(e.target instanceof HTMLCanvasElement)) return;
        e.preventDefault();
        if (!isStudio) return;
        const wasDragged = rightDragRef.current?.dragged ?? false;
        rightDragRef.current = null;
        if (!wasDragged) {
          setShortcutsOpen(false);
          setQuickDimsPos({ x: e.clientX, y: e.clientY });
        }
      }}
    >
      {/* Single Persistent WebGL Canvas shared seamlessly between Home & Studio */}
      <Canvas
        shadows="soft"
        dpr={[1, 2]}
        camera={{ position: [0, 2.7, -10.5], fov: 35, near: 0.05, far: 160 }}
        gl={{
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
          toneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        {/* Standard Studio / Home Atmosphere, Lights & Softboxes (cleanly swapped out during Presentation Mode) */}
        {!isPresentation && (
          <>
            <AnimatedAtmosphere targetBg={effectiveBg} />
            <hemisphereLight
              args={['#ffffff', hemiGroundColor, isLightBg ? 0.8 : 0.54]}
            />
            <directionalLight
              position={[-5.2, 8.8, -5.0]}
              intensity={1.18}
              color="#fffcf7"
              castShadow
              shadow-mapSize={[2048, 2048]}
              shadow-camera-near={1}
              shadow-camera-far={44}
              shadow-camera-left={-11}
              shadow-camera-right={11}
              shadow-camera-top={11}
              shadow-camera-bottom={-11}
              shadow-bias={-0.0002}
              shadow-normalBias={0.02}
              shadow-radius={4}
            />

            <StudioSoftboxEnvironment effectiveBg={effectiveBg} />
          </>
        )}

        {/* Dedicated 3D Photoshoot Stage (cleanly unmounts outside Presentation Mode) */}
        {isPresentation && <PresentationStage3D />}

        {/* Home All-White Sculptural Collection (cleanly unmounted in Studio & Presentation) */}
        {showHomeCollection && <HomeShowcase3D />}

        {/* Studio / Presentation Active Packaging Renderer */}
        {showStudioHero && (
          <StudioHeroReveal>
            <PackagingRenderer isLightBg={isLightBg} />
          </StudioHeroReveal>
        )}

        {/* Infinite Perspective Cyclorama Studio Floor (hidden in Presentation Mode) */}
        {!isPresentation && (
          <InfiniteStudioFloor
            effectiveBg={effectiveBg}
            isLightBg={isLightBg}
            shadowScale={shadowScale}
            cycloramaMeshRef={cycloramaMeshRef}
          />
        )}

        {/* Compact Architectural Reference Grid (10mm minor cells, 50mm major sections) */}
        <group ref={gridGroupRef}>
          {isStudio && showFloorGrid && !isExportingPng && (
            <Grid
              position={[0, 0.0005, 0]}
              args={[20, 20]}
              cellSize={0.1}
              cellThickness={0.5}
              cellColor={isLightBg ? '#cbd2dc' : '#2f323a'}
              sectionSize={0.5}
              sectionThickness={0.95}
              sectionColor={isLightBg ? '#94a0b2' : '#4b505d'}
              fadeDistance={9.5}
              fadeStrength={2.2}
              infiniteGrid
            />
          )}
        </group>

        {/* Architectural Millimeter Dimension Callouts (3D Armado & Troquel Plano) */}
        <DimensionCallouts3D isLightBg={isLightBg} />

        {/* Interactive OrbitControls in Home, Studio & Presentation */}
        <OrbitControls
          makeDefault
          enabled={appScreen !== 'transitioning'}
          enableDamping
          dampingFactor={0.055}
          enablePan={!isHome}
          autoRotate={isHome && !isHomeDragging}
          autoRotateSpeed={0.35}
          target={[0, 0.56, -0.1]}
          minPolarAngle={isHome ? Math.PI * 0.16 : 0.05}
          maxPolarAngle={
            isPresentation
              ? Math.PI / 2 - 0.06
              : isHome
                ? Math.PI / 2 - 0.045
                : Math.PI / 2 - 0.03
          }
          minDistance={isHome ? 5.2 : 0.65}
          maxDistance={isHome ? 18.5 : isPresentation ? 18 : 36}
          onStart={() => {
            if (homeDriftResumeTimerRef.current !== null) {
              window.clearTimeout(homeDriftResumeTimerRef.current);
              homeDriftResumeTimerRef.current = null;
            }
            if (usePackagingStore.getState().appScreen === 'home') {
              setIsHomeDragging(true);
            }
          }}
          onEnd={() => {
            if (usePackagingStore.getState().appScreen === 'home') {
              homeDriftResumeTimerRef.current = window.setTimeout(() => {
                homeDriftResumeTimerRef.current = null;
                setIsHomeDragging(false);
              }, 1600);
            }
          }}
        />

        <CameraController />
        <StudioCaptureController
          cycloramaMeshRef={cycloramaMeshRef}
          gridGroupRef={gridGroupRef}
        />
      </Canvas>

      {/* Studio Viewport HUD Overlay (dynamically tracks collapsed/expanded sidebars smoothly) */}
      <div
        className="pointer-events-none fixed top-12 bottom-0 z-20 transition-[left,right] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ left: leftOffsetPx, right: rightOffsetPx }}
      >
        {/* Top-left Viewport HUD: Format badge + Live dimensions */}
        <div
          className={`absolute top-3 left-3 flex flex-wrap items-center gap-1.5 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isStudio
              ? 'translate-y-0 opacity-100'
              : '-translate-y-4 opacity-0'
          }`}
        >
          <div className="flex items-center gap-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-dock-bg)] px-2.5 py-1 backdrop-blur-md shadow-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--ui-brand-ink)]" />
            <span className="text-[11.5px] font-semibold text-[var(--ui-text)]">
              {activeFormat.shortName}
            </span>
            <span className="text-[var(--ui-border-strong)]">|</span>
            <span className="text-[11.5px] font-medium text-[var(--ui-text-secondary)] tabular-nums">
              {dimensions.width} × {dimensions.height} × {dimensions.depth} mm
            </span>
          </div>
        </div>

        {/* Bottom-Center Floating Dual Dock (Compact h-9 / 36px — Minimalist Neutral Greys, Ultra-Slim Slider):
            Block 1: [ 3D Armado | Troquel Plano ] + Slim Neutral Slider + %
            Block 2: [ Descargar SVG ] + [ Subir Diseño ] */}
        <div
          className={`absolute bottom-3 left-1/2 flex w-full max-w-[calc(100%-24px)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isStudio
              ? 'translate-y-0 opacity-100'
              : 'translate-y-12 opacity-0'
          }`}
        >
          {/* Block 1: Compact 36px Fold Mode & Ultra-Slim Minimalist Neutral Slider */}
          <div
            data-tour="fold-controls"
            className={`flex h-[36px] items-center gap-2 rounded-full border border-[var(--ui-border)] bg-[var(--ui-dock-bg)] pl-1 pr-2.5 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.22)] ${
              isStudio ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <div
              role="tablist"
              aria-label="Modo de visualización"
              className="flex shrink-0 items-center rounded-full border border-[var(--ui-border)] bg-[var(--ui-dock-inner)] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === '3d'}
                onClick={() => animateToViewMode('3d', 1200)}
                className={`flex h-6 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium transition-colors ${
                  viewMode === '3d'
                    ? 'bg-[var(--ui-dock-active)] text-[var(--ui-text)] shadow-xs'
                    : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                }`}
              >
                <Box className="h-3.5 w-3.5 shrink-0" />
                <span>3D Armado</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'dieline'}
                onClick={() => animateToViewMode('dieline', 1200)}
                className={`flex h-6 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium transition-colors ${
                  viewMode === 'dieline'
                    ? 'bg-[var(--ui-dock-active)] text-[var(--ui-text)] shadow-xs'
                    : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                }`}
              >
                <LayoutPanelTop className="h-3.5 w-3.5 shrink-0" />
                <span>Troquel Plano</span>
              </button>
            </div>

            <div className="hidden sm:flex shrink-0 items-center gap-1.5">
              <div className="h-3.5 w-px bg-[var(--ui-border)]" />
              <div className="relative flex h-5 w-20 md:w-24 lg:w-28 items-center">
                <div className="pointer-events-none h-[2.5px] w-full overflow-hidden rounded-full bg-[var(--ui-dock-track)]">
                  <div
                    className="h-full rounded-full bg-[var(--ui-dock-fill)]"
                    style={{ width: `${foldPercent}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={foldPercent}
                  aria-label="Porcentaje de plegado"
                  onChange={(e) => setFoldProgress(Number(e.target.value) / 100)}
                  className="figma-fold-range absolute inset-0 h-full w-full"
                />
              </div>
              <span className="min-w-[32px] text-right text-[11px] font-medium text-[var(--ui-text-secondary)] tabular-nums">
                {foldPercent}%
              </span>
            </div>
          </div>

          {/* Block 2: Compact 36px Dieline SVG Download & Artwork Upload Dock */}
          <div
            data-tour="dieline-dock"
            className={`flex h-[36px] items-center gap-1 rounded-full border border-[var(--ui-border)] bg-[var(--ui-dock-bg)] px-1.5 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.22)] ${
              isStudio ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <button
              type="button"
              onClick={handleDockDownloadSvg}
              title="Descargar troquel vectorial 1:1 en milímetros (Figma / Illustrator)"
              className={`flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium transition-colors ${
                svgFeedback === 'downloaded'
                  ? 'bg-emerald-500/18 text-emerald-500'
                  : 'text-[var(--ui-text)] hover:bg-[var(--ui-surface)]'
              }`}
            >
              {svgFeedback === 'downloaded' ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span>SVG descargado</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5 shrink-0 text-[var(--ui-text-secondary)]" />
                  <span>Descargar SVG</span>
                </>
              )}
            </button>

            <div className="h-3.5 w-px bg-[var(--ui-border)]" />

            <input
              ref={dockFileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.svg,.webp,image/png,image/jpeg,image/svg+xml,image/webp"
              onChange={handleDockArtworkChange}
              className="hidden"
            />

            {uploadedTexture ? (
              <div className="flex h-7 items-center gap-1.5 rounded-full bg-[var(--ui-surface)] pl-2.5 pr-1 text-[11.5px] font-medium text-[var(--ui-text)]">
                <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[var(--ui-brand-ink)]" />
                <span
                  className="max-w-[100px] truncate"
                  title={uploadedTexture.name}
                >
                  {uploadedTexture.name}
                </span>
                <button
                  type="button"
                  onClick={() => setUploadedTexture(null)}
                  title="Quitar diseño"
                  className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-hover)] hover:text-[var(--ui-text)]"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => dockFileInputRef.current?.click()}
                title="Subir imagen PNG, JPG o SVG del troquel"
                className="flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--ui-surface)] px-2.5 text-[11.5px] font-medium text-[var(--ui-text)] transition-colors hover:bg-[var(--ui-surface-hover)]"
              >
                <Upload className="h-3.5 w-3.5 shrink-0 text-[var(--ui-text-secondary)]" />
                <span>Subir Diseño</span>
              </button>
            )}
          </div>
        </div>

        {/* Right-Side Compact Vertical Floating Camera Perspectives & Canvas Reference Tools Bar */}
        <div
          ref={shortcutsRef}
          data-tour="camera-bar"
          className={`absolute right-3 top-1/2 -translate-y-1/2 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isStudio
              ? 'pointer-events-auto translate-x-0 opacity-100'
              : 'pointer-events-none translate-x-10 opacity-0'
          }`}
        >
          {shortcutsOpen && isStudio && (
            <div className="absolute right-[66px] bottom-0 z-50 w-76 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-popover)] p-3.5 text-[var(--ui-text)] shadow-2xl backdrop-blur-md">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <img
                    src={`${import.meta.env.BASE_URL}brand/logo-icon-${
                      uiTheme === 'dark' ? 'white' : 'black'
                    }.png`}
                    alt="PackStudio"
                    draggable={false}
                    className="h-4 w-4 object-contain"
                  />
                  <span className="text-[12px] font-semibold text-[var(--ui-text)]">
                    Atajos y Ayuda
                  </span>
                </div>
                <span className="text-[9.5px] font-medium uppercase tracking-wider text-[var(--ui-text-muted)]">
                  Viewport 3D
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                {SHORTCUT_ITEMS.map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between gap-2 text-[10.5px]"
                  >
                    <span className="text-[var(--ui-text-secondary)]">{item.desc}</span>
                    <kbd className="shrink-0 rounded border border-[var(--ui-border)] bg-[var(--ui-input)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--ui-text)]">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>

              <div className="mt-3 border-t border-[var(--ui-border)] pt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShortcutsOpen(false);
                    startOnboarding();
                  }}
                  className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[11.5px] font-medium text-[var(--ui-text)] transition-colors hover:border-[var(--ui-brand-border)] hover:bg-[var(--ui-surface-hover)]"
                >
                  <GraduationCap className="h-3.5 w-3.5 text-[var(--ui-brand-ink)]" />
                  <span>Volver a ver el tutorial</span>
                </button>
              </div>

              <p className="mt-2.5 border-t border-[var(--ui-border)] pt-2 text-center text-[10px] text-[var(--ui-text-muted)]">
                PackStudio · Desarrollado y pensado por Salvador Contreras
              </p>
            </div>
          )}

          <div className="flex flex-col items-center gap-0.5 rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-dock-bg)] p-1.5 backdrop-blur-md shadow-xl">
            {CAMERA_BUTTONS.map((btn) => (
              <button
                key={btn.id}
                type="button"
                title={`Vista ${btn.label} (Tecla ${btn.keyHint})`}
                onClick={() => requestCameraPreset(btn.id)}
                className="w-full cursor-pointer rounded-lg px-2 py-1 text-center text-[10.5px] font-medium text-[var(--ui-text-secondary)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
              >
                {btn.label}
              </button>
            ))}

            <div className="my-1 h-px w-6 bg-[var(--ui-border)]" />

            <button
              type="button"
              onClick={() => requestCameraPreset('iso')}
              title="Centrar / Resetear cámara (Tecla R)"
              aria-label="Resetear cámara"
              className="flex h-7 w-full cursor-pointer items-center justify-center rounded-lg text-[var(--ui-text-secondary)] transition-colors hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <div className="my-1 h-px w-6 bg-[var(--ui-border)]" />

            {/* Dedicated Neutral Canvas Toggle: Rejilla de referencia */}
            <button
              type="button"
              onClick={() => setShowFloorGrid(!showFloorGrid)}
              title={
                showFloorGrid
                  ? 'Ocultar rejilla de referencia'
                  : 'Mostrar rejilla de referencia'
              }
              aria-pressed={showFloorGrid}
              aria-label="Rejilla de referencia"
              className={`flex h-7 w-full cursor-pointer items-center justify-center rounded-lg transition-colors ${
                showFloorGrid
                  ? 'bg-[var(--ui-surface-hover)] text-[var(--ui-text)] ring-1 ring-[var(--ui-border-strong)]'
                  : 'text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
            </button>

            {/* Dedicated Neutral Canvas Toggle: Cotas en el suelo (mm) */}
            <button
              type="button"
              onClick={() => setShowDimensionGuides(!showDimensionGuides)}
              title={
                showDimensionGuides
                  ? 'Ocultar cotas en el suelo (mm)'
                  : 'Mostrar cotas en el suelo (mm)'
              }
              aria-pressed={showDimensionGuides}
              aria-label="Cotas en el suelo (mm)"
              className={`flex h-7 w-full cursor-pointer items-center justify-center rounded-lg transition-colors ${
                showDimensionGuides
                  ? 'bg-[var(--ui-surface-hover)] text-[var(--ui-text)] ring-1 ring-[var(--ui-border-strong)]'
                  : 'text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]'
              }`}
            >
              <Ruler className="h-3.5 w-3.5" />
            </button>

            <div className="my-1 h-px w-6 bg-[var(--ui-border)]" />

            <button
              type="button"
              onClick={() => setShortcutsOpen((v) => !v)}
              title="Atajos de teclado y tutorial"
              aria-expanded={shortcutsOpen}
              aria-label="Atajos de teclado y tutorial"
              className={`flex h-7 w-full cursor-pointer items-center justify-center rounded-lg transition-colors ${
                shortcutsOpen
                  ? 'bg-[var(--ui-brand-tint)] text-[var(--ui-brand-ink)] ring-1 ring-[var(--ui-brand-border)]'
                  : 'text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Ultra-Compact Right-Click Floating Quick Dimensions + Save Preset Popover */}
      <CanvasQuickDimsPopover
        position={quickDimsPos}
        onClose={() => setQuickDimsPos(null)}
      />
    </div>
  );
}
