/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Browser-safe AI Background Removal Utility
 *
 * Loads @imgly/background-removal natively in the browser via ESM CDN (bypassing Next.js 16 /
 * Turbopack bundling of onnxruntime-web, which otherwise breaks dynamic WASM blob imports).
 *
 * - For club logos (isLogo = true): runs ISNet AI segmentation to strip ANY background
 *   (solid, colored, gradient, checkerboard, photo) and auto-trims transparent padding.
 *   Falls back to canvas edge flood-fill only if offline/CDN fails.
 * - For FIFA card & player portraits (isLogo = false): runs ISNet AI segmentation
 *   producing a crisp transparent PNG cutout.
 */

export type BgRemovalProgressCallback = (percent: number, stage: string) => void;

let cachedRemoveBackgroundFn: any = null;

/**
 * Crops a canvas tightly around all non-transparent pixels (alpha > 15)
 * with a small breathing margin so logos render crisp and full-sized.
 */
function trimTransparentCanvas(sourceCanvas: HTMLCanvasElement, paddingRatio = 0.03): HTMLCanvasElement {
  const ctx = sourceCanvas.getContext("2d");
  if (!ctx) return sourceCanvas;

  const { width, height } = sourceCanvas;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 15) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return sourceCanvas;

  const contentW = maxX - minX + 1;
  const contentH = maxY - minY + 1;
  const pad = Math.max(2, Math.round(Math.max(contentW, contentH) * paddingRatio));

  const trimmed = document.createElement("canvas");
  trimmed.width = contentW + pad * 2;
  trimmed.height = contentH + pad * 2;
  const tCtx = trimmed.getContext("2d");
  if (!tCtx) return sourceCanvas;

  tCtx.drawImage(sourceCanvas, minX, minY, contentW, contentH, pad, pad, contentW, contentH);
  return trimmed;
}

/**
 * Auto-trims empty transparent padding from any PNG File.
 */
async function trimTransparentFile(file: File): Promise<File> {
  if (typeof window === "undefined") return file;

  return new Promise((resolve) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const trimmed = trimTransparentCanvas(canvas);
        trimmed.toBlob((blob) => {
          if (blob) {
            const cleanName = file.name.replace(/\.[^/.]+$/, "") + ".png";
            resolve(new File([blob], cleanName, { type: "image/png" }));
          } else {
            resolve(file);
          }
        }, "image/png");
      } catch {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });
}

/**
 * Downscales very large images (e.g., 4K photos) to max 1024px on the longest side
 * before running WASM segmentation. ISNet runs at 1024x1024 internally,
 * so downscaling dramatically speeds up inference with zero quality loss.
 */
async function resizeImageForSegmentation(file: File, maxDim = 1024): Promise<Blob> {
  if (typeof window === "undefined") return file;

  return new Promise((resolve) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const { width, height } = img;
        if (width <= maxDim && height <= maxDim) {
          resolve(file);
          return;
        }
        const scale = maxDim / Math.max(width, height);
        const targetW = Math.round(width * scale);
        const targetH = Math.round(height * scale);

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        canvas.toBlob(
          (blob) => {
            resolve(blob || file);
          },
          "image/png"
        );
      } catch {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });
}

/**
 * Fallback solid background removal via edge flood-fill BFS on HTML5 Canvas.
 * Used only if AI background removal fails (e.g. offline/network error).
 */
