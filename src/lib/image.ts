export interface PreparedInspectionImage {
  fullBlob: Blob;
  thumbBlob: Blob;
  width: number;
  height: number;
  mimeType: string;
}

type ImageSource = ImageBitmap | HTMLImageElement;

async function loadImage(file: File): Promise<ImageSource> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width > 0 && bitmap.height > 0) return bitmap;
    } catch {
      // Some browsers cannot decode every phone image format with createImageBitmap.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("อ่านไฟล์รูปนี้ไม่ได้"));
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawScaled(source: ImageSource, sourceWidth: number, sourceHeight: number, maxEdge: number): HTMLCanvasElement {
  const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("เบราว์เซอร์นี้ย่อรูปไม่ได้");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob && blob.size > 0) resolve(blob);
      else reject(new Error("สร้างไฟล์รูปไม่ได้"));
    }, type, quality);
  });
}

async function encodeBest(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const webp = await canvasToBlob(canvas, "image/webp", quality);
  if (webp.type === "image/webp") return webp;
  return canvasToBlob(canvas, "image/jpeg", quality);
}

export async function prepareInspectionImage(file: File): Promise<PreparedInspectionImage> {
  if (!file.type.startsWith("image/")) throw new Error("ไฟล์ที่เลือกไม่ใช่รูปภาพ");
  if (file.size > 40 * 1024 * 1024) throw new Error("ไฟล์รูปใหญ่เกิน 40 MB");

  let source: ImageSource | null = null;
  try {
    source = await loadImage(file);
    const fullCanvas = drawScaled(source, source.width, source.height, 1800);
    const thumbCanvas = drawScaled(source, source.width, source.height, 360);
    const fullBlob = await encodeBest(fullCanvas, 0.82);
    const thumbBlob = await encodeBest(thumbCanvas, 0.76);
    return {
      fullBlob,
      thumbBlob,
      width: fullCanvas.width,
      height: fullCanvas.height,
      mimeType: fullBlob.type,
    };
  } finally {
    if (source && "close" in source) source.close();
  }
}

export function imageExtension(mimeType: string): string {
  if (mimeType === "image/webp") return "webp";
  if (mimeType === "image/png") return "png";
  return "jpg";
}
