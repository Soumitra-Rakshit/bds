export type PcCardFitMode = "auto" | "expand" | "cover";

export interface ProcessedPcCardResult {
  pcFile: File;
  previewUrl: string;
  appliedMode: "expand" | "cover";
  width: number;
  height: number;
}

const TARGET_W = 900;
const TARGET_H = 1200;

function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; revoke: () => void }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, revoke: () => URL.revokeObjectURL(objectUrl) });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Failed to load image for PC card processing."));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

/**
 * Automatically generates a 900x1200 (3:4) PC hero card image from any uploaded photo.
 * - Portrait photos already near 3:4 (0.66 <= aspect <= 0.88) are center-covered cleanly.
 * - Landscape, square, or ultra-tall photos are automatically expanded onto a blurred,
 *   color-matched backdrop so faces and text are never cropped off on PC.
 */
export async function generatePcCardFile(
  file: File,
  mode: PcCardFitMode = "auto"
): Promise<ProcessedPcCardResult> {
  const { img, revoke } = await loadImageFromFile(file);
  try {
    const srcW = Math.max(1, img.naturalWidth || img.width);
    const srcH = Math.max(1, img.naturalHeight || img.height);
    const aspect = srcW / srcH;

    const appliedMode: "expand" | "cover" =
      mode === "auto" ? (aspect >= 0.66 && aspect <= 0.88 ? "cover" : "expand") : mode;

    const canvas = document.createElement("canvas");
    canvas.width = TARGET_W;
    canvas.height = TARGET_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");

    if (appliedMode === "cover") {
      const scale = Math.max(TARGET_W / srcW, TARGET_H / srcH);
      const drawW = srcW * scale;
      const drawH = srcH * scale;
      const dx = (TARGET_W - drawW) / 2;
      const dy = (TARGET_H - drawH) / 2;
      ctx.drawImage(img, dx, dy, drawW, drawH);
    } else {
      // 1. Blurred & darkened cover-scaled ambient backdrop (overscaled 1.12x to avoid transparent edges)
      const bgScale = Math.max(TARGET_W / srcW, TARGET_H / srcH) * 1.12;
      const bgW = srcW * bgScale;
      const bgH = srcH * bgScale;
      const bgX = (TARGET_W - bgW) / 2;
      const bgY = (TARGET_H - bgH) / 2;

      ctx.save();
      ctx.filter = "blur(38px) saturate(1.35) brightness(0.62)";
      ctx.drawImage(img, bgX, bgY, bgW, bgH);
      ctx.restore();

      // 2. Subtle top/bottom vignette for editorial depth
      const grad = ctx.createLinearGradient(0, 0, 0, TARGET_H);
      grad.addColorStop(0, "rgba(6, 12, 26, 0.34)");
      grad.addColorStop(0.24, "rgba(6, 12, 26, 0)");
      grad.addColorStop(0.76, "rgba(6, 12, 26, 0)");
      grad.addColorStop(1, "rgba(6, 12, 26, 0.44)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, TARGET_W, TARGET_H);

      // 3. Full uncropped foreground image centered with soft shadow
      const fgScale = Math.min(TARGET_W / srcW, TARGET_H / srcH);
      const fgW = srcW * fgScale;
      const fgH = srcH * fgScale;
      const fgX = (TARGET_W - fgW) / 2;
      const fgY = (TARGET_H - fgH) / 2;

      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 8;
      ctx.drawImage(img, fgX, fgY, fgW, fgH);
      ctx.restore();
    }

    let blob = await canvasToBlob(canvas, "image/webp", 0.9);
    let ext = "webp";
    if (!blob) {
      blob = await canvasToBlob(canvas, "image/jpeg", 0.9);
      ext = "jpg";
    }
    if (!blob) throw new Error("Failed to encode PC card image.");

    const baseName = file.name.replace(/\.[^.]+$/, "") || "hero-memory";
    const pcFile = new File([blob], `${baseName}-pc-3x4.${ext}`, {
      type: blob.type || `image/${ext}`,
    });
    const previewUrl = URL.createObjectURL(blob);

    return {
      pcFile,
      previewUrl,
      appliedMode,
      width: srcW,
      height: srcH,
    };
  } finally {
    revoke();
  }
}