export async function removeSolidBackground(file: File, tolerance = 45): Promise<File> {
  if (typeof window === "undefined") return file;

  return new Promise((resolve) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;
        const w = canvas.width;
        const h = canvas.height;

        const cornerIndices = [
          0,
          (w - 1) * 4,
          (h - 1) * w * 4,
          ((h - 1) * w + (w - 1)) * 4,
        ];

        let bgR = 0,
          bgG = 0,
          bgB = 0;
        cornerIndices.forEach((idx) => {
          bgR += data[idx];
          bgG += data[idx + 1];
          bgB += data[idx + 2];
        });
        bgR = Math.round(bgR / 4);
        bgG = Math.round(bgG / 4);
        bgB = Math.round(bgB / 4);

        const visited = new Uint8Array(w * h);
        const queue: number[] = [];

        const colorDist = (pixelIdx: number) => {
          const i = pixelIdx * 4;
          return Math.max(
            Math.abs(data[i] - bgR),
            Math.abs(data[i + 1] - bgG),
            Math.abs(data[i + 2] - bgB)
          );
        };

        for (let x = 0; x < w; x++) {
          queue.push(x);
          queue.push((h - 1) * w + x);
        }
        for (let y = 1; y < h - 1; y++) {
          queue.push(y * w);
          queue.push(y * w + (w - 1));
        }

        const featherLimit = tolerance * 1.45;
        let head = 0;
        while (head < queue.length) {
          const p = queue[head++];
          if (visited[p]) continue;
          visited[p] = 1;

          const dist = colorDist(p);
          if (dist > featherLimit) continue;

          const i = p * 4;
          if (dist <= tolerance) {
            data[i + 3] = 0;
          } else {
            const factor = Math.min(1, Math.max(0, (dist - tolerance) / (featherLimit - tolerance)));
            data[i + 3] = Math.round(data[i + 3] * factor);
          }

          const x = p % w;
          const y = (p - x) / w;
          if (x > 0 && !visited[p - 1]) queue.push(p - 1);
          if (x < w - 1 && !visited[p + 1]) queue.push(p + 1);
          if (y > 0 && !visited[p - w]) queue.push(p - w);
          if (y < h - 1 && !visited[p + w]) queue.push(p + w);
        }

        ctx.putImageData(imgData, 0, 0);
        const trimmed = trimTransparentCanvas(canvas);
        trimmed.toBlob((blob) => {
          if (blob) {
            const cleanName = file.name.replace(/\.[^/.]+$/, "") + ".png";
            resolve(new File([blob], cleanName, { type: "image/png" }));
          } else {
            resolve(file);
          }
        }, "image/png");
      } catch {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });
}

/**
 * Cleans the raw AI cutout of a person photo:
 *  1. Hardens the alpha mask — faint, half-sure pixels (blurred crowd, grass
 *     glow) are dropped, near-solid pixels become fully opaque.
 *  2. Keeps only the main subject: connected regions much smaller than the
 *     largest one (stray specks of background) are erased.
 *  3. Softens the outermost edge pixels so no coloured halo from the old
 *     background remains.
 */
function cleanSubjectMask(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const n = w * h;

  // 1. Harden alpha.
  const LOW = 120;
  const HIGH = 210;
  for (let p = 0; p < n; p++) {
    const i = p * 4 + 3;
    const a = d[i];
    d[i] = a <= LOW ? 0 : a >= HIGH ? 255 : Math.round(((a - LOW) / (HIGH - LOW)) * 255);
  }

  // 2. Connected components (4-neighbour) of visible pixels.
  // Typed-array stack, no per-pixel allocations: inputs can be up to 2048px.
  const label = new Int32Array(n).fill(-1);
  const sizes: number[] = [];
  const stack = new Int32Array(n);
  for (let start = 0; start < n; start++) {
    if (label[start] !== -1 || d[start * 4 + 3] === 0) continue;
    const id = sizes.length;
    let size = 0;
    let top = 0;
    label[start] = id;
    stack[top++] = start;
    while (top > 0) {
      const p = stack[--top];
      size++;
      const x = p % w;
      if (x > 0 && label[p - 1] === -1 && d[(p - 1) * 4 + 3] > 0) {
        label[p - 1] = id;
        stack[top++] = p - 1;
      }
      if (x < w - 1 && label[p + 1] === -1 && d[(p + 1) * 4 + 3] > 0) {
        label[p + 1] = id;
        stack[top++] = p + 1;
      }
      if (p - w >= 0 && label[p - w] === -1 && d[(p - w) * 4 + 3] > 0) {
        label[p - w] = id;
        stack[top++] = p - w;
      }
      if (p + w < n && label[p + w] === -1 && d[(p + w) * 4 + 3] > 0) {
        label[p + w] = id;
        stack[top++] = p + w;
      }
    }
    sizes.push(size);
  }
  if (sizes.length > 1) {
    // reduce, not Math.max(...sizes): a noisy mask can have too many regions to spread.
    const largest = sizes.reduce((a, b) => (b > a ? b : a), 0);
    const minKeep = largest * 0.08; // keep e.g. a separate ball, drop specks
    for (let p = 0; p < n; p++) {
      const id = label[p];
      if (id >= 0 && sizes[id] < minKeep) d[p * 4 + 3] = 0;
    }
  }

  // 3. Soften the 1px border of the subject (removes background-coloured halo).
  const alpha = new Uint8ClampedArray(n);
  for (let p = 0; p < n; p++) alpha[p] = d[p * 4 + 3];
  for (let p = 0; p < n; p++) {
    if (alpha[p] === 0) continue;
    const x = p % w;
    const touchesEmpty =
      (x > 0 && alpha[p - 1] === 0) ||
      (x < w - 1 && alpha[p + 1] === 0) ||
      (p - w >= 0 && alpha[p - w] === 0) ||
      (p + w < n && alpha[p + w] === 0);
    if (touchesEmpty) d[p * 4 + 3] = Math.min(alpha[p], 110);
  }

  ctx.putImageData(imgData, 0, 0);
}

