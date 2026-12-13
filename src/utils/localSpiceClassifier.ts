import type * as TfTypes from '@tensorflow/tfjs';
import type { MobileNet } from '@tensorflow-models/mobilenet';
import {
  SPICE_CATALOG,
  SPICE_CLASSES,
  type SpiceClassKey,
} from '../data/spices';
import type { ClassificationResult } from '../components/ClassifierStudio';

interface VisualDescriptor {
  vector: number[];
  meanSat: number;
  meanVal: number;
  fineEdge: number;
  coarseEdge: number;
  fineToCoarse: number;
  yellowRatio: number;
  greenRatio: number;
  darkRatio: number;
  oliveTanRatio: number;
}

interface ClassPrototype {
  key: SpiceClassKey;
  views: Float32Array[];
  descriptors: VisualDescriptor[];
}

interface LocalEngineState {
  tf: typeof TfTypes | null;
  model: MobileNet | null;
  prototypes: ClassPrototype[];
  mode: 'mobilenet' | 'descriptor-only';
}

interface CropSpec {
  frac: number;
  ox: number;
  oy: number;
  flip?: boolean;
  rotateDeg?: number;
  brightness?: number;
  contrast?: number;
}

// Tailored pure-spice inner crops for each reference photograph so zero bowl rim,
// teak wood background, or linen cloth contaminates any class prototype.
const CLASS_REFERENCE_CROPS: Record<SpiceClassKey, CropSpec[]> = {
  Black_Pepper: [
    { frac: 0.44, ox: 0, oy: 0 },
    { frac: 0.34, ox: 0, oy: 0, rotateDeg: 90 },
    { frac: 0.4, ox: 0.03, oy: -0.02, flip: true },
    { frac: 0.36, ox: -0.02, oy: 0.02, brightness: 1.12, contrast: 1.06 },
  ],
  Green_Cardamom: [
    { frac: 0.44, ox: 0, oy: 0 },
    { frac: 0.34, ox: 0, oy: 0, rotateDeg: 90 },
    { frac: 0.4, ox: 0.02, oy: 0.02, flip: true },
    { frac: 0.36, ox: -0.02, oy: -0.02, brightness: 1.08 },
  ],
  Black_Cardamom: [
    { frac: 0.44, ox: 0, oy: 0 },
    { frac: 0.36, ox: 0, oy: 0, rotateDeg: 90 },
    { frac: 0.42, ox: -0.02, oy: 0.02, flip: true },
    { frac: 0.38, ox: 0.02, oy: -0.02, brightness: 1.1 },
  ],
  Tejpata: [
    { frac: 0.42, ox: 0.03, oy: -0.02 },
    { frac: 0.34, ox: 0.05, oy: -0.03, rotateDeg: 90 },
    { frac: 0.44, ox: 0.02, oy: 0, flip: true },
    { frac: 0.36, ox: 0.04, oy: 0.02, brightness: 1.08 },
  ],
  Kala_Jeera: [
    { frac: 0.4, ox: 0, oy: 0 },
    { frac: 0.3, ox: 0, oy: 0 },
    { frac: 0.38, ox: 0, oy: 0, rotateDeg: 90 },
    { frac: 0.36, ox: 0.02, oy: -0.02, flip: true },
    // Higher-contrast darker variant matching jet-black Kala Jeera / Kalonji photos
    { frac: 0.34, ox: 0, oy: 0, brightness: 0.84, contrast: 1.24 },
    // Brighter white-balanced variant matching white-plate / bright daylight Kala Jeera photos
    { frac: 0.36, ox: -0.02, oy: 0.02, brightness: 1.18, contrast: 1.12 },
  ],
  Turmeric: [
    // Golden turmeric powder inside the brass bowl (left of center)
    { frac: 0.25, ox: -0.08, oy: 0.02 },
    { frac: 0.22, ox: -0.08, oy: 0.02, rotateDeg: 90 },
    // Whole dried banded turmeric rhizomes (right of center)
    { frac: 0.34, ox: 0.21, oy: 0.08 },
    { frac: 0.32, ox: 0.2, oy: 0.06, flip: true },
  ],
  Long_Pepper: [
    { frac: 0.44, ox: 0, oy: 0 },
    { frac: 0.35, ox: 0, oy: 0, rotateDeg: 90 },
    { frac: 0.4, ox: 0.02, oy: -0.02, flip: true },
    { frac: 0.36, ox: -0.02, oy: 0.02, brightness: 1.1 },
  ],
};

