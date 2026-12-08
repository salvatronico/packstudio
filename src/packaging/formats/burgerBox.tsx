import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type {
  DielineLayout,
  DielinePanelSpec,
  PackagingDimensions,
  PackagingFormat,
  PackagingFormatComponentProps,
  Point2D,
} from '../types';
import {
  ArticulatedPanel,
  BaseDimensionGuides,
  buildAllPanelGeometries,
  clamp,
  disposeAllPanelGeometries,
  groundAndCenterAssembly,
  MM_TO_UNITS,
  normalizePanelsToOrigin,
  sampleArc,
  smoothstep,
  updateDielineGuideLineOpacity,
} from '../sharedGeometry';

/**
 * Pure mathematical layout for a 1-piece Clamshell Burger / Takeout Box:
 * - Bottom tray (base + 4 walls + 4 corner locking ears)
 * - Hinged clamshell lid dome (lidBack + topLid slightly wider by +2*T + lidLeft/lidRight/lidFront + 4 lid ears + front locking tab)
 */
export function computeBurgerBoxLayout(
  input: PackagingDimensions
): DielineLayout {
  const W = Math.max(80, input.width);
  const H = Math.max(45, input.height);
  const D = Math.max(80, input.depth);
  const T = Math.max(0.45, input.thickness);

  const hTray = Math.round(H * 0.46);
  const hLid = H - hTray;
  // Lid dome sits cleanly over the tray rim with subtle 2*T tolerance
  const lidClearanceMm = Math.max(1.2, T * 2.2);
  const wLid = W + lidClearanceMm;
  const dLid = D + lidClearanceMm;

  const trayEarLen = clamp(hTray * 0.88, 16, W * 0.34);
  const trayEarChamfer = clamp(hTray * 0.22, 3, 10);

  const lidEarLen = clamp(hLid * 0.86, 16, wLid * 0.34);
  const lidEarChamfer = clamp(hLid * 0.22, 3, 10);

  const tabW = clamp(wLid * 0.34, 24, 56);
  const tabH = clamp(Math.min(hTray * 0.45, 16), 10, 18);
  const tabRad = clamp(tabH * 0.35, 2.5, 5);

  const yBackTrayEnd = -D / 2 - hTray;
  const yLidBackEnd = yBackTrayEnd - hLid;
  const yTopLidEnd = yLidBackEnd - dLid;
  const yLidFrontEnd = yTopLidEnd - hLid;

  const panelList: DielinePanelSpec[] = [
    // --- BOTTOM TRAY ---
    {
      id: 'base',
      label: 'Base Bandeja (Ancla)',
      rect: { x: 0, y: 0, w: W, h: D },
      pivot2D: { x: 0, y: 0 },
      contourLocal: [
        { x: -W / 2, y: -D / 2 },
        { x: W / 2, y: -D / 2 },
        { x: W / 2, y: D / 2 },
        { x: -W / 2, y: D / 2 },
      ],
      cutPolylinesLocal: [],
      creaseLinesLocal: [
        [{ x: -W / 2, y: -D / 2 }, { x: W / 2, y: -D / 2 }],
        [{ x: -W / 2, y: D / 2 }, { x: W / 2, y: D / 2 }],
        [{ x: -W / 2, y: -D / 2 }, { x: -W / 2, y: D / 2 }],
        [{ x: W / 2, y: -D / 2 }, { x: W / 2, y: D / 2 }],
      ],
      guide: {
        title: 'BASE',
        showArrow: true,
        fillHex: '#f1f5f9',
        accentHex: '#475569',
      },
      artworkRole: 'bottom',
    },
    {
      id: 'trayLeft',
      label: 'Bandeja Lat. Der.',
      rect: { x: 0, y: 0, w: hTray, h: D },
      pivot2D: { x: -W / 2, y: 0 },
      contourLocal: [
        { x: -hTray, y: -D / 2 },
        { x: 0, y: -D / 2 },
        { x: 0, y: D / 2 },
        { x: -hTray, y: D / 2 },
      ],
      cutPolylinesLocal: [[{ x: -hTray, y: -D / 2 }, { x: -hTray, y: D / 2 }]],
      creaseLinesLocal: [
        [{ x: -hTray + 1, y: -D / 2 }, { x: -1, y: -D / 2 }],
        [{ x: -hTray + 1, y: D / 2 }, { x: -1, y: D / 2 }],
      ],
      guide: {
        title: 'LAT. BASE DER',
        showArrow: true,
        rotationDeg: -90,
        fillHex: '#fef3c7',
        accentHex: '#b45309',
      },
      artworkRole: 'sideRight',
    },
    {
      id: 'trayLeftFrontEar',
      label: 'Aleta Base Fr. Der.',
      rect: { x: 0, y: 0, w: hTray, h: trayEarLen },
      pivot2D: { x: -W / 2, y: D / 2 },
      contourLocal: [
        { x: -1, y: 0 },
        { x: -1, y: trayEarLen - trayEarChamfer },
        { x: -trayEarChamfer, y: trayEarLen },
        { x: -hTray + trayEarChamfer, y: trayEarLen },
        { x: -hTray + 1, y: trayEarLen - trayEarChamfer * 0.5 },
        { x: -hTray + 1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -1, y: 0 },
          { x: -1, y: trayEarLen - trayEarChamfer },
          { x: -trayEarChamfer, y: trayEarLen },
          { x: -hTray + trayEarChamfer, y: trayEarLen },
          { x: -hTray + 1, y: trayEarLen - trayEarChamfer * 0.5 },
          { x: -hTray + 1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'ALETA',
        showArrow: false,
        subtle: true,
        fillHex: '#fef9c3',
        accentHex: '#a16207',
      },
      artworkRole: 'flap',
    },
    {
      id: 'trayLeftBackEar',
      label: 'Aleta Base Tr. Der.',
      rect: { x: 0, y: 0, w: hTray, h: trayEarLen },
      pivot2D: { x: -W / 2, y: -D / 2 },
      contourLocal: [
        { x: -hTray + 1, y: 0 },
        { x: -hTray + 1, y: -(trayEarLen - trayEarChamfer * 0.5) },
        { x: -hTray + trayEarChamfer, y: -trayEarLen },
        { x: -trayEarChamfer, y: -trayEarLen },
        { x: -1, y: -(trayEarLen - trayEarChamfer) },
        { x: -1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -hTray + 1, y: 0 },
          { x: -hTray + 1, y: -(trayEarLen - trayEarChamfer * 0.5) },
          { x: -hTray + trayEarChamfer, y: -trayEarLen },
          { x: -trayEarChamfer, y: -trayEarLen },
          { x: -1, y: -(trayEarLen - trayEarChamfer) },
          { x: -1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'ALETA',
        showArrow: false,
        subtle: true,
        fillHex: '#fef9c3',
        accentHex: '#a16207',
      },
      artworkRole: 'flap',
    },
    {
      id: 'trayRight',
      label: 'Bandeja Lat. Izq.',
      rect: { x: 0, y: 0, w: hTray, h: D },
      pivot2D: { x: W / 2, y: 0 },
      contourLocal: [
        { x: 0, y: -D / 2 },
        { x: hTray, y: -D / 2 },
        { x: hTray, y: D / 2 },
        { x: 0, y: D / 2 },
      ],
      cutPolylinesLocal: [[{ x: hTray, y: -D / 2 }, { x: hTray, y: D / 2 }]],
      creaseLinesLocal: [
        [{ x: 1, y: -D / 2 }, { x: hTray - 1, y: -D / 2 }],
        [{ x: 1, y: D / 2 }, { x: hTray - 1, y: D / 2 }],
      ],
      guide: {
        title: 'LAT. BASE IZQ',
        showArrow: true,
        rotationDeg: 90,
        fillHex: '#dcfce7',
        accentHex: '#15803d',
      },
      artworkRole: 'sideLeft',
    },
    {
      id: 'trayRightFrontEar',
      label: 'Aleta Base Fr. Izq.',
      rect: { x: 0, y: 0, w: hTray, h: trayEarLen },
      pivot2D: { x: W / 2, y: D / 2 },
      contourLocal: [
        { x: hTray - 1, y: 0 },
        { x: hTray - 1, y: trayEarLen - trayEarChamfer * 0.5 },
        { x: hTray - trayEarChamfer, y: trayEarLen },
        { x: trayEarChamfer, y: trayEarLen },
        { x: 1, y: trayEarLen - trayEarChamfer },
        { x: 1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: hTray - 1, y: 0 },
          { x: hTray - 1, y: trayEarLen - trayEarChamfer * 0.5 },
          { x: hTray - trayEarChamfer, y: trayEarLen },
          { x: trayEarChamfer, y: trayEarLen },
          { x: 1, y: trayEarLen - trayEarChamfer },
          { x: 1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'ALETA',
        showArrow: false,
        subtle: true,
        fillHex: '#ecfdf5',
        accentHex: '#047857',
      },
      artworkRole: 'flap',
    },
    {
      id: 'trayRightBackEar',
      label: 'Aleta Base Tr. Izq.',
      rect: { x: 0, y: 0, w: hTray, h: trayEarLen },
      pivot2D: { x: W / 2, y: -D / 2 },
      contourLocal: [
        { x: 1, y: 0 },
        { x: 1, y: -(trayEarLen - trayEarChamfer) },
        { x: trayEarChamfer, y: -trayEarLen },
        { x: hTray - trayEarChamfer, y: -trayEarLen },
        { x: hTray - 1, y: -(trayEarLen - trayEarChamfer * 0.5) },
        { x: hTray - 1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: 1, y: 0 },
          { x: 1, y: -(trayEarLen - trayEarChamfer) },
          { x: trayEarChamfer, y: -trayEarLen },
          { x: hTray - trayEarChamfer, y: -trayEarLen },
          { x: hTray - 1, y: -(trayEarLen - trayEarChamfer * 0.5) },
          { x: hTray - 1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'ALETA',
        showArrow: false,
        subtle: true,
        fillHex: '#ecfdf5',
        accentHex: '#047857',
      },
      artworkRole: 'flap',
    },
    {
      id: 'trayFront',
      label: 'Frente Bandeja',
      rect: { x: 0, y: 0, w: W, h: hTray },
      pivot2D: { x: 0, y: D / 2 },
      contourLocal: [
        { x: -W / 2, y: 0 },
        { x: W / 2, y: 0 },
        { x: W / 2, y: hTray },
        { x: -W / 2, y: hTray },
      ],
      cutPolylinesLocal: [
        [
          { x: -W / 2, y: 0 },
          { x: -W / 2, y: hTray },
          { x: W / 2, y: hTray },
          { x: W / 2, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'FRENTE BASE',
        showArrow: true,
        rotationDeg: 180,
        fillHex: '#e0f2fe',
        accentHex: '#0369a1',
      },
      artworkRole: 'top',
    },
    {
      id: 'trayBack',
      label: 'Dorso Bandeja',
      rect: { x: 0, y: 0, w: W, h: hTray },
      pivot2D: { x: 0, y: -D / 2 },
      contourLocal: [
        { x: -W / 2, y: -hTray },
        { x: W / 2, y: -hTray },
        { x: W / 2, y: 0 },
        { x: -W / 2, y: 0 },
      ],
      cutPolylinesLocal: [
        [{ x: -W / 2, y: 0 }, { x: -W / 2, y: -hTray }],
        [{ x: W / 2, y: 0 }, { x: W / 2, y: -hTray }],
      ],
      creaseLinesLocal: [[{ x: -W / 2, y: -hTray }, { x: W / 2, y: -hTray }]],
      guide: {
        title: 'DORSO BASE',
        showArrow: true,
        fillHex: '#e0e7ff',
        accentHex: '#4338ca',
      },
      artworkRole: 'back',
    },

    // --- CLAMSHELL LID DOME ---
    {
      id: 'lidBack',
      label: 'Dorso Tapa',
      rect: { x: 0, y: 0, w: wLid, h: hLid },
      pivot2D: { x: 0, y: yBackTrayEnd },
      contourLocal: [
        { x: -wLid / 2, y: -hLid },
        { x: wLid / 2, y: -hLid },
        { x: W / 2, y: 0 },
        { x: -W / 2, y: 0 },
      ],
      cutPolylinesLocal: [
        [{ x: -W / 2, y: 0 }, { x: -wLid / 2, y: -hLid }],
        [{ x: W / 2, y: 0 }, { x: wLid / 2, y: -hLid }],
      ],
      creaseLinesLocal: [[{ x: -wLid / 2, y: -hLid }, { x: wLid / 2, y: -hLid }]],
      guide: {
        title: 'DORSO TAPA',
        showArrow: true,
        fillHex: '#ede9fe',
        accentHex: '#6d28d9',
      },
      artworkRole: 'back',
    },
    {
      id: 'topLid',
      label: 'Tapa Superior',
      rect: { x: 0, y: 0, w: wLid, h: dLid },
      pivot2D: { x: 0, y: yLidBackEnd },
      contourLocal: [
        { x: -wLid / 2, y: -dLid },
        { x: wLid / 2, y: -dLid },
        { x: wLid / 2, y: 0 },
        { x: -wLid / 2, y: 0 },
      ],
      cutPolylinesLocal: [],
      creaseLinesLocal: [
        [{ x: -wLid / 2, y: -dLid }, { x: wLid / 2, y: -dLid }],
        [{ x: -wLid / 2, y: -dLid }, { x: -wLid / 2, y: 0 }],
        [{ x: wLid / 2, y: -dLid }, { x: wLid / 2, y: 0 }],
      ],
      guide: {
        title: 'TAPA BURGER',
        showArrow: true,
        rotationDeg: 180,
        fillHex: '#dbeafe',
        accentHex: '#1d4ed8',
      },
      artworkRole: 'hero',
    },
    {
      id: 'lidLeft',
      label: 'Tapa Lat. Der.',
      rect: { x: 0, y: 0, w: hLid, h: dLid },
      pivot2D: { x: -wLid / 2, y: yLidBackEnd },
      contourLocal: [
        { x: -hLid, y: -dLid },
        { x: 0, y: -dLid },
        { x: 0, y: 0 },
        { x: -hLid, y: 0 },
      ],
      cutPolylinesLocal: [[{ x: -hLid, y: -dLid }, { x: -hLid, y: 0 }]],
      creaseLinesLocal: [
        [{ x: -hLid + 1, y: -dLid }, { x: -1, y: -dLid }],
        [{ x: -hLid + 1, y: 0 }, { x: -1, y: 0 }],
      ],
      guide: {
        title: 'LAT. TAPA DER',
        showArrow: true,
        rotationDeg: -90,
        fillHex: '#fef3c7',
        accentHex: '#b45309',
      },
      artworkRole: 'sideRight',
    },
    {
      id: 'lidLeftFrontEar',
      label: 'Aleta Tapa Fr. Der.',
      rect: { x: 0, y: 0, w: hLid, h: lidEarLen },
      pivot2D: { x: -wLid / 2, y: yTopLidEnd },
      contourLocal: [
        { x: -hLid + 1, y: 0 },
        { x: -hLid + 1, y: -(lidEarLen - lidEarChamfer * 0.5) },
        { x: -hLid + lidEarChamfer, y: -lidEarLen },
        { x: -lidEarChamfer, y: -lidEarLen },
        { x: -1, y: -(lidEarLen - lidEarChamfer) },
        { x: -1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -hLid + 1, y: 0 },
          { x: -hLid + 1, y: -(lidEarLen - lidEarChamfer * 0.5) },
          { x: -hLid + lidEarChamfer, y: -lidEarLen },
          { x: -lidEarChamfer, y: -lidEarLen },
          { x: -1, y: -(lidEarLen - lidEarChamfer) },
          { x: -1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'ALETA',
        showArrow: false,
        subtle: true,
        fillHex: '#fef9c3',
        accentHex: '#a16207',
      },
      artworkRole: 'flap',
    },
    {
      id: 'lidLeftBackEar',
      label: 'Aleta Tapa Tr. Der.',
      rect: { x: 0, y: 0, w: hLid, h: lidEarLen },
      pivot2D: { x: -wLid / 2, y: yLidBackEnd },
      contourLocal: [
        { x: -1, y: 0 },
        { x: -1, y: lidEarLen - lidEarChamfer },
        { x: -lidEarChamfer, y: lidEarLen },
        { x: -hLid + lidEarChamfer, y: lidEarLen },
        { x: -hLid + 1, y: lidEarLen - lidEarChamfer * 0.5 },
        { x: -hLid + 1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -1, y: 0 },
          { x: -1, y: lidEarLen - lidEarChamfer },
          { x: -lidEarChamfer, y: lidEarLen },
          { x: -hLid + lidEarChamfer, y: lidEarLen },
          { x: -hLid + 1, y: lidEarLen - lidEarChamfer * 0.5 },
          { x: -hLid + 1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'ALETA',
        showArrow: false,
        subtle: true,
        fillHex: '#fef9c3',
        accentHex: '#a16207',
      },
      artworkRole: 'flap',
    },
    {
      id: 'lidRight',
      label: 'Tapa Lat. Izq.',
      rect: { x: 0, y: 0, w: hLid, h: dLid },
      pivot2D: { x: wLid / 2, y: yLidBackEnd },
      contourLocal: [
        { x: 0, y: -dLid },
        { x: hLid, y: -dLid },
        { x: hLid, y: 0 },
        { x: 0, y: 0 },
      ],
      cutPolylinesLocal: [[{ x: hLid, y: -dLid }, { x: hLid, y: 0 }]],
      creaseLinesLocal: [
        [{ x: 1, y: -dLid }, { x: hLid - 1, y: -dLid }],
        [{ x: 1, y: 0 }, { x: hLid - 1, y: 0 }],
      ],
      guide: {
        title: 'LAT. TAPA IZQ',
        showArrow: true,
        rotationDeg: 90,
        fillHex: '#dcfce7',
        accentHex: '#15803d',
      },
      artworkRole: 'sideLeft',
    },
    {
      id: 'lidRightFrontEar',
      label: 'Aleta Tapa Fr. Izq.',
      rect: { x: 0, y: 0, w: hLid, h: lidEarLen },
      pivot2D: { x: wLid / 2, y: yTopLidEnd },
      contourLocal: [
        { x: 1, y: 0 },
        { x: 1, y: -(lidEarLen - lidEarChamfer) },
        { x: lidEarChamfer, y: -lidEarLen },
        { x: hLid - lidEarChamfer, y: -lidEarLen },
        { x: hLid - 1, y: -(lidEarLen - lidEarChamfer * 0.5) },
        { x: hLid - 1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: 1, y: 0 },
          { x: 1, y: -(lidEarLen - lidEarChamfer) },
          { x: lidEarChamfer, y: -lidEarLen },
          { x: hLid - lidEarChamfer, y: -lidEarLen },
          { x: hLid - 1, y: -(lidEarLen - lidEarChamfer * 0.5) },
          { x: hLid - 1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'ALETA',
        showArrow: false,
        subtle: true,
        fillHex: '#ecfdf5',
        accentHex: '#047857',
      },
      artworkRole: 'flap',
    },
    {
      id: 'lidRightBackEar',
      label: 'Aleta Tapa Tr. Izq.',
      rect: { x: 0, y: 0, w: hLid, h: lidEarLen },
      pivot2D: { x: wLid / 2, y: yLidBackEnd },
      contourLocal: [
        { x: hLid - 1, y: 0 },
        { x: hLid - 1, y: lidEarLen - lidEarChamfer * 0.5 },
        { x: hLid - lidEarChamfer, y: lidEarLen },
        { x: lidEarChamfer, y: lidEarLen },
        { x: 1, y: lidEarLen - lidEarChamfer },
        { x: 1, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: hLid - 1, y: 0 },
          { x: hLid - 1, y: lidEarLen - lidEarChamfer * 0.5 },
          { x: hLid - lidEarChamfer, y: lidEarLen },
          { x: lidEarChamfer, y: lidEarLen },
          { x: 1, y: lidEarLen - lidEarChamfer },
          { x: 1, y: 0 },
        ],
      ],
      creaseLinesLocal: [],
      guide: {
        title: 'ALETA',
        showArrow: false,
        subtle: true,
        fillHex: '#ecfdf5',
        accentHex: '#047857',
      },
      artworkRole: 'flap',
    },
    {
      id: 'lidFront',
      label: 'Frente Tapa',
      rect: { x: 0, y: 0, w: wLid, h: hLid },
      pivot2D: { x: 0, y: yTopLidEnd },
      contourLocal: [
        { x: -wLid / 2, y: -hLid },
        { x: wLid / 2, y: -hLid },
        { x: wLid / 2, y: 0 },
        { x: -wLid / 2, y: 0 },
      ],
      cutPolylinesLocal: [
        [
          { x: -wLid / 2, y: 0 },
          { x: -wLid / 2, y: -hLid },
          { x: -tabW / 2, y: -hLid },
        ],
        [
          { x: tabW / 2, y: -hLid },
          { x: wLid / 2, y: -hLid },
          { x: wLid / 2, y: 0 },
        ],
      ],
      creaseLinesLocal: [[{ x: -tabW / 2, y: -hLid }, { x: tabW / 2, y: -hLid }]],
      guide: {
        title: 'FRENTE TAPA',
        showArrow: true,
        rotationDeg: 180,
        fillHex: '#fce7f3',
        accentHex: '#be185d',
      },
      artworkRole: 'top',
    },
  ];

  // Front locking tab on lidFront
  const halfTabW = tabW / 2;
  const tabArcL = sampleArc(
    -halfTabW + tabRad,
    -tabH + tabRad,
    tabRad,
    Math.PI,
    Math.PI * 1.5,
    5
  );
  const tabArcR = sampleArc(
    halfTabW - tabRad,
    -tabH + tabRad,
    tabRad,
    -Math.PI / 2,
    0,
    5
  );
  const frontTabContour: Point2D[] = [
    { x: -halfTabW, y: 0 },
    ...tabArcL,
    ...tabArcR,
    { x: halfTabW, y: 0 },
  ];
  panelList.push({
    id: 'frontTab',
    label: 'Traba Frontal',
    rect: { x: 0, y: 0, w: tabW, h: tabH },
    pivot2D: { x: 0, y: yLidFrontEnd },
    contourLocal: frontTabContour,
    cutPolylinesLocal: [frontTabContour],
    creaseLinesLocal: [],
    guide: {
      title: 'TRABA',
      showArrow: false,
      subtle: true,
      rotationDeg: 180,
      fillHex: '#fdf2f8',
      accentHex: '#db2777',
    },
    artworkRole: 'flap',
  });

  const boundingBox = normalizePanelsToOrigin(panelList);
  const panels: Record<string, DielinePanelSpec> = {};
  for (const p of panelList) panels[p.id] = p;

  // Guaranteed empty top-right zone beside lidFront & frontTab (above lidRightFrontEar)
  const lidFrontRight = panels.lidFront.rect.x + panels.lidFront.rect.w;
  const lidRightTop = panels.lidRightFrontEar.rect.y;
  const infoRect = {
    x: lidFrontRight,
    y: 0,
    w: Math.max(40, boundingBox.width - lidFrontRight),
    h: Math.max(28, lidRightTop - 2),
    align: 'right' as const,
  };

  return {
    formatId: 'burger-box',
    formatTitle: 'Caja Hamburguesa Clamshell',
    input: { width: W, height: H, depth: D, thickness: T },
    boundingBox,
    infoRect,
    panels,
    panelList,
  };
}

/**
 * Clamshell Burger Box Choreography (0 -> 1):
 *   0.00 -> 0.40: Bottom tray walls & 4 tray corner ears assemble
 *   0.40 -> 0.70: Clamshell lid dome (topLid walls + lid ears) assembles while open
 *   0.70 -> 1.00: Entire lid dome swings shut over bottom tray & front locking tab tucks
 */
function BurgerBoxMesh({
  dimensions,
  foldProgress,
  materialProps,
  showDimensionGuides,
  isLightBg,
}: PackagingFormatComponentProps) {
  const layout = useMemo(() => computeBurgerBoxLayout(dimensions), [dimensions]);

  const panelGeometries = useMemo(
    () =>
      buildAllPanelGeometries(
        layout.panelList,
        layout.input.thickness,
        layout.boundingBox
      ),
    [layout]
  );

  useEffect(() => () => disposeAllPanelGeometries(panelGeometries), [panelGeometries]);

  const positionWrapperRef = useRef<THREE.Group>(null);
  const flipRootRef = useRef<THREE.Group>(null);

  const trayLeftRef = useRef<THREE.Group>(null);
  const trayLeftFrontEarRef = useRef<THREE.Group>(null);
  const trayLeftBackEarRef = useRef<THREE.Group>(null);
  const trayRightRef = useRef<THREE.Group>(null);
  const trayRightFrontEarRef = useRef<THREE.Group>(null);
  const trayRightBackEarRef = useRef<THREE.Group>(null);
  const trayFrontRef = useRef<THREE.Group>(null);
  const trayBackRef = useRef<THREE.Group>(null);

  const lidBackRef = useRef<THREE.Group>(null);
  const topLidRef = useRef<THREE.Group>(null);
  const lidLeftRef = useRef<THREE.Group>(null);
  const lidLeftFrontEarRef = useRef<THREE.Group>(null);
  const lidLeftBackEarRef = useRef<THREE.Group>(null);
  const lidRightRef = useRef<THREE.Group>(null);
  const lidRightFrontEarRef = useRef<THREE.Group>(null);
  const lidRightBackEarRef = useRef<THREE.Group>(null);
  const lidFrontRef = useRef<THREE.Group>(null);
  const frontTabRef = useRef<THREE.Group>(null);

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
  const D = layout.input.depth * MM_TO_UNITS;
  const T = layout.input.thickness * MM_TO_UNITS;

  const hTrayMm = Math.round(layout.input.height * 0.46);
  const hLidMm = layout.input.height - hTrayMm;
  const lidClearanceMm = Math.max(1.2, layout.input.thickness * 2.2);
  const hTray = hTrayMm * MM_TO_UNITS;
  const hLid = hLidMm * MM_TO_UNITS;
  const wLid = (layout.input.width + lidClearanceMm) * MM_TO_UNITS;
  const dLid = (layout.input.depth + lidClearanceMm) * MM_TO_UNITS;

  useFrame(() => {
    const p = foldRef.current;
    const HALF_PI = Math.PI / 2;

    // 0–0.40 bottom tray, 0.40–0.70 lid dome, 0.70–1.00 clamshell closes
    const trayWallsT = smoothstep(0.0, 0.28, p);
    const trayEarsT = smoothstep(0.18, 0.4, p);
    const lidWallsT = smoothstep(0.4, 0.65, p);
    const lidEarsT = smoothstep(0.5, 0.72, p);
    const closeLidT = smoothstep(0.7, 0.96, p);
    const frontTabT = smoothstep(0.88, 1.0, p);

    if (flipRootRef.current) {
      flipRootRef.current.rotation.x = smoothstep(0.04, 0.42, p) * Math.PI;
    }

    // Stage 1: Bottom tray
    if (trayLeftRef.current) trayLeftRef.current.rotation.z = trayWallsT * HALF_PI;
    if (trayRightRef.current) trayRightRef.current.rotation.z = -trayWallsT * HALF_PI;
    if (trayFrontRef.current) trayFrontRef.current.rotation.x = trayWallsT * HALF_PI;
    if (trayBackRef.current) trayBackRef.current.rotation.x = -trayWallsT * HALF_PI;

    const trayEarClear = T * 1.2 * trayEarsT;
    if (trayLeftFrontEarRef.current) {
      trayLeftFrontEarRef.current.rotation.x = trayEarsT * HALF_PI;
      trayLeftFrontEarRef.current.position.z = D / 2 - trayEarClear;
    }
    if (trayLeftBackEarRef.current) {
      trayLeftBackEarRef.current.rotation.x = -trayEarsT * HALF_PI;
      trayLeftBackEarRef.current.position.z = -D / 2 + trayEarClear;
    }
    if (trayRightFrontEarRef.current) {
      trayRightFrontEarRef.current.rotation.x = trayEarsT * HALF_PI;
      trayRightFrontEarRef.current.position.z = D / 2 - trayEarClear;
    }
    if (trayRightBackEarRef.current) {
      trayRightBackEarRef.current.rotation.x = -trayEarsT * HALF_PI;
      trayRightBackEarRef.current.position.z = -D / 2 + trayEarClear;
    }

    // Clamshell mid-height hinge: counter-rotates open while dome assembles, then swings to 0° to close
    if (lidBackRef.current) {
      lidBackRef.current.rotation.x = trayWallsT * HALF_PI * (1 - closeLidT);
    }

    // Stage 2: Clamshell lid dome builds cleanly while open
    if (topLidRef.current) topLidRef.current.rotation.x = -lidWallsT * HALF_PI;
    if (lidLeftRef.current) lidLeftRef.current.rotation.z = lidWallsT * HALF_PI;
    if (lidRightRef.current) lidRightRef.current.rotation.z = -lidWallsT * HALF_PI;
    if (lidFrontRef.current) lidFrontRef.current.rotation.x = -lidWallsT * HALF_PI;

    const lidEarClear = T * 1.2 * lidEarsT;
    if (lidLeftFrontEarRef.current) {
      lidLeftFrontEarRef.current.rotation.x = -lidEarsT * HALF_PI;
      lidLeftFrontEarRef.current.position.z = -dLid + lidEarClear;
    }
    if (lidLeftBackEarRef.current) {
      lidLeftBackEarRef.current.rotation.x = lidEarsT * HALF_PI;
      lidLeftBackEarRef.current.position.z = -lidEarClear;
    }
    if (lidRightFrontEarRef.current) {
      lidRightFrontEarRef.current.rotation.x = -lidEarsT * HALF_PI;
      lidRightFrontEarRef.current.position.z = -dLid + lidEarClear;
    }
    if (lidRightBackEarRef.current) {
      lidRightBackEarRef.current.rotation.x = lidEarsT * HALF_PI;
      lidRightBackEarRef.current.position.z = -lidEarClear;
    }

    // Front locking tab bends gently inward (18° lip) to latch cleanly against front tray edge
    if (frontTabRef.current) {
      frontTabRef.current.rotation.x = -frontTabT * 0.22;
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
        <group ref={flipRootRef}>
          {renderPanel('base')}

          <group ref={trayLeftRef} position={[-W / 2, 0, 0]}>
            {renderPanel('trayLeft')}
            <group ref={trayLeftFrontEarRef} position={[0, 0, D / 2]}>
              {renderPanel('trayLeftFrontEar')}
            </group>
            <group ref={trayLeftBackEarRef} position={[0, 0, -D / 2]}>
              {renderPanel('trayLeftBackEar')}
            </group>
          </group>

          <group ref={trayRightRef} position={[W / 2, 0, 0]}>
            {renderPanel('trayRight')}
            <group ref={trayRightFrontEarRef} position={[0, 0, D / 2]}>
              {renderPanel('trayRightFrontEar')}
            </group>
            <group ref={trayRightBackEarRef} position={[0, 0, -D / 2]}>
              {renderPanel('trayRightBackEar')}
            </group>
          </group>

          <group ref={trayFrontRef} position={[0, 0, D / 2]}>
            {renderPanel('trayFront')}
          </group>

          <group ref={trayBackRef} position={[0, 0, -D / 2]}>
            {renderPanel('trayBack')}

            {/* Clamshell Hinge at mid-height */}
            <group ref={lidBackRef} position={[0, 0, -hTray]}>
              {renderPanel('lidBack')}

              <group ref={topLidRef} position={[0, 0, -hLid]}>
                {renderPanel('topLid')}

                <group ref={lidLeftRef} position={[-wLid / 2, 0, 0]}>
                  {renderPanel('lidLeft')}
                  <group ref={lidLeftFrontEarRef} position={[0, 0, -dLid]}>
                    {renderPanel('lidLeftFrontEar')}
                  </group>
                  <group ref={lidLeftBackEarRef} position={[0, 0, 0]}>
                    {renderPanel('lidLeftBackEar')}
                  </group>
                </group>

                <group ref={lidRightRef} position={[wLid / 2, 0, 0]}>
                  {renderPanel('lidRight')}
                  <group ref={lidRightFrontEarRef} position={[0, 0, -dLid]}>
                    {renderPanel('lidRightFrontEar')}
                  </group>
                  <group ref={lidRightBackEarRef} position={[0, 0, 0]}>
                    {renderPanel('lidRightBackEar')}
                  </group>
                </group>

                <group ref={lidFrontRef} position={[0, 0, -dLid]}>
                  {renderPanel('lidFront')}
                  <group ref={frontTabRef} position={[0, 0, -hLid]}>
                    {renderPanel('frontTab')}
                  </group>
                </group>
              </group>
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

export const BURGER_BOX_FORMAT: PackagingFormat = {
  id: 'burger-box',
  name: 'Caja Hamburguesa',
  shortName: 'Burger Clamshell',
  shortDescription: 'Caja tipo cofre clamshell de una sola pieza para hamburguesas.',
  category: 'Gastronomía',
  defaultDimensions: { width: 125, height: 95, depth: 125, thickness: 0.85 },
  dimensionLimits: {
    width: { min: 90, max: 220, step: 1 },
    height: { min: 55, max: 140, step: 1 },
    depth: { min: 90, max: 220, step: 1 },
    thickness: { min: 0.5, max: 2.0, step: 0.05 },
  },
  computeLayout: computeBurgerBoxLayout,
  Component: BurgerBoxMesh,
};