/** Loads a Blob into a canvas. */
async function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to load cutout"));
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d")?.drawImage(img, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const canvasToPngBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));

const MODULE_URLS = [
  "https://esm.sh/@imgly/background-removal@1.7.0",
  "https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm",
];

const PUBLIC_PATH = "https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/";
const MODEL_CACHE_NAME = "k10-bg-removal-1.7.0";

const SEGMENTATION_CONFIG = {
  // fp16 gives noticeably cleaner edges than the 8-bit model on busy
  // backgrounds (stadium crowds, grass); downloaded once and cached.
  model: "isnet_fp16",
  // CPU on purpose: on WebGPU the fp16 model was tested to return wrong masks
  // without any error (and to lose the device), so speed would cost correctness.
  device: "cpu",
  publicPath: PUBLIC_PATH,
  output: { format: "image/png", quality: 1 },
};

/**
 * Longest side fed to the model. ISNet segments at 1024px internally and the
 * library scales the mask back up, so a larger input keeps the cutout sharp.
 */
const MAX_INPUT_DIM = 2048;

/**
 * A job that reports no progress for this long is treated as hung: its worker
 * is killed and the caller gets an error, so the UI never stays "loading".
 * Inference itself sends no progress, so this must cover a slow CPU run.
 */
const STALL_TIMEOUT_MS = 120_000;

/**
 * Runs model jobs one at a time: one ONNX session cannot run twice at once
 * ("Session already started" on WebGPU), and parallel sessions can hang.
 */
let jobQueue: Promise<unknown> = Promise.resolve();
function runExclusive<T>(task: () => Promise<T>): Promise<T> {
  const run = jobQueue.then(task, task);
  jobQueue = run.catch(() => undefined);
  return run;
}

/** Raised when the worker itself cannot run, so the main thread takes over. */
class WorkerUnavailableError extends Error {}

/**
 * Runs in a module Web Worker, so the heavy ONNX inference does not freeze the
 * page (on the main thread it blocks rendering, and progress looks stuck).
 */
const WORKER_SOURCE = `
const MODULE_URLS = ${JSON.stringify(MODULE_URLS)};
const PUBLIC_PATH = ${JSON.stringify(PUBLIC_PATH)};

// The library keeps no cache of its own and the CDN sends no Cache-Control, so
// the 88 MB model was re-downloaded whenever the HTTP cache was skipped
// (DevTools "Disable cache") or evicted. Keep its files in Cache Storage.
const networkFetch = self.fetch.bind(self);
self.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.startsWith(PUBLIC_PATH) || typeof caches === "undefined") return networkFetch(input, init);
  try {
    const cache = await caches.open(${JSON.stringify(MODEL_CACHE_NAME)});
    const hit = await cache.match(url);
    if (hit) return hit;
    const response = await networkFetch(input, init);
    if (response.ok) await cache.put(url, response.clone()).catch(() => {});
    return response;
  } catch {
    return networkFetch(input, init);
  }
};

let loading = null;
const loadRemoveBackground = () => {
  if (!loading) {
    loading = (async () => {
      let lastError = null;
      for (const url of MODULE_URLS) {
        try {
          const mod = await import(url);
          const fn = mod.removeBackground || mod.default;
          if (typeof fn === "function") return fn;
        } catch (err) {
          lastError = err;
        }
      }
      throw lastError || new Error("Could not load the background removal module");
    })();
    loading.catch(() => { loading = null; });
  }
  return loading;
};
self.onmessage = async (event) => {
  const { id, image, config } = event.data;
  let stage = "load";
  try {
    const removeBackground = await loadRemoveBackground();
    stage = "run";
    const progress = (key, current, total) => self.postMessage({ id, type: "progress", key, current, total });
    const blob = await removeBackground(image, { ...config, progress });
    self.postMessage({ id, type: "done", blob });
  } catch (err) {
    self.postMessage({ id, type: "error", stage, message: (err && err.message) || String(err) });
  }
};
`;

