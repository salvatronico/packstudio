import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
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
import {
  registerStudioCaptureHandler,
  type PngCaptureOptions,
} from '../utils/studioCaptureBridge';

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
  grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function StudioSoftboxEnvironment({ studioBg }: { studioBg: string }) {
  const floorBounceColor = useMemo(() => {
    const c = new THREE.Color(studioBg);
    return `#${c.lerp(new THREE.Color('#ffffff'), 0.25).getHexString()}`;
  }, [studioBg]);

  return (
    <Environment resolution={256} frames={1}>
      <Lightformer
        form="rect"
        intensity={0.62}
        position={[0, 8.5, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[14, 14, 1]}
        color="#fafbfd"
      />
      <Lightformer
        form="rect"
        intensity={1.08}
        position={[-6.5, 5.2, -5.5]}
        target={[0, 0.5, 0]}
        scale={[9, 6.5, 1]}
        color="#fff6ec"
      />
      <Lightformer
        form="rect"
        intensity={0.52}
        position={[7.5, 3.6, -2.5]}
        target={[0, 0.5, 0]}
        scale={[10, 6.5, 1]}
        color="#e8f0ff"
      />
      <Lightformer
        form="rect"
        intensity={0.44}
        position={[1.5, 4.2, 7.5]}
        target={[0, 0.5, 0]}
        scale={[10, 5, 1]}
        color="#fff7ee"
      />
      <Lightformer
        form="rect"
        intensity={0.34}
        position={[0, -4.5, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[18, 18, 1]}
        color={floorBounceColor}
      />
    </Environment>
  );
}

function InfiniteStudioFloor({
  studioBg,
  isLightBg,
  shadowScale,
  cycloramaMeshRef,
}: {
  studioBg: string;
  isLightBg: boolean;
  shadowScale: number;
  cycloramaMeshRef: RefObject<THREE.Mesh | null>;
}) {
  const alphaMap = useMemo(() => createRadialFadeAlphaMap(), []);

  useEffect(() => {
    return () => alphaMap.dispose();
  }, [alphaMap]);

  const floorTone = useMemo(() => {
    const bg = new THREE.Color(studioBg);
    const target = isLightBg
      ? new THREE.Color('#ffffff')
      : new THREE.Color('#343740');
    return `#${bg.clone().lerp(target, isLightBg ? 0.55 : 0.22).getHexString()}`;
  }, [studioBg, isLightBg]);

  return (
    <group>
      <mesh
        ref={cycloramaMeshRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.0012, 0]}
      >
        <circleGeometry args={[30, 64]} />
        <meshStandardMaterial
          color={floorTone}
          roughness={0.96}
          metalness={0}
          envMapIntensity={0.18}
          transparent
          opacity={isLightBg ? 0.85 : 0.72}
          alphaMap={alphaMap}
          depthWrite={false}
        />
      </mesh>

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.0001, 0]}
        receiveShadow
      >
        <planeGeometry args={[28, 28]} />
        <shadowMaterial
          transparent
          opacity={isLightBg ? 0.14 : 0.24}
          color={isLightBg ? '#1e2533' : '#000000'}
        />
      </mesh>

      <ContactShadows
        position={[0, 0.0006, 0]}
        opacity={isLightBg ? 0.36 : 0.52}
        scale={shadowScale}
        blur={2.2}
        far={3.6}
        resolution={512}
        color={isLightBg ? '#1e2533' : '#000000'}
      />
    </group>
  );
}

