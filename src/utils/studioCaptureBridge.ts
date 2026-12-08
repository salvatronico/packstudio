export type PngExportScale = 1 | 2 | 3;
export type PngExportBackground = 'studio' | 'transparent';

export interface PngCaptureOptions {
  scale: PngExportScale;
  background: PngExportBackground;
  filename: string;
}

type CaptureFn = (opts: PngCaptureOptions) => Promise<void>;

let registeredCapture: CaptureFn | null = null;

export function registerStudioCaptureHandler(fn: CaptureFn | null) {
  registeredCapture = fn;
}

export async function captureStudioMockupPng(
  opts: PngCaptureOptions
): Promise<boolean> {
  if (!registeredCapture) return false;
  await registeredCapture(opts);
  return true;
}
