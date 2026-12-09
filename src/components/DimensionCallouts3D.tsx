import { useMemo } from 'react';
import { Html, Line } from '@react-three/drei';
import { usePackagingStore } from '../store/usePackagingStore';
import { getPackagingFormat } from '../packaging/registry';
import { MM_TO_UNITS } from '../packaging/sharedGeometry';

interface DimensionCallouts3DProps {
  isLightBg: boolean;
}

/**
 * Crisp architectural millimeter dimension callouts on the studio floor & side axis.
 * - 3D Armado (foldProgress > 0.15): displays Width (W), Depth (D), and Height (H) in mm.
 * - Troquel Plano (foldProgress <= 0.15): adapts automatically to display total flat sheet W × H in mm.
 * Automatically hides during PNG export and outside Studio mode.
 */
export function DimensionCallouts3D({ isLightBg }: DimensionCallouts3DProps) {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const formatId = usePackagingStore((s) => s.formatId);
  const dimensions = usePackagingStore((s) => s.dimensions);
  const foldProgress = usePackagingStore((s) => s.foldProgress);
  const showDimensionGuides = usePackagingStore((s) => s.showDimensionGuides);
  const isExportingPng = usePackagingStore((s) => s.isExportingPng);

  const activeFormat = useMemo(() => getPackagingFormat(formatId), [formatId]);
  const layout = useMemo(
    () => activeFormat.computeLayout(dimensions),
    [activeFormat, dimensions]
  );

  if (appScreen !== 'studio' || !showDimensionGuides || isExportingPng) {
    return null;
  }

  const lineColor = isLightBg ? '#475569' : '#94a3b8';
  const extColor = isLightBg ? '#94a3b8' : '#52525b';
  const badgeClass = isLightBg
    ? 'bg-white/92 text-[#1e293b] border border-slate-300/90 shadow-[0_1px_4px_rgba(15,23,42,0.08)]'
    : 'bg-[#1c1c20]/90 text-[#e4e4e7] border border-[#3e3e46] shadow-[0_2px_8px_rgba(0,0,0,0.4)]';

  const isFlatDieline = foldProgress <= 0.15;

  if (isFlatDieline) {
    const flatWMm = Math.round(layout.boundingBox.width);
    const flatHMm = Math.round(layout.boundingBox.height);
    const fw = layout.boundingBox.width * MM_TO_UNITS;
    const fh = layout.boundingBox.height * MM_TO_UNITS;
    const hfw = fw * 0.5;
    const hfh = fh * 0.5;
    const offset = Math.max(0.22, Math.min(0.42, Math.max(fw, fh) * 0.075));
    const tick = 0.055;
    const gap = 0.05;
    const y = 0.005;

    return (
      <group name="dimension-callouts-3d">
        {/* Flat Sheet Total Width (bottom edge in top-down view) */}
        <Line
          points={[
            [-hfw, y, hfh + offset],
            [hfw, y, hfh + offset],
          ]}
          color={lineColor}
          lineWidth={1.15}
          transparent
          opacity={0.82}
        />
        <Line
          points={[
            [-hfw, y, hfh + gap],
            [-hfw, y, hfh + offset + tick],
          ]}
          color={extColor}
          lineWidth={0.9}
          transparent
          opacity={0.55}
        />
        <Line
          points={[
            [hfw, y, hfh + gap],
            [hfw, y, hfh + offset + tick],
          ]}
          color={extColor}
          lineWidth={0.9}
          transparent
          opacity={0.55}
        />
        <Html
          position={[0, y + 0.01, hfh + offset + 0.14]}
          center
          zIndexRange={[10, 0]}
        >
          <div
            className={`pointer-events-none select-none whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium tracking-tight tabular-nums backdrop-blur-sm ${badgeClass}`}
          >
            <span className="mr-1 opacity-60">Pliego</span>
            {flatWMm} mm
          </div>
        </Html>

        {/* Flat Sheet Total Height (left edge in top-down view) */}
        <Line
          points={[
            [-(hfw + offset), y, -hfh],
            [-(hfw + offset), y, hfh],
          ]}
          color={lineColor}
          lineWidth={1.15}
          transparent
          opacity={0.82}
        />
        <Line
          points={[
            [-(hfw + gap), y, -hfh],
            [-(hfw + offset + tick), y, -hfh],
          ]}
          color={extColor}
          lineWidth={0.9}
          transparent
          opacity={0.55}
        />
        <Line
          points={[
            [-(hfw + gap), y, hfh],
            [-(hfw + offset + tick), y, hfh],
          ]}
          color={extColor}
          lineWidth={0.9}
          transparent
          opacity={0.55}
        />
        <Html
          position={[-(hfw + offset + 0.22), y + 0.01, 0]}
          center
          zIndexRange={[10, 0]}
        >
          <div
            className={`pointer-events-none select-none whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium tracking-tight tabular-nums backdrop-blur-sm ${badgeClass}`}
          >
            {flatHMm} mm
          </div>
        </Html>
      </group>
    );
  }

  // 3D Armado Mode (foldProgress > 0.15)
  const w = dimensions.width * MM_TO_UNITS;
  const d = dimensions.depth * MM_TO_UNITS;
  const isCoaster =
    formatId === 'coaster-round' || formatId === 'coaster-square';
  const hUnits = isCoaster
    ? Math.max(dimensions.thickness * MM_TO_UNITS, 0.05)
    : dimensions.height * MM_TO_UNITS;
  const hLabel = isCoaster
    ? `${dimensions.thickness.toFixed(1)} mm`
    : `${dimensions.height} mm`;

  const hw = w * 0.5;
  const hd = d * 0.5;
  const offset = Math.max(0.17, Math.min(0.32, Math.max(w, d) * 0.15));
  const tick = 0.042;
  const gap = 0.038;
  const y = 0.004;

  const hLineX = hw + offset * 0.9;
  const hLineZ = -hd;

  return (
    <group name="dimension-callouts-3d">
      {/* Width (W mm) — Front edge on floor (-Z facing camera) */}
      <Line
        points={[
          [-hw, y, -(hd + offset)],
          [hw, y, -(hd + offset)],
        ]}
        color={lineColor}
        lineWidth={1.1}
        transparent
        opacity={0.8}
      />
      <Line
        points={[
          [-hw, y, -(hd + gap)],
          [-hw, y, -(hd + offset + tick)],
        ]}
        color={extColor}
        lineWidth={0.85}
        transparent
        opacity={0.5}
      />
      <Line
        points={[
          [hw, y, -(hd + gap)],
          [hw, y, -(hd + offset + tick)],
        ]}
        color={extColor}
        lineWidth={0.85}
        transparent
        opacity={0.5}
      />
      <Html
        position={[0, y + 0.01, -(hd + offset + 0.1)]}
        center
        zIndexRange={[10, 0]}
      >
        <div
          className={`pointer-events-none select-none whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-medium tracking-tight tabular-nums backdrop-blur-sm ${badgeClass}`}
        >
          <span className={`mr-1 font-semibold ${isLightBg ? 'text-[#00229E]' : 'text-[#7c9bff]'}`}>W</span>
          {dimensions.width} mm
        </div>
      </Html>

      {/* Depth (D mm) — Side edge on floor (-X visible in 3/4 view) */}
      <Line
        points={[
          [-(hw + offset), y, -hd],
          [-(hw + offset), y, hd],
        ]}
        color={lineColor}
        lineWidth={1.1}
        transparent
        opacity={0.8}
      />
      <Line
        points={[
          [-(hw + gap), y, -hd],
          [-(hw + offset + tick), y, -hd],
        ]}
        color={extColor}
        lineWidth={0.85}
        transparent
        opacity={0.5}
      />
      <Line
        points={[
          [-(hw + gap), y, hd],
          [-(hw + offset + tick), y, hd],
        ]}
        color={extColor}
        lineWidth={0.85}
        transparent
        opacity={0.5}
      />
      <Html
        position={[-(hw + offset + 0.14), y + 0.01, 0]}
        center
        zIndexRange={[10, 0]}
      >
        <div
          className={`pointer-events-none select-none whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-medium tracking-tight tabular-nums backdrop-blur-sm ${badgeClass}`}
        >
          <span className={`mr-1 font-semibold ${isLightBg ? 'text-[#00229E]' : 'text-[#7c9bff]'}`}>D</span>
          {dimensions.depth} mm
        </div>
      </Html>

      {/* Height (H mm) — Discreet vertical axis beside the packaging */}
      <Line
        points={[
          [hLineX, y, hLineZ],
          [hLineX, hUnits, hLineZ],
        ]}
        color={lineColor}
        lineWidth={1.1}
        transparent
        opacity={0.78}
      />
      <Line
        points={[
          [hLineX - tick * 0.85, y, hLineZ],
          [hLineX + tick * 0.85, y, hLineZ],
        ]}
        color={extColor}
        lineWidth={0.9}
        transparent
        opacity={0.6}
      />
      <Line
        points={[
          [hLineX - tick * 0.85, hUnits, hLineZ],
          [hLineX + tick * 0.85, hUnits, hLineZ],
        ]}
        color={extColor}
        lineWidth={0.9}
        transparent
        opacity={0.6}
      />
      <Html
        position={[hLineX + 0.15, Math.max(0.08, hUnits * 0.5), hLineZ]}
        center
        zIndexRange={[10, 0]}
      >
        <div
          className={`pointer-events-none select-none whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-medium tracking-tight tabular-nums backdrop-blur-sm ${badgeClass}`}
        >
          <span className={`mr-1 font-semibold ${isLightBg ? 'text-[#00229E]' : 'text-[#7c9bff]'}`}>H</span>
          {hLabel}
        </div>
      </Html>
    </group>
  );
}