let worker: Worker | null = null;
let workerUrl: string | null = null;
let workerUnavailable = false;
let nextJobId = 0;

function getWorker(): Worker | null {
  if (worker) return worker;
  if (workerUnavailable || typeof Worker === "undefined") return null;
  try {
    workerUrl = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" }));
    worker = new Worker(workerUrl, { type: "module" });
    return worker;
  } catch (err) {
    console.warn("[BG Removal] Web Worker unavailable, using the main thread:", err);
    workerUnavailable = true;
    terminateWorker();
    return null;
  }
}

/** Kills the worker (and any hung job in it); the next job starts a fresh one. */
function terminateWorker() {
  worker?.terminate();
  worker = null;
  if (workerUrl) URL.revokeObjectURL(workerUrl);
  workerUrl = null;
}

type ProgressReporter = (key: string, current: number, total: number) => void;

function runInWorker(image: Blob, report: ProgressReporter): Promise<Blob> {
  const w = getWorker();
  if (!w) return Promise.reject(new WorkerUnavailableError("No worker"));
  const id = ++nextJobId;

  return new Promise<Blob>((resolve, reject) => {
    let stallTimer: ReturnType<typeof setTimeout> | undefined;

    const finish = (err: Error | null, blob?: Blob) => {
      clearTimeout(stallTimer);
      w.removeEventListener("message", onMessage);
      w.removeEventListener("error", onError);
      if (err) {
        terminateWorker();
        reject(err);
      } else {
        resolve(blob!);
      }
    };
    const armStallTimer = () => {
      clearTimeout(stallTimer);
      stallTimer = setTimeout(
        () => finish(new Error("Background removal stopped responding. Please try again.")),
        STALL_TIMEOUT_MS
      );
    };
    const onMessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg || msg.id !== id) return;
      armStallTimer();
      if (msg.type === "progress") {
        report(msg.key, msg.current, msg.total);
      } else if (msg.type === "done") {
        finish(null, msg.blob);
      } else if (msg.type === "error") {
        // A module that will not load inside the worker may still load on the page.
        finish(msg.stage === "load" ? new WorkerUnavailableError(msg.message) : new Error(msg.message));
      }
    };
    // Fires when the worker script itself cannot start (e.g. blocked by CSP).
    const onError = (event: ErrorEvent) => {
      event.preventDefault();
      finish(new WorkerUnavailableError(event.message || "Worker failed to start"));
    };

    w.addEventListener("message", onMessage);
    w.addEventListener("error", onError);
    armStallTimer();
    w.postMessage({ id, image, config: SEGMENTATION_CONFIG });
  });
}

/**
 * Loads @imgly/background-removal natively in the browser via ESM CDN.
 * Intentionally avoids bundler-transformed imports because Next.js 16 Turbopack
 * breaks onnxruntime-web's default export and dynamic blob: WASM worker imports.
 */
async function loadRemoveBackgroundFn(): Promise<any> {
  if (cachedRemoveBackgroundFn) return cachedRemoveBackgroundFn;

  const importRuntime = new Function("url", "return import(url)");
  let lastError: unknown = null;
  for (const url of MODULE_URLS) {
    try {
      const mod = await importRuntime(url);
      const fn = mod?.removeBackground || mod?.default;
      if (typeof fn === "function") {
        cachedRemoveBackgroundFn = fn;
        return fn;
      }
    } catch (err) {
      lastError = err;
      console.warn(`[BG Removal] Failed to load from ${url}:`, err);
    }
  }

  throw lastError || new Error("Could not load AI background removal module.");
}

