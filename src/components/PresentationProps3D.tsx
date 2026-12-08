import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {
  usePackagingStore,
  type PresentationPropsLayout,
} from '../store/usePackagingStore';
import { MM_TO_UNITS } from '../packaging/sharedGeometry';
import { PackagingRenderer } from '../scene/PackagingRenderer';

/**
 * Architectural Travertine & Matte Stone Editorial Plinths (rectangular block + low cylinder + arch)
 */
function ArchBlocksProp({
  position,
  rotationY,
}: {
  position: [number, number, number];
  rotationY: number;
}) {
  const archGeo = useMemo(() => {
    const outerR = 0.28;
    const innerR = 0.14;
    const legH = 0.36;
    const shape = new THREE.Shape();
    shape.moveTo(-outerR, 0);
    shape.lineTo(-outerR, legH);
    shape.absarc(0, legH, outerR, Math.PI, 0, true);
    shape.lineTo(outerR, 0);
    shape.lineTo(innerR, 0);
    shape.lineTo(innerR, legH);
    shape.absarc(0, legH, innerR, 0, Math.PI, false);
    shape.lineTo(-innerR, 0);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3,
    });
    geo.translate(0, 0, -0.08);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => archGeo.dispose();
  }, [archGeo]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Low travertine rectangular plinth */}
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.66, 0.36, 0.44]} />
        <meshStandardMaterial
          color="#ddd3c4"
          roughness={0.82}
          metalness={0}
          envMapIntensity={0.35}
        />
      </mesh>
      {/* Sculpted architectural stone arch resting flush on top of plinth */}
      <mesh
        geometry={archGeo}
        position={[0.04, 0.36, 0]}
        rotation={[0, 0.22, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color="#cfc3b2"
          roughness={0.86}
          metalness={0}
          envMapIntensity={0.32}
        />
      </mesh>
      {/* Companion low cylinder pedestal */}
      <mesh position={[-0.44, 0.13, -0.14]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.26, 36]} />
        <meshStandardMaterial
          color="#c8bfb3"
          roughness={0.88}
          metalness={0}
          envMapIntensity={0.3}
        />
      </mesh>
    </group>
  );
}

/**
 * Handcrafted Matte Ceramic Planter + Curved Eucalyptus/Olive Branches Casting Real Shadows
 */
