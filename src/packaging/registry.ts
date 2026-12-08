import { BURGER_BOX_FORMAT } from './formats/burgerBox';
import {
  COASTER_ROUND_FORMAT,
  COASTER_SQUARE_FORMAT,
} from './formats/coasters';
import { COFFEE_SLEEVE_FORMAT } from './formats/coffeeSleeve';
import { GABLE_BOX_FORMAT } from './formats/gableBox';
import { MAILER_BOX_FORMAT } from './formats/mailerBox';
import { PIZZA_OCTAGONAL_FORMAT } from './formats/pizzaOctagonal';
import { PIZZA_SQUARE_FORMAT } from './formats/pizzaSquare';
import { SANDWICH_BOX_FORMAT } from './formats/sandwichBox';
import { SLEEVE_FORMAT } from './formats/sleeve';
import { TUCK_END_FORMAT } from './formats/tuckEnd';
import { WEDGE_BOX_FORMAT } from './formats/wedgeBox';
import type {
  PackagingDimensions,
  PackagingFormat,
  PackagingFormatId,
} from './types';

export const PACKAGING_FORMATS: PackagingFormat[] = [
  TUCK_END_FORMAT,
  MAILER_BOX_FORMAT,
  SLEEVE_FORMAT,
  PIZZA_SQUARE_FORMAT,
  PIZZA_OCTAGONAL_FORMAT,
  WEDGE_BOX_FORMAT,
  BURGER_BOX_FORMAT,
  SANDWICH_BOX_FORMAT,
  GABLE_BOX_FORMAT,
  COFFEE_SLEEVE_FORMAT,
  COASTER_ROUND_FORMAT,
  COASTER_SQUARE_FORMAT,
];

export const PACKAGING_FORMAT_MAP: Record<PackagingFormatId, PackagingFormat> = {
  'tuck-end': TUCK_END_FORMAT,
  'mailer-box': MAILER_BOX_FORMAT,
  sleeve: SLEEVE_FORMAT,
  'pizza-square': PIZZA_SQUARE_FORMAT,
  'pizza-octagonal': PIZZA_OCTAGONAL_FORMAT,
  'wedge-box': WEDGE_BOX_FORMAT,
  'burger-box': BURGER_BOX_FORMAT,
  'sandwich-box': SANDWICH_BOX_FORMAT,
  'gable-box': GABLE_BOX_FORMAT,
  'coffee-sleeve': COFFEE_SLEEVE_FORMAT,
  'coaster-round': COASTER_ROUND_FORMAT,
  'coaster-square': COASTER_SQUARE_FORMAT,
};

export function getPackagingFormat(id: PackagingFormatId): PackagingFormat {
  return PACKAGING_FORMAT_MAP[id] ?? TUCK_END_FORMAT;
}

export function clampDimensionForFormat(
  formatId: PackagingFormatId,
  key: keyof PackagingDimensions,
  value: number
): number {
  const { min, max } = getPackagingFormat(formatId).dimensionLimits[key];
  if (Number.isNaN(value)) return min;
  const clamped = Math.min(max, Math.max(min, value));
  return key === 'thickness' || key === 'height' && max <= 10
    ? Math.round(clamped * 100) / 100
    : Math.round(clamped);
}

export function clampDimensionsForFormat(
  formatId: PackagingFormatId,
  dims: PackagingDimensions
): PackagingDimensions {
  return {
    width: clampDimensionForFormat(formatId, 'width', dims.width),
    height: clampDimensionForFormat(formatId, 'height', dims.height),
    depth: clampDimensionForFormat(formatId, 'depth', dims.depth),
    thickness: clampDimensionForFormat(formatId, 'thickness', dims.thickness),
  };
}