/** Fallback when no worker can run. It cannot be killed, but a hang still rejects. */
function runOnMainThread(image: Blob, report: ProgressReporter): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    let stallTimer: ReturnType<typeof setTimeout> | undefined;
    let settled = false;
    const settle = (err: Error | null, blob?: Blob) => {
      if (settled) return;
      settled = true;
      clearTimeout(stallTimer);
      if (err) reject(err);
      else resolve(blob!);
    };
    const armStallTimer = () => {
      clearTimeout(stallTimer);
      stallTimer = setTimeout(
        () => settle(new Error("Background removal stopped responding. Please try again.")),
        STALL_TIMEOUT_MS
      );
    };

    armStallTimer();
    loadRemoveBackgroundFn()
      .then((removeBackground) => {
        armStallTimer();
        return removeBackground(image, {
          ...SEGMENTATION_CONFIG,
          progress: (key: string, current: number, total: number) => {
            if (settled) return;
            armStallTimer();
            report(key, current, total);
          },
        });
      })
      .then(
        (blob: Blob) => settle(null, blob),
        (err: unknown) => settle(err instanceof Error ? err : new Error(String(err)))
      );
  });
}

/**
 * AI Background Removal using @imgly/background-removal (ISNet ONNX model).
 * Produces a clean transparent PNG cutout on any background.
 */
export async function removeBackgroundWithAI(
  file: File,
  onProgress?: BgRemovalProgressCallback
): Promise<File> {
  if (typeof window === "undefined") return file;

  onProgress?.(5, "Initializing AI model...");
  const inputBlob = await resizeImageForSegmentation(file, MAX_INPUT_DIM);

  const report: ProgressReporter = (key, current, total) => {
    if (!onProgress || !total) return;
    const ratio = Math.min(1, Math.max(0, current / total));
    if (key.startsWith("fetch:")) {
      onProgress(Math.round(5 + ratio * 70), "Downloading AI model...");
    } else if (key.startsWith("compute:")) {
      onProgress(Math.round(75 + ratio * 23), "Removing background...");
    }
  };

  const blob = await runExclusive(async () => {
    try {
      return await runInWorker(inputBlob, report);
    } catch (err) {
      if (!(err instanceof WorkerUnavailableError)) throw err;
      console.warn("[BG Removal] Worker could not run, using the main thread:", err.message);
      workerUnavailable = true;
      return await runOnMainThread(inputBlob, report);
    }
  });

  if (!blob || blob.size === 0) {
    throw new Error("AI background removal returned an empty image.");
  }

  onProgress?.(100, "Done!");
  const cleanName = file.name.replace(/\.[^/.]+$/, "") + ".png";
  return new File([blob], cleanName, { type: "image/png" });
}


/**
 * Smart background removal:
 * Always runs full AI segmentation (ISNet) first for both club logos and FIFA card / player photos,
 * guaranteeing any background (solid, dark, colored, gradient, photo) is removed cleanly into a PNG.
 * For logos, also trims empty transparent padding so only the crisp logo is saved.
 */
export async function smartRemoveBackground(
  file: File,
  isLogo = false,
  onProgress?: BgRemovalProgressCallback
): Promise<File> {
  if (typeof window === "undefined") return file;

  try {
    // Hangs are caught by the stall watchdog in removeBackgroundWithAI.
    const aiFile = await removeBackgroundWithAI(file, onProgress);
    if (isLogo) {
      return await trimTransparentFile(aiFile);
    }
    // Person photos: clean leftover background, then crop to the subject so
    // it fills its frame.
    try {
      const canvas = await blobToCanvas(aiFile);
      cleanSubjectMask(canvas);
      const trimmed = trimTransparentCanvas(canvas, 0.01);
      const blob = await canvasToPngBlob(trimmed);
      if (blob) return new File([blob], aiFile.name, { type: "image/png" });
    } catch (cleanErr) {
      console.warn("[BG Removal] Cutout clean-up skipped:", cleanErr);
    }
    return aiFile;
  } catch (aiErr) {
    console.error("[BG Removal] AI removal failed:", aiErr);
    if (isLogo) {
      // Fallback for logos if offline/CDN blocked
      return await removeSolidBackground(file);
    }
    throw aiErr;
  }
}
