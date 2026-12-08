import {
  useEffect,
  useMemo,
  useRef,
  useState,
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
import { HelpCircle, RotateCcw } from 'lucide-react';
import {
  usePackagingStore,
  type CameraPreset,
} from '../store/usePackagingStore';
import { getPackagingFormat } from '../packaging/registry';
import { MM_TO_UNITS } from '../packaging/sharedGeometry';
import { PackagingRenderer } from './PackagingRenderer';
import { HomeShowcase3D } from '../components/HomeShowcase3D';
import {
  registerStudioCaptureHandler,
  type PngCaptureOptions,
} from '../utils/studioCaptureBridge';

const HOME_GALLERY_BG = '#f8f9fa';
const LEFT_PANEL_W = 240;
const RIGHT_PANEL_W = 260;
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
  const progressRef = useRef(appScreen === 'studio' ? 1 : 0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const target =
      appScreen === 'studio' ||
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
 * Cleanly crops to the visible center studio workspace between the Figma sidebars.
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
      const prevDpr = gl.getPixelRatio();
      const prevBg = scene.background;
      const prevFog = scene.fog;
      const prevClearColor = new THREE.Color();
      gl.getClearColor(prevClearColor);
      const prevClearAlpha = gl.getClearAlpha();

      const prevFloorVisible = cycloramaMeshRef.current?.visible ?? true;
      const prevGridVisible = gridGroupRef.current?.visible ?? true;
      const dimGuidesObj = scene.getObjectByName('base-dimension-guides');
      const prevDimGuidesVisible = dimGuidesObj?.visible ?? true;

      try {
        const maxSide = Math.max(size.width, size.height, 1);
        const safeScale = Math.min(opts.scale, 4096 / maxSide);
        const dpr = Math.max(1, safeScale);
        gl.setPixelRatio(dpr);
        gl.setSize(size.width, size.height, false);

        if (dimGuidesObj) dimGuidesObj.visible = false;

        if (opts.background === 'transparent') {
          scene.background = null;
          scene.fog = null;
          gl.setClearColor(0x000000, 0);
          if (cycloramaMeshRef.current) cycloramaMeshRef.current.visible = false;
          if (gridGroupRef.current) gridGroupRef.current.visible = false;
        }

        gl.render(scene, camera);

        // Crop exact visible studio workspace region (between LeftPanel, RightInspector, and TopBar)
        const srcCanvas = gl.domElement;
        const canCrop =
          size.width > LEFT_PANEL_W + RIGHT_PANEL_W + 200 &&
          size.height > TOP_BAR_H + 200;

        let dataUrl: string;
        if (canCrop) {
          const sx = Math.round(LEFT_PANEL_W * dpr);
          const sy = Math.round(TOP_BAR_H * dpr);
          const sw = Math.round((size.width - LEFT_PANEL_W - RIGHT_PANEL_W) * dpr);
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
        if (dimGuidesObj) dimGuidesObj.visible = prevDimGuidesVisible;

        gl.setPixelRatio(prevDpr);
        gl.setSize(size.width, size.height, false);
        gl.render(scene, camera);
      }
    };

    registerStudioCaptureHandler(handler);
    return () => registerStudioCaptureHandler(null);
  }, [gl, scene, camera, size, cycloramaMeshRef, gridGroupRef]);

  return null;
}

/**
 * Unified Camera Controller managing:
 * - Home Gallery mode: wide sculptural framing with ultra-subtle mouse parallax & slow drift
 * - Smooth transition glide: Home -> Studio & Studio -> Home without flashing
 * - Studio mode: format-aware auto-framing inside the visible workspace between Figma panels
 */
