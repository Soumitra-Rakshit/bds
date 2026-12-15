/**
 * Automatic Portrait Face Detection & Smart Cropping
 * =================================================
 * - On upload: crops a clean 1:1 square centered on the detected face/head.
 * - On display (for existing photos): computes optimal CSS object-position
 *   so faces are centered inside circular avatars.
 */

interface FaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface FaceDetectorLike {
  detect(image: ImageBitmapSource): Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
}

async function detectFaceWithBrowserAPI(
  source: ImageBitmapSource
): Promise<FaceBox | null> {
  if (typeof window === "undefined") return null;
  const Win = window as unknown as {
    FaceDetector?: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => FaceDetectorLike;
  };
  if (!Win.FaceDetector) return null;
  try {
    const detector = new Win.FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
    const faces = await detector.detect(source);
    if (!faces || faces.length === 0) return null;
    // Pick the largest detected face
    let best = faces[0].boundingBox;
    for (let i = 1; i < faces.length; i++) {
      const b = faces[i].boundingBox;
      if (b.width * b.height > best.width * best.height) {
        best = b;
      }
    }
    return {
      x: best.x,
      y: best.y,
      width: best.width,
      height: best.height,
    };
  } catch {
    return null;
  }
}

/**
 * Lightweight skin-tone + upper-center salience heuristic for browsers
 * without the native FaceDetector API.
 */
function detectFaceHeuristic(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): { cx: number; cy: number } {
  try {
    const sampleW = Math.min(96, w);
    const sampleH = Math.min(96, h);
    const tmp = document.createElement("canvas");
    tmp.width = sampleW;
    tmp.height = sampleH;
    const tCtx = tmp.getContext("2d");
    if (!tCtx) return { cx: w * 0.5, cy: h * 0.28 };

    tCtx.drawImage(ctx.canvas, 0, 0, sampleW, sampleH);
    const data = tCtx.getImageData(0, 0, sampleW, sampleH).data;

    let sumX = 0;
    let sumY = 0;
    let weightSum = 0;

    // Focus on upper 65% of the image where portraits' heads/faces appear
    const maxY = Math.floor(sampleH * 0.65);
    for (let y = 0; y < maxY; y++) {
      for (let x = 0; x < sampleW; x++) {
        const idx = (y * sampleW + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        // Broad skin-tone range in RGB
        const isSkin =
          r > 60 &&
          g > 40 &&
          b > 20 &&
          r > g &&
          r > b &&
          Math.abs(r - g) > 10 &&
          r - b > 15;

        if (isSkin) {
          // Slight center-horizontal bias
          const hBias = 1 - Math.abs(x / sampleW - 0.5) * 0.6;
          const vBias = 1 - (y / maxY) * 0.35;
          const weight = hBias * vBias;
          sumX += x * weight;
          sumY += y * weight;
          weightSum += weight;
        }
      }
    }

    if (weightSum > 12) {
      return {
        cx: ((sumX / weightSum) / sampleW) * w,
        cy: ((sumY / weightSum) / sampleH) * h,
      };
    }
  } catch {
    // Tainted canvas or other error — fall back gracefully
  }
  return { cx: w * 0.5, cy: h * 0.28 };
}

/**
 * Automatically crops an uploaded portrait image to a clean 1:1 square
 * centered on the detected face/head.
 */
export async function autoCropPortraitFile(file: File): Promise<File> {
  if (typeof window === "undefined" || !file.type.startsWith("image/")) {
    return file;
  }

  let img: HTMLImageElement;
  const objectUrl = URL.createObjectURL(file);
  try {
    img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });
  } catch {
    URL.revokeObjectURL(objectUrl);
    return file;
  }

  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return file;

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, w, h);

    const face = await detectFaceWithBrowserAPI(img);
    let cropSize: number;
    let cropX: number;
    let cropY: number;

    if (face) {
      const faceCx = face.x + face.width / 2;
      const faceCy = face.y + face.height / 2;
      // Frame the face comfortably with headroom (~2.1x face size)
      const desiredSize = Math.max(face.width, face.height) * 2.15;
      cropSize = Math.min(Math.max(desiredSize, Math.min(w, h) * 0.45), Math.min(w, h));
      cropX = faceCx - cropSize / 2;
      // Shift slightly up so hair/headroom is preserved
      cropY = faceCy - cropSize * 0.44;
    } else {
      const { cx, cy } = detectFaceHeuristic(ctx, w, h);
      cropSize = Math.min(w, h);
      cropX = cx - cropSize / 2;
      cropY = cy - cropSize * 0.42;
    }

    // Clamp crop box within image bounds
    cropX = Math.max(0, Math.min(w - cropSize, cropX));
    cropY = Math.max(0, Math.min(h - cropSize, cropY));

    const outSize = Math.min(640, Math.round(cropSize));
    const outCanvas = document.createElement("canvas");
    outCanvas.width = outSize;
    outCanvas.height = outSize;
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) return file;

    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = "high";
    outCtx.drawImage(img, cropX, cropY, cropSize, cropSize, 0, 0, outSize, outSize);

    const blob = await new Promise<Blob | null>((resolve) =>
      outCanvas.toBlob(resolve, "image/webp", 0.9)
    );
    if (!blob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "portrait";
    return new File([blob], `${baseName}.webp`, { type: "image/webp" });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Computes optimal CSS object-position (e.g. "50% 24%") for an already-loaded
 * portrait <img> so existing uploaded photos center cleanly on the face.
 */
export async function detectPortraitObjectPosition(
  img: HTMLImageElement
): Promise<string> {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) return "50% 20%";

  const face = await detectFaceWithBrowserAPI(img);
  if (face) {
    const px = Math.max(10, Math.min(90, ((face.x + face.width / 2) / w) * 100));
    const py = Math.max(8, Math.min(85, ((face.y + face.height * 0.45) / h) * 100));
    return `${px.toFixed(1)}% ${py.toFixed(1)}%`;
  }

  try {
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(128, w);
    canvas.height = Math.min(128, h);
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const { cx, cy } = detectFaceHeuristic(ctx, canvas.width, canvas.height);
      const px = Math.max(15, Math.min(85, (cx / canvas.width) * 100));
      const py = Math.max(10, Math.min(75, (cy / canvas.height) * 100));
      return `${px.toFixed(1)}% ${py.toFixed(1)}%`;
    }
  } catch {
    // Cross-origin tainted canvas — use upper-center portrait default
  }

  return "50% 20%";
}
