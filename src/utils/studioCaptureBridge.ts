export type PngExportScale = 1 | 2 | 3;
export type PngExportBackground = 'studio' | 'transparent';
export type PresentationAspectRatio = 'free' | '16:9' | '4:5' | '1:1' | '9:16';

export interface PngCaptureOptions {
  scale: PngExportScale;
  background: PngExportBackground;
  filename: string;
}

export interface PresentationPhotoOptions {
  scale: PngExportScale;
  aspect: PresentationAspectRatio;
  filename: string;
}

export interface ProductCutoutOptions {
  scale?: PngExportScale;
  aspect?: PresentationAspectRatio;
}

export interface ProductCutoutResult {
  dataUrl: string;
  base64: string;
  blob: Blob;
  width: number;
  height: number;
}

export interface AspectCropRect {
  /** Offset relative to the available viewport container (CSS pixels) */
  x: number;
  y: number;
  width: number;
  height: number;
}

const ASPECT_NUMERICS: Record<Exclude<PresentationAspectRatio, 'free'>, number> = {
  '16:9': 16 / 9,
  '4:5': 4 / 5,
  '1:1': 1,
  '9:16': 9 / 16,
};

/**
 * Computes the centered photographic frame rect inside an available viewport
 * so the on-screen matte frame and the exported PNG crop match pixel-for-pixel.
 */
export function computeAspectCropRect(
  availW: number,
  availH: number,
  aspect: PresentationAspectRatio,
  padding = 28
): AspectCropRect {
  if (aspect === 'free') {
    return { x: 0, y: 0, width: availW, height: availH };
  }
  const ratio = ASPECT_NUMERICS[aspect];
  const maxW = Math.max(80, availW - padding * 2);
  const maxH = Math.max(80, availH - padding * 2);

  let width = maxW;
  let height = width / ratio;
  if (height > maxH) {
    height = maxH;
    width = height * ratio;
  }

  return {
    x: (availW - width) * 0.5,
    y: (availH - height) * 0.5,
    width,
    height,
  };
}

type StudioCaptureFn = (opts: PngCaptureOptions) => Promise<void>;
type PresentationPhotoFn = (opts: PresentationPhotoOptions) => Promise<void>;
type ProductCutoutFn = (
  opts?: ProductCutoutOptions
) => Promise<ProductCutoutResult>;

let registeredCapture: StudioCaptureFn | null = null;
let registeredPresentationPhoto: PresentationPhotoFn | null = null;
let registeredProductCutout: ProductCutoutFn | null = null;

export function registerStudioCaptureHandler(fn: StudioCaptureFn | null) {
  registeredCapture = fn;
}

export function registerPresentationCaptureHandlers(
  photoFn: PresentationPhotoFn | null,
  cutoutFn: ProductCutoutFn | null
) {
  registeredPresentationPhoto = photoFn;
  registeredProductCutout = cutoutFn;
}

export async function captureStudioMockupPng(
  opts: PngCaptureOptions
): Promise<boolean> {
  if (!registeredCapture) return false;
  await registeredCapture(opts);
  return true;
}

export async function capturePresentationPhotoPng(
  opts: PresentationPhotoOptions
): Promise<boolean> {
  if (!registeredPresentationPhoto) return false;
  await registeredPresentationPhoto(opts);
  return true;
}

/**
 * Captures a high-resolution transparent PNG cutout of ONLY the active 3D packaging
 * with the current Presentation lighting applied (no stage surface, no backdrop).
 * Ready to be sent as base64/Blob to a Supabase Edge Function AI pipeline.
 */
export async function captureProductCutout(
  opts?: ProductCutoutOptions
): Promise<ProductCutoutResult | null> {
  if (!registeredProductCutout) return null;
  return registeredProductCutout(opts);
}