function CameraController() {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const transitionDirection = usePackagingStore((s) => s.transitionDirection);
  const cameraRequest = usePackagingStore((s) => s.cameraRequest);
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const { camera, controls, size } = useThree();

  const targetPos = useRef<THREE.Vector3 | null>(null);
  const targetLook = useRef<THREE.Vector3 | null>(null);
  const pointerTarget = useRef({ x: 0, y: 0 });
  const pointerSmooth = useRef({ x: 0, y: 0 });
  const homeInitializedRef = useRef(false);

  // Subtle mouse tracking for Home gallery parallax
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (window.innerWidth === 0 || window.innerHeight === 0) return;
      pointerTarget.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerTarget.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  const computeHomeFraming = () => {
    const persp = camera as THREE.PerspectiveCamera;
    const vFov = THREE.MathUtils.degToRad(persp.fov || 35);
    const aspect = Math.max(0.5, size.width / Math.max(1, size.height));
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    // Fit full 7-piece sculptural lineup (~9.3 units wide) with generous gallery margins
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

    // Frame inside the visible studio workspace safe area (excluding 240px left + 260px right + 48px top)
    const visibleW = Math.max(300, size.width - LEFT_PANEL_W - RIGHT_PANEL_W);
    const visibleH = Math.max(300, size.height - TOP_BAR_H);

    const persp = camera as THREE.PerspectiveCamera;
    const vFov = THREE.MathUtils.degToRad(persp.fov || 35);
    const fullAspect = Math.max(0.4, size.width / Math.max(1, size.height));
    const fullHFov = 2 * Math.atan(Math.tan(vFov / 2) * fullAspect);

    // Effective FOV available inside the unobstructed center studio pane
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
      const dist = Math.max(1.9, Math.max(distH, distW) * 1.24);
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
          isCoaster ? 0.82 : isLowProfile ? 0.62 : 0.46,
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

  // Cancel scripted studio glide if the user grabs OrbitControls in studio mode
  useEffect(() => {
    const orbit = controls as OrbitControlsImpl | null;
    if (!orbit) return;
    const onStart = () => {
      if (usePackagingStore.getState().appScreen === 'studio') {
        targetPos.current = null;
        targetLook.current = null;
      }
    };
    orbit.addEventListener('start', onStart);
    return () => orbit.removeEventListener('start', onStart);
  }, [controls]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const orbit = controls as OrbitControlsImpl | null;
    const isHomeActive =
      appScreen === 'home' ||
      (appScreen === 'transitioning' && transitionDirection === 'to-home');

    if (isHomeActive) {
      // Ultra-smooth gallery parallax following cursor + subtle ambient drift
      const pStep = 1 - Math.exp(-3.2 * dt);
      pointerSmooth.current.x = THREE.MathUtils.lerp(
        pointerSmooth.current.x,
        pointerTarget.current.x,
        pStep
      );
      pointerSmooth.current.y = THREE.MathUtils.lerp(
        pointerSmooth.current.y,
        pointerTarget.current.y,
        pStep
      );

      const t = state.clock.elapsedTime;
      const { pos: basePos, look: baseLook } = computeHomeFraming();
      const desiredPos = basePos.clone();
      desiredPos.x += -pointerSmooth.current.x * 0.55 + Math.sin(t * 0.26) * 0.16;
      desiredPos.y += -pointerSmooth.current.y * 0.18 + Math.cos(t * 0.2) * 0.05;

      const camStep = 1 - Math.exp(-4.5 * dt);
      camera.position.lerp(desiredPos, camStep);
      if (orbit) {
        orbit.target.lerp(baseLook, camStep);
        orbit.update();
      } else {
        camera.lookAt(baseLook);
      }
      return;
    }

    // Studio / transitioning-to-studio smooth camera glide
    if (!targetPos.current || !targetLook.current) return;
    const step = 1 - Math.exp(-5.4 * dt);

    camera.position.lerp(targetPos.current, step);
    if (orbit) {
      orbit.target.lerp(targetLook.current, step);
      orbit.update();
    }

    if (camera.position.distanceTo(targetPos.current) < 0.012) {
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
  { keys: 'Espacio', desc: 'Alternar 3D Armado / Troquel Plano' },
  { keys: 'G', desc: 'Mostrar / ocultar Guía de diseño 3D' },
  { keys: 'R', desc: 'Resetear y centrar cámara (3/4)' },
  { keys: '1 – 5', desc: 'Vistas: 3/4, Frente, Dorso, Lateral, Superior' },
];

export function StudioScene() {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const transitionDirection = usePackagingStore((s) => s.transitionDirection);
  const formatId = usePackagingStore((s) => s.formatId);
  const studioBg = usePackagingStore((s) => s.studioBg);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const foldProgress = usePackagingStore((s) => s.foldProgress);
  const viewMode = usePackagingStore((s) => s.viewMode);
  const showFloorGrid = usePackagingStore((s) => s.showFloorGrid);
  const requestCameraPreset = usePackagingStore((s) => s.requestCameraPreset);

  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const shortcutsRef = useRef<HTMLDivElement>(null);
  const cycloramaMeshRef = useRef<THREE.Mesh>(null);
  const gridGroupRef = useRef<THREE.Group>(null);

  const isStudio = appScreen === 'studio';
  const showHomeCollection = appScreen !== 'studio';
  const showStudioHero =
    appScreen === 'studio' ||
    (appScreen === 'transitioning' && transitionDirection === 'to-studio');

  const effectiveBg =
    appScreen === 'home' ||
    (appScreen === 'transitioning' && transitionDirection === 'to-home')
      ? HOME_GALLERY_BG
      : studioBg;

  const isLightBg = useMemo(() => isLightHex(effectiveBg), [effectiveBg]);
  const activeFormat = useMemo(() => getPackagingFormat(formatId), [formatId]);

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

  // Global keyboard shortcuts (studio hotkeys active in studio; Enter enters studio from home)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const state = usePackagingStore.getState();

      if (state.appScreen === 'home') {
        if (e.key === 'Enter') {
          e.preventDefault();
          state.enterStudio();
        }
        return;
      }

      if (state.appScreen !== 'studio') return;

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
    if (!isStudio) setShortcutsOpen(false);
  }, [isStudio]);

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
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#f8f9fa]">
      {/* Single Persistent WebGL Canvas shared seamlessly between Home & Studio */}
      <Canvas
        shadows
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

        {/* Home All-White Sculptural Collection (cleanly unmounted when appScreen === 'studio') */}
        {showHomeCollection && <HomeShowcase3D />}

        {/* Studio Active Packaging Renderer */}
        {showStudioHero && (
          <StudioHeroReveal>
            <PackagingRenderer isLightBg={isLightBg} />
          </StudioHeroReveal>
        )}

        {/* Infinite Perspective Cyclorama Studio Floor + Dual Shadows */}
        <InfiniteStudioFloor
          effectiveBg={effectiveBg}
          isLightBg={isLightBg}
          shadowScale={shadowScale}
          cycloramaMeshRef={cycloramaMeshRef}
        />

        <group ref={gridGroupRef}>
          {isStudio && showFloorGrid && (
            <Grid
              position={[0, 0.0004, 0]}
              args={[20, 20]}
              cellSize={0.5}
              cellThickness={0.5}
              cellColor={isLightBg ? '#c8cdd6' : '#323238'}
              sectionSize={2}
              sectionThickness={0.85}
              sectionColor={isLightBg ? '#aeb5c2' : '#44444d'}
              fadeDistance={14}
              fadeStrength={1.8}
              infiniteGrid
            />
          )}
        </group>

        <OrbitControls
          makeDefault
          enabled={isStudio}
          enableDamping
          dampingFactor={0.06}
          target={[0, 0.56, 0]}
          minDistance={0.65}
          maxDistance={36}
          maxPolarAngle={Math.PI / 2 - 0.03}
        />

        <CameraController />
        <StudioCaptureController
          cycloramaMeshRef={cycloramaMeshRef}
          gridGroupRef={gridGroupRef}
        />
      </Canvas>

      {/* Studio Viewport HUD Overlay (aligned inside unobstructed area between sidebars) */}
      <div className="pointer-events-none fixed top-12 bottom-0 left-[240px] right-[260px] z-20">
        {/* Top-left Viewport HUD: Format badge + Live dimensions + Fold phase */}
        <div
          className={`absolute top-3 left-3 flex flex-wrap items-center gap-1.5 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isStudio
              ? 'translate-y-0 opacity-100'
              : '-translate-y-4 opacity-0'
          }`}
        >
          <div className="flex items-center gap-2 rounded-md border border-[#383838]/90 bg-[#252525]/88 px-2.5 py-1 backdrop-blur-md shadow-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0d99ff]" />
            <span className="text-[11px] font-semibold text-[#ffffff]">
              {activeFormat.shortName}
            </span>
            <span className="text-[#555555]">|</span>
            <span className="text-[11px] font-medium text-[#ececec] tabular-nums">
              {dimensions.width} × {dimensions.height} × {dimensions.depth} mm
            </span>
            <span className="text-[#555555]">|</span>
            <span className="text-[11px] text-[#a1a1a1] tabular-nums">
              {dimensions.thickness.toFixed(2)} mm
            </span>
          </div>

          <div className="rounded-md border border-[#383838]/90 bg-[#252525]/88 px-2 py-1 text-[11px] text-[#a1a1a1] backdrop-blur-md shadow-md tabular-nums">
            {viewMode === 'dieline' && foldProgress < 0.02
              ? 'Troquel Plano'
              : `Plegado ${Math.round(foldProgress * 100)}%`}
          </div>
        </div>

        {/* Bottom-center Minimalist Translucent Camera Bar + Keyboard Shortcuts (?) */}
        <div
          ref={shortcutsRef}
          className={`absolute bottom-3 left-1/2 -translate-x-1/2 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isStudio
              ? 'pointer-events-auto translate-y-0 opacity-100'
              : 'pointer-events-none translate-y-12 opacity-0'
          }`}
        >
          {shortcutsOpen && isStudio && (
            <div className="absolute bottom-10 right-0 w-72 rounded-lg border border-[#3d3d3d] bg-[#252525]/95 p-3 shadow-2xl backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#ececec]">
                  Atajos de teclado
                </span>
                <span className="text-[9px] font-medium uppercase tracking-wider text-[#7a7a7a]">
                  Viewport 3D
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                {SHORTCUT_ITEMS.map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between gap-2 text-[10px]"
                  >
                    <span className="text-[#b8b8b8]">{item.desc}</span>
                    <kbd className="shrink-0 rounded border border-[#444444] bg-[#1a1a1c] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#ececec]">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-0.5 rounded-full border border-[#383838]/85 bg-[#222224]/82 px-1.5 py-1 backdrop-blur-md shadow-lg">
            {CAMERA_BUTTONS.map((btn) => (
              <button
                key={btn.id}
                type="button"
                title={`Vista ${btn.label} (Tecla ${btn.keyHint})`}
                onClick={() => requestCameraPreset(btn.id)}
                className="rounded-full px-2.5 py-1 text-[11px] font-medium text-[#b5b5b5] transition-colors hover:bg-[#353538] hover:text-white"
              >
                {btn.label}
              </button>
            ))}
            <div className="mx-1 h-3.5 w-px bg-[#3c3c40]" />
            <button
              type="button"
              onClick={() => requestCameraPreset('iso')}
              title="Centrar / Resetear cámara (Tecla R)"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#b5b5b5] transition-colors hover:bg-[#353538] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShortcutsOpen((v) => !v)}
              title="Atajos de teclado"
              aria-expanded={shortcutsOpen}
              className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                shortcutsOpen
                  ? 'bg-[#0d99ff] text-white'
                  : 'text-[#b5b5b5] hover:bg-[#353538] hover:text-white'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