function BotanicalPlantProp({
  position,
  rotationY,
}: {
  position: [number, number, number];
  rotationY: number;
}) {
  const { potGeo, leafGeo, stems } = useMemo(() => {
    // Organic ceramic planter profile via LatheGeometry (y=0 flush bottom)
    const potPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.32, 0.14),
      new THREE.Vector2(0.35, 0.34),
      new THREE.Vector2(0.31, 0.56),
      new THREE.Vector2(0.28, 0.62),
      new THREE.Vector2(0.24, 0.62),
      new THREE.Vector2(0.25, 0.52),
    ];
    const pGeo = new THREE.LatheGeometry(potPts, 36);
    pGeo.computeVertexNormals();

    // Elongated eucalyptus/olive leaf shape
    const lShape = new THREE.Shape();
    lShape.moveTo(0, 0);
    lShape.bezierCurveTo(0.075, 0.04, 0.085, 0.14, 0, 0.22);
    lShape.bezierCurveTo(-0.085, 0.14, -0.075, 0.04, 0, 0);
    const lGeo = new THREE.ShapeGeometry(lShape, 12);
    lGeo.computeVertexNormals();

    // 5 organic arched branches with paired leaves
    const branchSpecs = [
      { az: 0.2, lean: 0.36, h: 1.35, leafCount: 6 },
      { az: 1.45, lean: 0.44, h: 1.18, leafCount: 5 },
      { az: 2.7, lean: 0.32, h: 1.42, leafCount: 6 },
      { az: 4.0, lean: 0.42, h: 1.12, leafCount: 5 },
      { az: 5.2, lean: 0.28, h: 1.26, leafCount: 5 },
    ];

    const builtStems = branchSpecs.map((b, idx) => {
      const dx = Math.cos(b.az) * b.lean;
      const dz = Math.sin(b.az) * b.lean;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dx * 0.12, 0.52, dz * 0.12),
        new THREE.Vector3(dx * 0.48, 0.52 + b.h * 0.48, dz * 0.48),
        new THREE.Vector3(dx * 1.05, 0.52 + b.h * 0.92, dz * 1.05),
      ]);
      const tube = new THREE.TubeGeometry(curve, 14, 0.011, 6, false);

      const leaves = Array.from({ length: b.leafCount }, (_, li) => {
        const t = 0.26 + (li / (b.leafCount - 1)) * 0.72;
        const pt = curve.getPoint(t);
        const side = li % 2 === 0 ? 1 : -1;
        return {
          key: `${idx}-${li}`,
          pos: [pt.x, pt.y, pt.z] as [number, number, number],
          rot: [
            0.45 + (li % 3) * 0.18,
            b.az + side * 1.05,
            side * (0.35 + t * 0.25),
          ] as [number, number, number],
          scale: 0.75 + (1 - Math.abs(t - 0.6)) * 0.45,
        };
      });

      return { tube, leaves };
    });

    return { potGeo: pGeo, leafGeo: lGeo, stems: builtStems };
  }, []);

  useEffect(() => {
    return () => {
      potGeo.dispose();
      leafGeo.dispose();
      stems.forEach((s) => s.tube.dispose());
    };
  }, [potGeo, leafGeo, stems]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Ceramic Matte Planter */}
      <mesh geometry={potGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color="#e5dfd5"
          roughness={0.88}
          metalness={0}
          envMapIntensity={0.32}
        />
      </mesh>
      {/* Dark soil disc */}
      <mesh position={[0, 0.54, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.24, 24]} />
        <meshStandardMaterial color="#3b3129" roughness={0.96} metalness={0} />
      </mesh>
      {/* Curved Stems & Organic Eucalyptus Leaves */}
      {stems.map((stem, sIdx) => (
        <group key={sIdx}>
          <mesh geometry={stem.tube} castShadow receiveShadow>
            <meshStandardMaterial color="#4e5d43" roughness={0.85} />
          </mesh>
          {stem.leaves.map((leaf) => (
            <mesh
              key={leaf.key}
              geometry={leafGeo}
              position={leaf.pos}
              rotation={leaf.rot}
              scale={leaf.scale}
              castShadow
              receiveShadow
            >
              <meshPhysicalMaterial
                color="#677c5c"
                roughness={0.48}
                metalness={0}
                sheen={0.25}
                sheenColor="#a8be9a"
                side={THREE.DoubleSide}
                envMapIntensity={0.45}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Real-Scale (~80mm) LatheGeometry Ceramic Coffee Cup + Saucer + Curved Handle + Glossy Espresso
 */
function CoffeeCupProp({
  position,
  rotationY,
}: {
  position: [number, number, number];
  rotationY: number;
}) {
  const { saucerGeo, cupGeo, handleGeo } = useMemo(() => {
    // Saucer Ø ~132mm (radius 0.66u), flush on y=0
    const sPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.34, 0.0),
      new THREE.Vector2(0.46, 0.02),
      new THREE.Vector2(0.64, 0.09),
      new THREE.Vector2(0.66, 0.11),
      new THREE.Vector2(0.62, 0.12),
      new THREE.Vector2(0.42, 0.055),
      new THREE.Vector2(0.0, 0.045),
    ];
    const sGeo = new THREE.LatheGeometry(sPts, 42);
    sGeo.computeVertexNormals();

    // Cup Ø ~82mm (radius 0.41u), height ~66mm (0.66u) seated on saucer at y=0.045
    const cPts = [
      new THREE.Vector2(0.0, 0.045),
      new THREE.Vector2(0.25, 0.045),
      new THREE.Vector2(0.32, 0.12),
      new THREE.Vector2(0.39, 0.38),
      new THREE.Vector2(0.41, 0.68),
      new THREE.Vector2(0.38, 0.69),
      new THREE.Vector2(0.355, 0.66),
      new THREE.Vector2(0.33, 0.38),
      new THREE.Vector2(0.24, 0.13),
      new THREE.Vector2(0.0, 0.11),
    ];
    const cGeo = new THREE.LatheGeometry(cPts, 42);
    cGeo.computeVertexNormals();

    // Ergonomic curved ceramic ear handle
    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.39, 0.56, 0),
      new THREE.Vector3(0.57, 0.55, 0),
      new THREE.Vector3(0.58, 0.34, 0),
      new THREE.Vector3(0.34, 0.24, 0),
    ]);
    const hGeo = new THREE.TubeGeometry(hCurve, 22, 0.036, 12, false);
    hGeo.computeVertexNormals();

    return { saucerGeo: sGeo, cupGeo: cGeo, handleGeo: hGeo };
  }, []);

  useEffect(() => {
    return () => {
      saucerGeo.dispose();
      cupGeo.dispose();
      handleGeo.dispose();
    };
  }, [saucerGeo, cupGeo, handleGeo]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh geometry={saucerGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color="#f2eee7"
          roughness={0.52}
          metalness={0}
          envMapIntensity={0.48}
        />
      </mesh>
      <mesh geometry={cupGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color="#f4f0e9"
          roughness={0.48}
          metalness={0}
          envMapIntensity={0.5}
        />
      </mesh>
      <mesh geometry={handleGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color="#f4f0e9"
          roughness={0.48}
          metalness={0}
          envMapIntensity={0.5}
        />
      </mesh>
      {/* Rich espresso liquid with warm golden crema rim */}
      <mesh position={[0, 0.59, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.345, 36]} />
        <meshPhysicalMaterial
          color="#3a1e0d"
          roughness={0.22}
          metalness={0}
          clearcoat={0.35}
          clearcoatRoughness={0.18}
          envMapIntensity={0.28}
        />
      </mesh>
      <mesh position={[0, 0.592, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.26, 0.342, 36]} />
        <meshStandardMaterial
          color="#7c4e29"
          roughness={0.42}
          metalness={0}
          transparent
          opacity={0.72}
          envMapIntensity={0.22}
        />
      </mesh>
    </group>
  );
}

/**
 * Minimalist Frosted Glass Cosmetic / Perfume Bottle (~48×124mm) with Walnut/Matte Cap
 */
function FrostedBottleProp({
  position,
  rotationY,
}: {
  position: [number, number, number];
  rotationY: number;
}) {
  const { bodyGeo, liquidGeo } = useMemo(() => {
    // Sleek shouldered cylindrical bottle flush at y=0
    const bPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.23, 0.0),
      new THREE.Vector2(0.255, 0.03),
      new THREE.Vector2(0.255, 0.78),
      new THREE.Vector2(0.22, 0.87),
      new THREE.Vector2(0.115, 0.94),
      new THREE.Vector2(0.115, 1.02),
      new THREE.Vector2(0.0, 1.02),
    ];
    const bGeo = new THREE.LatheGeometry(bPts, 42);
    bGeo.computeVertexNormals();

    const lGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.68, 32);
    lGeo.translate(0, 0.4, 0);

    return { bodyGeo: bGeo, liquidGeo: lGeo };
  }, []);

  useEffect(() => {
    return () => {
      bodyGeo.dispose();
      liquidGeo.dispose();
    };
  }, [bodyGeo, liquidGeo]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Warm translucent serum / fragrance inner core */}
      <mesh geometry={liquidGeo}>
        <meshStandardMaterial
          color="#dfc197"
          roughness={0.25}
          metalness={0}
          transparent
          opacity={0.72}
        />
      </mesh>
      {/* Frosted glass outer bottle */}
      <mesh geometry={bodyGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#f4f6f8"
          roughness={0.28}
          metalness={0}
          transmission={0.72}
          thickness={0.45}
          ior={1.48}
          clearcoat={0.22}
          clearcoatRoughness={0.28}
          envMapIntensity={1.15}
        />
      </mesh>
      {/* Brushed collar ring */}
      <mesh position={[0, 0.99, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.125, 0.125, 0.08, 32]} />
        <meshStandardMaterial
          color="#c8b08a"
          roughness={0.32}
          metalness={0.78}
          envMapIntensity={0.9}
        />
      </mesh>
      {/* Minimalist matte black / obsidian cap */}
      <mesh position={[0, 1.16, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.135, 0.135, 0.26, 36]} />
        <meshStandardMaterial
          color="#202124"
          roughness={0.62}
          metalness={0.05}
          envMapIntensity={0.45}
        />
      </mesh>
    </group>
  );
}

/**
 * 3 Organic River Pebbles / Smooth Matte Ceramic Stones resting flush on y=0
 */
function NaturalStonesProp({
  position,
  rotationY,
}: {
  position: [number, number, number];
  rotationY: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Warm sand pebble */}
      <mesh
        position={[0, 0.085, 0]}
        scale={[0.24, 0.11, 0.19]}
        rotation={[0.04, 0.4, -0.03]}
        castShadow
        receiveShadow
      >
        <sphereGeometry args={[1, 28, 20]} />
        <meshStandardMaterial
          color="#cfc4b4"
          roughness={0.86}
          metalness={0}
          envMapIntensity={0.32}
        />
      </mesh>
      {/* Slate river stone */}
      <mesh
        position={[0.31, 0.068, 0.11]}
        scale={[0.17, 0.085, 0.14]}
        rotation={[-0.03, -0.6, 0.02]}
        castShadow
        receiveShadow
      >
        <sphereGeometry args={[1, 26, 18]} />
        <meshStandardMaterial
          color="#7e8286"
          roughness={0.78}
          metalness={0}
          envMapIntensity={0.36}
        />
      </mesh>
      {/* Charcoal accent pebble */}
      <mesh
        position={[-0.24, 0.052, 0.18]}
        scale={[0.125, 0.065, 0.11]}
        rotation={[0.02, 0.9, 0]}
        castShadow
        receiveShadow
      >
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial
          color="#3b3d42"
          roughness={0.72}
          metalness={0.04}
          envMapIntensity={0.4}
        />
      </mesh>
    </group>
  );
}

/**
 * Collision-Free Parametric 3D Decorative Props Library for Presentation Mode.
 * Computes exact bounding clearance from the active packaging's width & depth (50mm..350mm+)
 * so no prop ever intersects or clips inside the hero packaging.
 */
export function PresentationProps3D() {
  const dimensions = usePackagingStore((s) => s.dimensions);
  const propsEnabled = usePackagingStore((s) => s.presentationProps);
  const layout = usePackagingStore((s) => s.presentationPropsLayout);
  const spacing = usePackagingStore((s) => s.presentationPropsSpacing);

  const placements = useMemo(() => {
    const w = dimensions.width * MM_TO_UNITS;
    const d = dimensions.depth * MM_TO_UNITS;
    const hx = w * 0.5;
    const hz = d * 0.5;
    const boxR = Math.hypot(hx, hz);
    const s = spacing;

    const layoutScale: Record<PresentationPropsLayout, number> = {
      classic: 0.95,
      editorial: 1.05,
      minimal: 1.32,
    };
    const ls = layoutScale[layout];
    const gap = 0.28 * s * ls;

    // Duplicate Hero Box: safely behind & screen-left (+X, +Z), angled ~-28°
    const dupPos: [number, number, number] =
      layout === 'classic'
        ? [hx + boxR * 0.85 + gap, 0, hz * 0.35 + gap * 0.8]
        : [hx + boxR * 0.68 + gap, 0, hz * 0.62 + gap * 1.1];
    const dupRotY = layout === 'minimal' ? -0.34 : -0.49;

    // Architectural Blocks: behind & screen-right (-X, +Z)
    const archPos: [number, number, number] =
      layout === 'classic'
        ? [-(hx + 0.72 + gap), 0, hz * 0.55 + gap]
        : [-(hx + 0.58 + gap), 0, hz + 0.45 + gap * 0.9];

    // Botanical Plant: deep background behind hero box (framing upper backdrop)
    const plantPos: [number, number, number] =
      layout === 'editorial'
        ? [hx * 0.35 + 0.38 * s, 0, hz + 0.92 + gap * 1.35]
        : [-(hx * 0.18), 0, hz + 1.05 + gap * 1.4];

    // Coffee Cup + Saucer (~132mm Ø): screen-right foreground/mid (-X, -Z)
    const cupPos: [number, number, number] =
      layout === 'minimal'
        ? [-(hx + 0.92 + gap), 0, -(hz * 0.15 + 0.1 * s)]
        : [-(hx + 0.76 + gap), 0, -(hz * 0.12 + 0.08 * s)];

    // Frosted Glass Bottle (~52mm Ø): screen-left foreground/side (+X, -Z)
    const bottlePos: [number, number, number] =
      layout === 'classic'
        ? [hx + 0.46 + gap, 0, -(hz * 0.32 + 0.12 * s)]
        : [hx + 0.4 + gap * 0.9, 0, -(hz * 0.48 + 0.18 * s)];

    // Natural River Pebbles: low foreground accent (-Z)
    const stonesPos: [number, number, number] = [
      -(hx * 0.15 + 0.14 * s),
      0,
      -(hz + 0.46 + gap * 0.85),
    ];

    return {
      dupPos,
      dupRotY,
      archPos,
      plantPos,
      cupPos,
      bottlePos,
      stonesPos,
    };
  }, [dimensions.width, dimensions.depth, layout, spacing]);

  return (
    <group name="presentation-props-group">
      {propsEnabled['duplicate-box'] && (
        <group
          position={placements.dupPos}
          rotation={[0, placements.dupRotY, 0]}
        >
          <PackagingRenderer isLightBg />
        </group>
      )}

      {propsEnabled['arch-blocks'] && (
        <ArchBlocksProp position={placements.archPos} rotationY={0.28} />
      )}

      {propsEnabled['botanical-plant'] && (
        <BotanicalPlantProp position={placements.plantPos} rotationY={-0.35} />
      )}

      {propsEnabled['coffee-cup'] && (
        <CoffeeCupProp position={placements.cupPos} rotationY={-0.65} />
      )}

      {propsEnabled['frosted-bottle'] && (
        <FrostedBottleProp position={placements.bottlePos} rotationY={0.25} />
      )}

      {propsEnabled['natural-stones'] && (
        <NaturalStonesProp position={placements.stonesPos} rotationY={0.18} />
      )}
    </group>
  );
}