let enginePromise: Promise<LocalEngineState> | null = null;

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Unable to load image: ${src}`));
    img.src = src;
  });
}

function renderBoxCanvas(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  options?: { flip?: boolean; rotateDeg?: number; brightness?: number; contrast?: number }
): HTMLCanvasElement {
  const size = 224;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.save();
  const b = options?.brightness ?? 1;
  const c = options?.contrast ?? 1;
  if (b !== 1 || c !== 1) {
    ctx.filter = `brightness(${b}) contrast(${c})`;
  }

  ctx.translate(size / 2, size / 2);
  if (options?.rotateDeg) {
    ctx.rotate((options.rotateDeg * Math.PI) / 180);
  }
  if (options?.flip) {
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, sx, sy, sw, sh, -size / 2, -size / 2, size, size);
  ctx.restore();
  return canvas;
}

function renderSpecCanvas(img: HTMLImageElement, spec: CropSpec): HTMLCanvasElement {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const minSide = Math.min(w, h);
  const cropSide = Math.max(16, minSide * spec.frac);
  const cx = w / 2 + spec.ox * minSide;
  const cy = h / 2 + spec.oy * minSide;
  const sx = Math.max(0, Math.min(w - cropSide, cx - cropSide / 2));
  const sy = Math.max(0, Math.min(h - cropSide, cy - cropSide / 2));
  return renderBoxCanvas(img, sx, sy, cropSide, cropSide, spec);
}

/**
 * Automatically locates the foreground spice cluster in a user photograph
 * so white plates, paper, or tabletop margins do not distort local recognition.
 */
function findForegroundBox(img: HTMLImageElement): {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
} {
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;
  const grid = 80;
  const probe = document.createElement('canvas');
  probe.width = grid;
  probe.height = grid;
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    const minSide = Math.min(origW, origH);
    return {
      sx: (origW - minSide) / 2,
      sy: (origH - minSide) / 2,
      sw: minSide,
      sh: minSide,
    };
  }

  ctx.drawImage(img, 0, 0, grid, grid);
  const data = ctx.getImageData(0, 0, grid, grid).data;

  // Estimate background color from the four corners
  const cornerCoords = [
    [2, 2],
    [grid - 3, 2],
    [2, grid - 3],
    [grid - 3, grid - 3],
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const [cx, cy] of cornerCoords) {
    const i = (cy * grid + cx) * 4;
    bgR += data[i];
    bgG += data[i + 1];
    bgB += data[i + 2];
  }
  bgR /= 4;
  bgG /= 4;
  bgB /= 4;

  // Check if corners actually agree (indicates a clean uniform background like white/table)
  let cornerSpread = 0;
  for (const [cx, cy] of cornerCoords) {
    const i = (cy * grid + cx) * 4;
    cornerSpread +=
      Math.abs(data[i] - bgR) +
      Math.abs(data[i + 1] - bgG) +
      Math.abs(data[i + 2] - bgB);
  }

  if (cornerSpread / 12 > 32) {
    // Full-frame close-up texture with no uniform margin — take centered square
    const minSide = Math.min(origW, origH);
    return {
      sx: (origW - minSide) / 2,
      sy: (origH - minSide) / 2,
      sw: minSide,
      sh: minSide,
    };
  }

  let minX = grid;
  let minY = grid;
  let maxX = 0;
  let maxY = 0;
  let fgCount = 0;

  for (let y = 2; y < grid - 2; y++) {
    for (let x = 2; x < grid - 2; x++) {
      const i = (y * grid + x) * 4;
      const dist =
        Math.abs(data[i] - bgR) +
        Math.abs(data[i + 1] - bgG) +
        Math.abs(data[i + 2] - bgB);
      if (dist > 68) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        fgCount += 1;
      }
    }
  }

  if (fgCount < grid * grid * 0.04 || maxX <= minX + 6 || maxY <= minY + 6) {
    const minSide = Math.min(origW, origH);
    return {
      sx: (origW - minSide) / 2,
      sy: (origH - minSide) / 2,
      sw: minSide,
      sh: minSide,
    };
  }

  const boxW = ((maxX - minX) / grid) * origW;
  const boxH = ((maxY - minY) / grid) * origH;
  const cx = ((minX + maxX) / 2 / grid) * origW;
  const cy = ((minY + maxY) / 2 / grid) * origH;
  // Square around foreground cluster slightly inset to keep background minimal
  const side = Math.max(32, Math.min(origW, origH, Math.max(boxW, boxH) * 0.94));
  const sx = Math.max(0, Math.min(origW - side, cx - side / 2));
  const sy = Math.max(0, Math.min(origH - side, cy - side / 2));
  return { sx, sy, sw: side, sh: side };
}

function normalizeVector(arr: Float32Array): Float32Array {
  let sumSq = 0;
  for (let i = 0; i < arr.length; i++) {
    sumSq += arr[i] * arr[i];
  }
  const norm = Math.sqrt(sumSq) || 1;
  const out = new Float32Array(arr.length);
  for (let i = 0; i < arr.length; i++) {
    out[i] = arr[i] / norm;
  }
  return out;
}

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
  }
  return dot;
}

/**
 * Extracts background-masked HSV colour distribution and multi-scale
 * grain-size texture frequencies (crucial for distinguishing fine Kala Jeera
 * seeds from larger Black Peppercorns, Black Cardamom pods, and Long Pepper).
 */
function extractVisualDescriptor(canvas: HTMLCanvasElement): VisualDescriptor {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      vector: new Array(28).fill(0),
      meanSat: 0,
      meanVal: 0,
      fineEdge: 0,
      coarseEdge: 0,
      fineToCoarse: 0,
      yellowRatio: 0,
      greenRatio: 0,
      darkRatio: 0,
      oliveTanRatio: 0,
    };
  }

  const size = canvas.width;
  const data = ctx.getImageData(0, 0, size, size).data;

  const hueBins = new Array<number>(16).fill(0);
  const satBins = new Array<number>(4).fill(0);
  const valBins = new Array<number>(4).fill(0);

  let fgPixels = 0;
  let sumSat = 0;
  let sumVal = 0;
  let yellowCount = 0;
  let greenCount = 0;
  let darkCount = 0;
  let oliveTanCount = 0;
  let fineEdgeSum = 0;
  let coarseEdgeSum = 0;

  const margin = Math.floor(size * 0.08);
  const step = 2;

  const getLum = (px: number, py: number) => {
    const i = (py * size + px) * 4;
    return (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
  };

  for (let y = margin; y < size - margin - 6; y += step) {
    for (let x = margin; x < size - margin - 6; x += step) {
      const idx = (y * size + x) * 4;
      const r = data[idx] / 255;
      const g = data[idx + 1] / 255;
      const b = data[idx + 2] / 255;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const delta = max - min;
      const v = max;
      const s = max === 0 ? 0 : delta / max;

      // Skip uniform white / bright neutral studio backdrop pixels
      if (v > 0.87 && s < 0.09) {
        continue;
      }

      let h = 0;
      if (delta > 0.0001) {
        if (max === r) {
          h = ((g - b) / delta) % 6;
        } else if (max === g) {
          h = (b - r) / delta + 2;
        } else {
          h = (r - g) / delta + 4;
        }
        h *= 60;
        if (h < 0) h += 360;
      }

      const hIdx = Math.min(15, Math.floor((h / 360) * 16));
      const sIdx = Math.min(3, Math.floor(s * 4));
      const vIdx = Math.min(3, Math.floor(v * 4));

      hueBins[hIdx] += 0.2 + s * 0.8;
      satBins[sIdx] += 1;
      valBins[vIdx] += 1;

      sumSat += s;
      sumVal += v;

      if (h >= 24 && h <= 60 && s >= 0.36 && v >= 0.34) yellowCount += 1;
      if (h >= 62 && h <= 145 && s >= 0.14 && v >= 0.28) greenCount += 1;
      if (h >= 34 && h <= 78 && s >= 0.14 && s <= 0.45 && v >= 0.3 && v <= 0.72) {
        oliveTanCount += 1;
      }
      if (v <= 0.3) darkCount += 1;

      const lum = getLum(x, y);
      // Fine-scale (1-2px) grain edges vs coarse-scale (6px) pod/stick edges
      fineEdgeSum += Math.abs(lum - getLum(x + 2, y)) + Math.abs(lum - getLum(x, y + 2));
      coarseEdgeSum += Math.abs(lum - getLum(x + 6, y)) + Math.abs(lum - getLum(x, y + 6));
      fgPixels += 1;
    }
  }

  const denom = fgPixels || 1;
  const meanSat = sumSat / denom;
  const meanVal = sumVal / denom;
  const fineEdge = Math.min(1, (fineEdgeSum / denom) * 4.0);
  const coarseEdge = Math.min(1, (coarseEdgeSum / denom) * 3.2);
  const fineToCoarse = Math.min(1.5, fineEdge / (coarseEdge + 0.08));

  const yellowRatio = yellowCount / denom;
  const greenRatio = greenCount / denom;
  const darkRatio = darkCount / denom;
  const oliveTanRatio = oliveTanCount / denom;

  const hueSum = hueBins.reduce((a, b) => a + b, 0) || 1;
  const rawVec = [
    ...hueBins.map((v) => v / hueSum),
    ...satBins.map((v) => v / denom),
    ...valBins.map((v) => v / denom),
    fineEdge * 0.9,
    coarseEdge * 0.7,
    Math.min(1, fineToCoarse * 0.65),
    yellowRatio * 1.4,
  ];

  let norm = 0;
  for (const val of rawVec) norm += val * val;
  const scale = Math.sqrt(norm) || 1;

  return {
    vector: rawVec.map((v) => v / scale),
    meanSat,
    meanVal,
    fineEdge,
    coarseEdge,
    fineToCoarse,
    yellowRatio,
    greenRatio,
    darkRatio,
    oliveTanRatio,
  };
}

function descriptorSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i];
  }
  return dot;
}

function extractEmbedding(
  tf: typeof TfTypes,
  model: MobileNet,
  canvas: HTMLCanvasElement
): Float32Array {
  return tf.tidy(() => {
    const activation = model.infer(canvas, true);
    const flat = activation.flatten();
    const data = flat.dataSync();
    return normalizeVector(new Float32Array(data));
  });
}

async function initLocalEngine(): Promise<LocalEngineState> {
  let tfModule: typeof TfTypes | null = null;
  let model: MobileNet | null = null;
  let mode: 'mobilenet' | 'descriptor-only' = 'mobilenet';

  try {
    const [tf, mobilenet] = await Promise.all([
      import('@tensorflow/tfjs'),
      import('@tensorflow-models/mobilenet'),
    ]);
    await tf.ready();
    model = await mobilenet.load({ version: 2, alpha: 1.0 });
    tfModule = tf;
  } catch {
    mode = 'descriptor-only';
  }

  const prototypes: ClassPrototype[] = [];

  for (const key of SPICE_CLASSES) {
    const spice = SPICE_CATALOG[key];
    const img = await loadHtmlImage(spice.imageUrl);
    const cropSpecs = CLASS_REFERENCE_CROPS[key];

    const views: Float32Array[] = [];
    const descriptors: VisualDescriptor[] = [];

    for (const spec of cropSpecs) {
      const canvas = renderSpecCanvas(img, spec);
      descriptors.push(extractVisualDescriptor(canvas));
      if (tfModule && model) {
        views.push(extractEmbedding(tfModule, model, canvas));
      }
    }

    prototypes.push({
      key,
      views,
      descriptors,
    });
  }

  return {
    tf: tfModule,
    model,
    prototypes,
    mode,
  };
}

export function preloadLocalClassifier(): void {
  if (!enginePromise) {
    enginePromise = initLocalEngine().catch((err) => {
      enginePromise = null;
      throw err;
    });
  }
}

function buildLocalBotanicalNotes(
  spiceKey: SpiceClassKey,
  desc: VisualDescriptor
): {
  formDetected: string;
  visualCues: string[];
  qualityAssessment: string;
  aiCommentary: string;
} {
  const spice = SPICE_CATALOG[spiceKey];
  const isFineGround = desc.fineEdge < 0.2;

  const formBySpice: Record<SpiceClassKey, string> = {
    Black_Pepper: isFineGround ? 'Cracked or ground black pepper' : 'Whole dried peppercorns',
    Green_Cardamom: isFineGround ? 'Ground cardamom seeds' : 'Whole pale green ribbed pods',
    Black_Cardamom: 'Whole smoky dark fibrous pods',
    Tejpata: 'Whole dried aromatic bay leaves',
    Kala_Jeera: 'Whole slender dark cumin seeds',
    Turmeric: isFineGround ? 'Ground golden turmeric powder' : 'Whole rhizome / haldi specimen',
    Long_Pepper: 'Whole elongated catkin spikes',
  };

  const cuesBySpice: Record<SpiceClassKey, string[]> = {
    Black_Pepper: [
      'Deep charcoal-brown wrinkled spherical surface texture',
      'Dense granular clusters characteristic of Piper nigrum',
      'Low-luminance matte outer pericarp ridges',
    ],
    Green_Cardamom: [
      'Pale sage-green oval capsule silhouette with fine striations',
      'Soft natural chlorophyll tone across pod husks',
      'Compact spindle-shaped pods typical of Elettaria cardamomum',
    ],
    Black_Cardamom: [
      'Coarse dark brown longitudinally ribbed pod husk',
      'Broad, robust smoke-cured capsule proportions',
      'Deep earthy patina characteristic of Amomum subulatum',
    ],
    Tejpata: [
      'Elongated olive-brown dried leaf structure',
      'Prominent longitudinal leaf venation and papery surface',
      'Muted warm herbal colouration typical of Cinnamomum tamala',
    ],
    Kala_Jeera: [
      'Slender, fine dark brown-black aromatic seed grains',
      'High fine-grain seed density distinct from larger peppercorns',
      'Uniform earthy-dark curved seed clustering',
    ],
    Turmeric: [
      'Rich golden-ochre curcumin pigment intensity',
      'Warm saffron-yellow saturation across surface planes',
      'Earthy banded rhizome or finely milled golden texture',
    ],
    Long_Pepper: [
      'Elongated cylindrical dark grey-brown catkin spikes',
      'Cross-textured fused drupelet surface pattern',
      'Distinctive narrow cone silhouette of Piper longum',
    ],
  };

  const brightnessNote =
    desc.meanVal > 0.6
      ? 'Bright, crisp lighting reveals clean surface coloration.'
      : desc.meanVal < 0.24
        ? 'Deep shadowed tone with rich natural pigment density.'
        : 'Balanced natural lighting with clear botanical texture.';

  const textureNote =
    desc.fineEdge > 0.34
      ? 'High surface detail indicates intact whole spice structure.'
      : 'Smooth visual surface suggests finely milled or softly lit specimen.';

  return {
    formDetected: formBySpice[spiceKey],
    visualCues: cuesBySpice[spiceKey],
    qualityAssessment: `${brightnessNote} ${textureNote}`,
    aiCommentary: `${spice.displayName} (${spice.botanicalName}, known traditionally as ${spice.sanskritName} or ${spice.tamilName}) originates from ${spice.origin}. It carries ${spice.aromaNotes.toLowerCase()}, aligned in classical Indian Dravyaguna as ${spice.ayurvedicRasa}. Best bloomed gently in warm ghee or dry-roasted whole for ${spice.uses.toLowerCase()}`,
  };
}

export async function classifySpiceLocally(dataUrl: string): Promise<ClassificationResult> {
  if (!enginePromise) {
    enginePromise = initLocalEngine().catch((err) => {
      enginePromise = null;
      throw err;
    });
  }

  const engine = await enginePromise;
  const userImg = await loadHtmlImage(dataUrl);

  // Foreground-focused views isolate the spice pile even on white or patterned backgrounds
  const fgBox = findForegroundBox(userImg);
  const fgCanvas = renderBoxCanvas(userImg, fgBox.sx, fgBox.sy, fgBox.sw, fgBox.sh);

  const innerInset = fgBox.sw * 0.16;
  const coreW = Math.max(24, fgBox.sw - innerInset * 2);
  const coreH = Math.max(24, fgBox.sh - innerInset * 2);
  const coreCanvas = renderBoxCanvas(
    userImg,
    fgBox.sx + innerInset,
    fgBox.sy + innerInset,
    coreW,
    coreH
  );
  const tightInset = fgBox.sw * 0.26;
  const tightW = Math.max(24, fgBox.sw - tightInset * 2);
  const tightH = Math.max(24, fgBox.sh - tightInset * 2);
  const tightCoreCanvas = renderBoxCanvas(
    userImg,
    fgBox.sx + tightInset,
    fgBox.sy + tightInset,
    tightW,
    tightH
  );
  const rotatedCoreCanvas = renderBoxCanvas(
    userImg,
    fgBox.sx + innerInset,
    fgBox.sy + innerInset,
    coreW,
    coreH,
    { rotateDeg: 90 }
  );

  const userDescFg = extractVisualDescriptor(fgCanvas);
  const userDescCore = extractVisualDescriptor(coreCanvas);
  const userDescTight = extractVisualDescriptor(tightCoreCanvas);

  const userEmbeddings: Float32Array[] = [];
  if (engine.tf && engine.model) {
    userEmbeddings.push(
      extractEmbedding(engine.tf, engine.model, fgCanvas),
      extractEmbedding(engine.tf, engine.model, coreCanvas),
      extractEmbedding(engine.tf, engine.model, tightCoreCanvas),
      extractEmbedding(engine.tf, engine.model, rotatedCoreCanvas)
    );
  }

  const rawScores = engine.prototypes.map((proto) => {
    // Best matching visual descriptor across prototype views
    let bestDescSim = 0;
    for (const pDesc of proto.descriptors) {
      const sFg = descriptorSimilarity(userDescFg.vector, pDesc.vector);
      const sCore = descriptorSimilarity(userDescCore.vector, pDesc.vector);
      const sTight = descriptorSimilarity(userDescTight.vector, pDesc.vector);
      bestDescSim = Math.max(bestDescSim, sFg, sCore, sTight);
    }

    // Top-3 average cosine similarity across MobileNetV2 embeddings (handles multi-form spices cleanly)
    let embSim = 0;
    if (userEmbeddings.length > 0 && proto.views.length > 0) {
      const sims: number[] = [];
      for (const uVec of userEmbeddings) {
        for (const pVec of proto.views) {
          sims.push(cosineSimilarity(uVec, pVec));
        }
      }
      sims.sort((a, b) => b - a);
      const topK = sims.slice(0, Math.min(3, sims.length));
      embSim = topK.reduce((a, b) => a + b, 0) / topK.length;
    }

    // Calibrated botanical trait reinforcement using tightest pure-spice descriptor
    const activeDesc = userDescTight.darkRatio > userDescCore.darkRatio ? userDescTight : userDescCore;
    let traitBonus = 0;
    if (proto.key === 'Turmeric' && activeDesc.yellowRatio > 0.2) {
      traitBonus += Math.min(0.16, activeDesc.yellowRatio * 0.24);
    } else if (proto.key === 'Green_Cardamom' && activeDesc.greenRatio > 0.14) {
      traitBonus += Math.min(0.11, activeDesc.greenRatio * 0.2);
    } else if (
      proto.key === 'Kala_Jeera' &&
      activeDesc.darkRatio > 0.3 &&
      activeDesc.fineEdge > 0.38 &&
      activeDesc.fineToCoarse > 0.94
    ) {
      // Fine, dense dark grain structure strongly characterizes Kala Jeera / Shahi Jeera / Kalonji
      traitBonus += Math.min(
        0.11,
        (activeDesc.fineToCoarse - 0.9) * 0.16 + (activeDesc.fineEdge - 0.36) * 0.1
      );
    } else if (
      proto.key === 'Tejpata' &&
      activeDesc.oliveTanRatio > 0.35 &&
      activeDesc.fineEdge < 0.32
    ) {
      traitBonus += 0.05;
    }

    const combined =
      engine.mode === 'mobilenet'
        ? 0.72 * embSim + 0.28 * bestDescSim + traitBonus
        : bestDescSim + traitBonus;

    return {
      spiceClass: proto.key,
      displayName: SPICE_CATALOG[proto.key].displayName,
      rawSim: combined,
      embSim,
      bestDescSim,
    };
  });

  // Calibrated softmax probabilities
  const temperature = engine.mode === 'mobilenet' ? 0.065 : 0.082;
  const maxRaw = Math.max(...rawScores.map((r) => r.rawSim));
  const expValues = rawScores.map((r) => Math.exp((r.rawSim - maxRaw) / temperature));
  const expSum = expValues.reduce((a, b) => a + b, 0) || 1;

  const probabilities = rawScores
    .map((r, idx) => ({
      spiceClass: r.spiceClass,
      displayName: r.displayName,
      score: Number(((expValues[idx] / expSum) * 100).toFixed(2)),
      embSim: r.embSim,
      bestDescSim: r.bestDescSim,
    }))
    .sort((a, b) => b.score - a.score);

  const top = probabilities[0];
  const isRecognized =
    engine.mode === 'mobilenet'
      ? (top.embSim >= 0.24 || (top.embSim >= 0.19 && top.bestDescSim >= 0.84)) && top.score >= 18
      : top.score >= 18;

  if (!isRecognized) {
    return {
      predictedClass: 'Unknown',
      displayName: 'Unrecognized Specimen',
      confidence: Number(Math.max(12, Math.min(48, top.score)).toFixed(2)),
      isRecognizedSpice: false,
      formDetected: 'Unclear or non-matching specimen',
      probabilities: probabilities.map(({ spiceClass, displayName, score }) => ({
        spiceClass,
        displayName,
        score,
      })),
      visualCues: [
        'Visual features do not closely match the Indian spice specimens',
        'Try photographing the spice closer in clear, even natural light',
      ],
      qualityAssessment: 'Center the spice closely in frame for sharper local recognition.',
      aiCommentary:
        'The local MobileNetV2 engine could not confidently match this image to a known Indian spice specimen. Try a closer, well-lit photograph of the spice.',
      spiceInfo: null,
    };
  }

  const matched = SPICE_CATALOG[top.spiceClass];
  const notes = buildLocalBotanicalNotes(top.spiceClass, userDescCore);

  return {
    predictedClass: top.spiceClass,
    displayName: matched.displayName,
    confidence: top.score,
    isRecognizedSpice: true,
    formDetected: notes.formDetected,
    probabilities: probabilities.map(({ spiceClass, displayName, score }) => ({
      spiceClass,
      displayName,
      score,
    })),
    visualCues: notes.visualCues,
    qualityAssessment: notes.qualityAssessment,
    aiCommentary: notes.aiCommentary,
    spiceInfo: {
      Origin: matched.origin,
      Importance: matched.importance,
      Uses: matched.uses,
    },
  };
}