/**
 * Registers an on-demand HD WebGL capture handler supporting 1x / 2x / 3x resolution
 * and true alpha transparent PNG export without disturbing the live viewport.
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
        // Compute safe high-resolution DPR capped by GPU max renderbuffer size (4096px)
        const maxSide = Math.max(size.width, size.height, 1);
        const safeScale = Math.min(opts.scale, 4096 / maxSide);
        gl.setPixelRatio(Math.max(1, safeScale));
        gl.setSize(size.width, size.height, false);

        // Always hide CAD floor dimension ticks in rendered marketing PNG mockups
        if (dimGuidesObj) dimGuidesObj.visible = false;

        if (opts.background === 'transparent') {
          scene.background = null;
          scene.fog = null;
          gl.setClearColor(0x000000, 0);
          if (cycloramaMeshRef.current) cycloramaMeshRef.current.visible = false;
          if (gridGroupRef.current) gridGroupRef.current.visible = false;
        }

        gl.render(scene, camera);

        const dataUrl = gl.domElement.toDataURL('image/png');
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

function CameraController() {
  const cameraRequest = usePackagingStore((s) => s.cameraRequest);
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const { camera, controls, size } = useThree();

  const targetPos = useRef<THREE.Vector3 | null>(null);
  const targetLook = useRef<THREE.Vector3 | null>(null);
  const initializedRef = useRef(false);

  const computeFraming = (preset: CameraPreset) => {
    const format = getPackagingFormat(formatId);
    const layout = format.computeLayout(dimensions);
    const w = dimensions.width * MM_TO_UNITS;
    const h = dimensions.height * MM_TO_UNITS;
    const d = dimensions.depth * MM_TO_UNITS;

    const persp = camera as THREE.PerspectiveCamera;
    const vFov = THREE.MathUtils.degToRad(persp.fov || 35);
    const aspect = Math.max(0.4, size.width / Math.max(1, size.height));
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    const isCoaster =
      formatId === 'coaster-round' || formatId === 'coaster-square';
    const effectiveH = isCoaster ? Math.max(w, d) * 0.25 : h;
    const centerY = effectiveH * 0.5;
    const look = new THREE.Vector3(0, centerY, 0);
    const pos = new THREE.Vector3();

    if (preset === 'top') {
      const flatW = layout.boundingBox.width * MM_TO_UNITS;
      const flatH = layout.boundingBox.height * MM_TO_UNITS;
      const distH = (flatH * 0.5) / Math.tan(vFov / 2);
      const distW = (flatW * 0.5) / Math.tan(hFov / 2);
      const dist = Math.max(1.8, Math.max(distH, distW) * 1.22);
      look.set(0, 0, 0);
      pos.set(0, dist, 0.015);
      return { pos, look };
    }

    const radius = Math.hypot(w, effectiveH, d) * 0.5;
    const limitingHalfFov = Math.min(vFov, hFov) / 2;
    const dist = Math.max(1.4, (radius / Math.sin(limitingHalfFov)) * 1.52);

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

  useEffect(() => {
    if (initializedRef.current || size.width === 0 || size.height === 0) return;
    initializedRef.current = true;
    const { pos, look } = computeFraming('iso');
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

  useEffect(() => {
    if (!cameraRequest) return;
    const { pos, look } = computeFraming(cameraRequest.preset);
    targetPos.current = pos;
    targetLook.current = look;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraRequest]);

  useEffect(() => {
    const orbit = controls as OrbitControlsImpl | null;
    if (!orbit) return;
    const onStart = () => {
      targetPos.current = null;
      targetLook.current = null;
    };
    orbit.addEventListener('start', onStart);
    return () => {
      orbit.removeEventListener('start', onStart);
    };
  }, [controls]);

  useFrame((_, delta) => {
    if (!targetPos.current || !targetLook.current) return;
    const orbit = controls as OrbitControlsImpl | null;
    const step = 1 - Math.exp(-5.5 * Math.min(delta, 0.05));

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

  const isLightBg = useMemo(() => isLightHex(studioBg), [studioBg]);
  const activeFormat = useMemo(() => getPackagingFormat(formatId), [formatId]);

  const hemiGroundColor = useMemo(() => {
    const c = new THREE.Color(studioBg);
    return `#${c.lerp(new THREE.Color('#ffffff'), isLightBg ? 0.35 : 0.1).getHexString()}`;
  }, [studioBg, isLightBg]);

  const shadowScale = useMemo(() => {
    const maxFootprint = Math.max(dimensions.width, dimensions.depth) * MM_TO_UNITS;
    return Math.max(10, maxFootprint * 5.2);
  }, [dimensions.width, dimensions.depth]);

  const toneMapping =
    THREE.AgXToneMapping !== undefined
      ? THREE.AgXToneMapping
      : THREE.ACESFilmicToneMapping;

  // Global Figma-style keyboard shortcuts (safely ignored while typing in inputs)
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

      if (e.code === 'Space') {
        e.preventDefault();
        state.animateToViewMode(state.viewMode === 'dieline' ? '3d' : 'dieline', 1200);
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

  // Close shortcuts popover on outside click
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
    <div className="relative flex-1 h-full w-full overflow-hidden bg-[#1e1e1e]">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [-2.2, 1.8, -2.5], fov: 35, near: 0.05, far: 160 }}
        gl={{
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
          toneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        <color attach="background" args={[studioBg]} />
        <fog attach="fog" args={[studioBg, 18, 44]} />

        <hemisphereLight
          args={['#ffffff', hemiGroundColor, isLightBg ? 0.78 : 0.54]}
        />
        <directionalLight
          position={[-4.5, 8.0, -4.4]}
          intensity={1.2}
          color="#fffcf7"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-near={1}
          shadow-camera-far={42}
          shadow-camera-left={-10}
          shadow-camera-right={10}
          shadow-camera-top={10}
          shadow-camera-bottom={-10}
          shadow-bias={-0.0002}
          shadow-normalBias={0.02}
          shadow-radius={4}
        />

        <StudioSoftboxEnvironment studioBg={studioBg} />

        {/* Format-agnostic 3D Packaging Engine */}
        <PackagingRenderer isLightBg={isLightBg} />

        {/* Infinite Perspective Cyclorama Studio Floor + Dual Shadows */}
        <InfiniteStudioFloor
          studioBg={studioBg}
          isLightBg={isLightBg}
          shadowScale={shadowScale}
          cycloramaMeshRef={cycloramaMeshRef}
        />

        <group ref={gridGroupRef}>
          {showFloorGrid && (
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
          enableDamping
          dampingFactor={0.06}
          target={[0, 0.75, 0]}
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

      {/* Top-left Viewport HUD: Format badge + Live dimensions + Fold phase */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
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
        className="absolute bottom-3 left-1/2 z-30 -translate-x-1/2"
      >
        {shortcutsOpen && (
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
  );
}
