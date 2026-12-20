/**
 * Client-only document preparation for the Vision extraction pipeline.
 *
 * `pdfjs-dist` is imported dynamically inside the browser function so SSR and
 * `next build` never evaluate the PDF.js module on the server.
 */

export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;
export const MAX_PDF_PAGES = 4;
export const MAX_IMAGE_DIMENSION = 1600;
export const MAX_PDF_RENDER_SCALE = 1.8;

/**
 * Combined data-URL character budget (~3.25 MiB of ASCII JSON body), leaving
 * headroom under the 3.5 MB request-payload target.
 */
const MAX_TOTAL_DATA_URL_CHARS = Math.floor(3.25 * 1024 * 1024);

const PDF_WORKER_SRC = "/pdf.worker.min.mjs";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const EXTENSION_TO_MIME: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

const JPEG_QUALITIES = [0.84, 0.74, 0.64, 0.54, 0.44, 0.34];

export interface PreparedDocument {
  images: string[];
  previewDataUrl: string;
  pageCount: number;
  mimeType: string;
  /** Embedded text layer extracted from PDF pages (absent for scans/images). */
  pdfText?: string;
}

function resolveMimeType(file: File): string {
  const declaredType = file.type.trim().toLowerCase();

  if (ALLOWED_MIME_TYPES.has(declaredType)) {
    return declaredType;
  }

  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const extensionType = EXTENSION_TO_MIME[extension];

  if (extensionType) {
    return extensionType;
  }

  throw new Error(
    "Unsupported file type. Upload a PDF, JPG, PNG, or WebP image.",
  );
}

function validateFile(file: File): string {
  if (file.size === 0) {
    throw new Error("The selected file is empty.");
  }

  if (file.size > MAX_DOCUMENT_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(
      `File is too large (${sizeMb} MB). The maximum size is 20 MB.`,
    );
  }

  return resolveMimeType(file);
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function get2DContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas rendering is not supported in this browser.");
  }

  return context;
}

function shrinkCanvas(
  source: HTMLCanvasElement,
  factor: number,
): HTMLCanvasElement {
  const target = createCanvas(source.width * factor, source.height * factor);
  const context = get2DContext(target);

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, target.width, target.height);
  context.drawImage(source, 0, 0, target.width, target.height);

  return target;
}

function encodeCanvasesWithinBudget(
  canvases: HTMLCanvasElement[],
  preferredMime: "image/jpeg" | "image/png",
  maxTotalChars: number,
): { images: string[]; mimeType: string } {
  let working = canvases;
  let mime: "image/jpeg" | "image/png" = preferredMime;
  let qualities: Array<number | undefined> =
    preferredMime === "image/png" ? [undefined] : JPEG_QUALITIES;

  for (let round = 0; round < 6; round += 1) {
    for (const quality of qualities) {
      const images = working.map((canvas) =>
        quality === undefined
          ? canvas.toDataURL(mime)
          : canvas.toDataURL(mime, quality),
      );

      const totalChars = images.reduce((sum, image) => sum + image.length, 0);
      if (totalChars <= maxTotalChars) {
        return { images, mimeType: mime };
      }
    }

    if (mime === "image/png") {
      // PNG cannot be tuned by quality; fall back to compressed JPEG.
      mime = "image/jpeg";
      qualities = JPEG_QUALITIES;
    } else {
      working = working.map((canvas) => shrinkCanvas(canvas, 0.82));
    }
  }

  const fallbackImages = working.map((canvas) =>
    canvas.toDataURL("image/jpeg", 0.28),
  );
  const fallbackChars = fallbackImages.reduce(
    (sum, image) => sum + image.length,
    0,
  );

  if (fallbackChars > maxTotalChars) {
    throw new Error(
      "This document is too large to prepare for extraction. Try a smaller or clearer file.",
    );
  }

  return { images: fallbackImages, mimeType: "image/jpeg" };
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read this image file. Try another image."));
    };

    image.src = objectUrl;
  });
}

async function prepareImage(
  file: File,
  mimeType: string,
): Promise<PreparedDocument> {
  const image = await loadImageElement(file);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;

  if (sourceWidth < 1 || sourceHeight < 1) {
    throw new Error("The selected image has no readable dimensions.");
  }

  const scale = Math.min(
    1,
    MAX_IMAGE_DIMENSION / Math.max(sourceWidth, sourceHeight),
  );
  const canvas = createCanvas(sourceWidth * scale, sourceHeight * scale);
  const context = get2DContext(canvas);

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const encoded = encodeCanvasesWithinBudget(
    [canvas],
    mimeType === "image/png" ? "image/png" : "image/jpeg",
    MAX_TOTAL_DATA_URL_CHARS,
  );

  return {
    images: encoded.images,
    previewDataUrl: encoded.images[0],
    pageCount: 1,
    mimeType: encoded.mimeType,
  };
}

/** Convert PDF.js text-content items into plain text, honoring line breaks. */
function extractPdfPageText(items: unknown[]): string {
  let text = "";

  for (const item of items) {
    if (
      item &&
      typeof item === "object" &&
      "str" in item &&
      typeof (item as { str?: unknown }).str === "string"
    ) {
      const { str, hasEOL } = item as { str: string; hasEOL?: boolean };
      text += str;

      if (hasEOL) {
        text += "\n";
      }
    }
  }

  return text;
}

async function preparePdf(file: File): Promise<PreparedDocument> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_SRC;

  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });
  let pdfDocument: Awaited<typeof loadingTask.promise>;

  try {
    pdfDocument = await loadingTask.promise;
  } catch {
    await loadingTask.destroy().catch(() => undefined);
    throw new Error(
      "Could not read this PDF. It may be password-protected or corrupted.",
    );
  }

  try {
    const pageCount = pdfDocument.numPages;

    if (pageCount < 1) {
      throw new Error("This PDF has no pages to process.");
    }

    const pagesToRender = Math.min(MAX_PDF_PAGES, pageCount);
    const canvases: HTMLCanvasElement[] = [];
    const pageTexts: string[] = [];

    for (let pageNumber = 1; pageNumber <= pagesToRender; pageNumber += 1) {
      const page = await pdfDocument.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const largestSide = Math.max(baseViewport.width, baseViewport.height, 1);
      const scale = Math.min(
        MAX_PDF_RENDER_SCALE,
        MAX_IMAGE_DIMENSION / largestSide,
      );
      const viewport = page.getViewport({ scale });
      const canvas = createCanvas(viewport.width, viewport.height);

      await page.render({
        canvas,
        viewport,
        background: "#ffffff",
      }).promise;

      try {
        const textContent = await page.getTextContent();
        pageTexts.push(extractPdfPageText(textContent.items as unknown[]));
      } catch {
        // Text-layer extraction is best-effort; image rendering still succeeds.
      }

      canvases.push(canvas);
      page.cleanup();
    }

    const encoded = encodeCanvasesWithinBudget(
      canvases,
      "image/jpeg",
      MAX_TOTAL_DATA_URL_CHARS,
    );

    const pdfText = pageTexts
      .map((text) => text.replace(/[ \t]+\n/g, "\n").trim())
      .filter((text) => text.length > 0)
      .join("\n\n")
      .trim();

    return {
      images: encoded.images,
      previewDataUrl: encoded.images[0],
      pageCount,
      mimeType: encoded.mimeType,
      ...(pdfText.length > 0 ? { pdfText } : {}),
    };
  } finally {
    await loadingTask.destroy().catch(() => undefined);
  }
}

/**
 * Validate, render, and compress a PDF or image into Vision-ready data URLs.
 * Always call from a client-side event handler or effect.
 */
export async function prepareDocumentForVision(
  file: File,
): Promise<PreparedDocument> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error(
      "prepareDocumentForVision can only run in the browser.",
    );
  }

  const mimeType = validateFile(file);

  if (mimeType === "application/pdf") {
    return preparePdf(file);
  }

  return prepareImage(file, mimeType);
}

/**
 * Run local browser OCR (Tesseract.js) across prepared page images and return
 * clean combined text. Used as an automatic fallback when the hosted Vision
 * model is unavailable, and always terminates its worker afterwards.
 *
 * Tesseract.js is imported dynamically so it never runs during SSR or build.
 */
export async function extractTextWithTesseract(
  images: string[],
  onProgress?: (pct: number) => void,
): Promise<string> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("extractTextWithTesseract can only run in the browser.");
  }

  if (images.length === 0) {
    return "";
  }

  const { createWorker } = await import("tesseract.js");
  const totalPages = images.length;
  let completedPages = 0;
  let currentPageProgress = 0;

  const reportProgress = () => {
    if (!onProgress) {
      return;
    }

    const pct = Math.min(
      100,
      Math.round(((completedPages + currentPageProgress) / totalPages) * 100),
    );
    onProgress(pct);
  };

  const worker = await createWorker("eng", undefined, {
    logger: (message) => {
      if (message.status === "recognizing text") {
        currentPageProgress = Math.max(
          0,
          Math.min(1, Number(message.progress) || 0),
        );
        reportProgress();
      }
    },
  });

  try {
    const pageTexts: string[] = [];

    for (let index = 0; index < images.length; index += 1) {
      currentPageProgress = 0;
      reportProgress();

      const { data } = await worker.recognize(images[index]);
      const cleanedPage = (data.text ?? "")
        .split(/\r?\n/)
        .map((line) => line.replace(/[ \t]+/g, " ").trim())
        .filter((line) => line.length > 0)
        .join("\n");

      pageTexts.push(cleanedPage);
      completedPages = index + 1;
      currentPageProgress = 0;
      reportProgress();
    }

    onProgress?.(100);

    return pageTexts
      .filter((text) => text.length > 0)
      .join("\n\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  } finally {
    await worker.terminate().catch(() => undefined);
  }
}
