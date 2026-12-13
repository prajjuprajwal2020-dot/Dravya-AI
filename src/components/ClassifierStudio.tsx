import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  FileImage,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  SPICE_CATALOG,
  type SpiceClassKey,
} from '../data/spices';
import {
  classifySpiceLocally,
  preloadLocalClassifier,
} from '../utils/localSpiceClassifier';
import {
  isVoiceSupported,
  speakSpiceIdentification,
  stopSpiceVoice,
} from '../utils/spiceVoice';
import { KolamCorner, KolamMedallion } from './KolamOrnament';

export interface ClassificationResult {
  predictedClass: SpiceClassKey | 'Unknown';
  displayName: string;
  confidence: number;
  isRecognizedSpice: boolean;
  formDetected: string;
  probabilities: Array<{
    spiceClass: SpiceClassKey;
    displayName: string;
    score: number;
  }>;
  visualCues: string[];
  qualityAssessment: string;
  aiCommentary: string;
  spiceInfo: {
    Origin: string;
    Importance: string;
    Uses: string;
  } | null;
}

interface ScanHistoryEntry {
  id: string;
  timestamp: string;
  displayName: string;
  predictedClass: SpiceClassKey | 'Unknown';
  confidence: number;
  thumbnail: string;
  result: ClassificationResult;
}

const HISTORY_STORAGE_KEY = 'dravya_ai_scan_ledger_v1';
const VOICE_MUTE_STORAGE_KEY = 'dravya_ai_voice_muted_v1';

interface ClassifierStudioProps {
  onConsultAI: (spiceKey: SpiceClassKey) => void;
  onAddToBlend: (spiceKey: SpiceClassKey) => void;
  uploadTriggerCount: number;
}

async function createThumbnail(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const size = 128;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      const scale = Math.max(size / img.width, size / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function ClassifierStudio({
  onConsultAI,
  onAddToBlend,
  uploadTriggerCount,
}: ClassifierStudioProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [fileName, setFileName] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ClassificationResult | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(VOICE_MUTE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [history, setHistory] = useState<ScanHistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, 24) : [];
    } catch {
      return [];
    }
  });

  const voiceAvailable = isVoiceSupported();

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(VOICE_MUTE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      if (next) {
        stopSpiceVoice();
        setIsSpeaking(false);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    preloadLocalClassifier();
    return () => {
      stopSpiceVoice();
    };
  }, []);

  useEffect(() => {
    if (uploadTriggerCount > 0) {
      fileInputRef.current?.click();
    }
  }, [uploadTriggerCount]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const persistHistory = useCallback((next: ScanHistoryEntry[]) => {
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota limits
    }
  }, []);

  const loadFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg('Specimen image must be smaller than 8 MB.');
      return;
    }

    setErrorMsg(null);
    setResult(null);
    setFileName(file.name);
    setMimeType(file.type || 'image/jpeg');

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setPreviewUrl(dataUrl);
      const commaIdx = dataUrl.indexOf(',');
      setImageBase64(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleOpenCamera = useCallback(async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Camera capture is not available in this browser. Please upload a photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 960 }, height: { ideal: 960 } },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setErrorMsg('Camera access was denied. You can upload a spice photo from your device instead.');
    }
  }, []);

  const handleCaptureFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 640;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setPreviewUrl(dataUrl);
    setMimeType('image/jpeg');
    setFileName('camera_specimen.jpg');
    const commaIdx = dataUrl.indexOf(',');
    setImageBase64(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl);
    setResult(null);
    stopCamera();
  }, [stopCamera]);

  const handleClassify = useCallback(async () => {
    if (!previewUrl) {
      setErrorMsg('Upload or capture a spice photo before running identification.');
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);

    try {
      const payload = await classifySpiceLocally(previewUrl);
      setResult(payload);

      if (!isMuted && voiceAvailable) {
        speakSpiceIdentification(
          {
            displayName: payload.displayName,
            origin: payload.spiceInfo?.Origin ?? null,
            isRecognized: payload.isRecognizedSpice,
          },
          setIsSpeaking
        );
      }

      const thumb = await createThumbnail(previewUrl);
      const entry: ScanHistoryEntry = {
        id: `${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        displayName: payload.displayName,
        predictedClass: payload.predictedClass,
        confidence: payload.confidence,
        thumbnail: thumb,
        result: payload,
      };
      persistHistory([entry, ...history].slice(0, 24));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to classify specimen.');
    } finally {
      setIsAnalyzing(false);
    }
  }, [history, isMuted, persistHistory, previewUrl, voiceAvailable]);

  const handleReset = () => {
    stopCamera();
    stopSpiceVoice();
    setIsSpeaking(false);
    setPreviewUrl(null);
    setImageBase64(null);
    setFileName('');
    setResult(null);
    setErrorMsg(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const matchedCatalog =
    result && result.isRecognizedSpice && result.predictedClass !== 'Unknown'
      ? SPICE_CATALOG[result.predictedClass]
      : null;

  return (
    <section id="classifier" aria-labelledby="classifier-heading" className="scroll-mt-24 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-mud-300 pb-5">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.22em] text-lavender-700">
            Botanical Vision Folio · Dravya AI
          </p>
          <h2 id="classifier-heading" className="text-4xl lg:text-5xl font-semibold text-mud-ink mt-1.5">
            Identify Your Spice
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
          {voiceAvailable && (
            <button
              type="button"
              onClick={handleToggleMute}
              aria-pressed={isMuted}
              className={`inline-flex items-center gap-2 px-4 py-2 border text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isMuted
                  ? 'bg-parchment border-mud-300 text-mud-600 hover:border-mud-500'
                  : 'bg-lavender-50 border-lavender-400 text-lavender-700 hover:bg-lavender-100'
              }`}
            >
              {isMuted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  Voice Muted
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  {isSpeaking ? 'Speaking...' : 'Voice Assistant On'}
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Examination Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-start">
        {/* Left Plate: Heirloom Specimen Glass Slide */}
        <div className="lg:col-span-5 folio-frame p-7 space-y-5 relative">
          <div className="flex items-center justify-between border-b border-mud-200 pb-3.5">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-mud-600">
                Plate I · Specimen Mount
              </p>
              <h3 className="text-2xl font-semibold text-mud-ink mt-0.5">
                Place Spice Photo
              </h3>
            </div>
            {previewUrl && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-mud-700 hover:text-lavender-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) loadFile(file);
            }}
          />

          {cameraOpen ? (
            <div className="relative bg-mud-950 border border-mud-400 overflow-hidden">
              <video ref={videoRef} playsInline muted className="w-full h-72 object-cover" />
              <div className="p-3 bg-parchment border-t border-mud-300 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-3.5 py-2 border border-mud-400 text-xs font-mono text-mud-900 hover:bg-parchment-deep cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCaptureFrame}
                  className="px-4 py-2 bg-lavender-600 hover:bg-lavender-700 text-parchment-light text-xs font-mono uppercase tracking-wider cursor-pointer"
                >
                  Capture Specimen
                </button>
              </div>
            </div>
          ) : previewUrl ? (
            <div className="space-y-2.5">
              <div className="kolam-mud-surface border border-mud-700 p-3 relative">
                <div className="overflow-hidden aspect-square max-h-80 w-full flex items-center justify-center bg-mud-950 border border-mud-600/60">
                  <img
                    src={previewUrl}
                    alt="Uploaded spice photo ready for classification"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between text-xs font-mono text-mud-600 px-0.5">
                <span className="truncate max-w-[210px]">{fileName || 'spice_specimen'}</span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-lavender-700 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Replace photo
                </button>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) loadFile(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`relative border border-dashed transition-all p-8 text-center cursor-pointer flex flex-col items-center justify-center min-h-[296px] ${
                isDragging
                  ? 'border-lavender-600 bg-lavender-50'
                  : 'border-mud-400 bg-parchment/80 hover:border-lavender-500 hover:bg-lavender-50/45'
              }`}
            >
              {/* Four subtle vintage Kolam registration corners */}
              <KolamCorner className="w-8 h-8 text-mud-400/55 absolute top-2.5 left-2.5 pointer-events-none" />
              <KolamCorner className="w-8 h-8 text-mud-400/55 absolute top-2.5 right-2.5 rotate-90 pointer-events-none" />
              <KolamCorner className="w-8 h-8 text-mud-400/55 absolute bottom-2.5 left-2.5 -rotate-90 pointer-events-none" />
              <KolamCorner className="w-8 h-8 text-mud-400/55 absolute bottom-2.5 right-2.5 rotate-180 pointer-events-none" />

              <div className="w-14 h-14 border border-lavender-300 bg-lavender-50 flex items-center justify-center mb-4">
                <Upload className="w-5 h-5 text-lavender-700" />
              </div>
              <p className="font-display text-2xl font-semibold text-mud-ink">
                Drop a spice photograph here
              </p>
              <p className="text-sm text-mud-700 mt-1.5 max-w-xs leading-relaxed">
                Whole pods, dried leaves, rhizomes, peppercorns, or ground spice in JPG, PNG, or WebP.
              </p>
              <span className="mt-5 inline-flex items-center gap-2 px-4 py-2 border border-mud-400 bg-parchment-light text-xs font-mono uppercase tracking-wider text-mud-900">
                <FileImage className="w-3.5 h-3.5 text-lavender-700" />
                Browse Photo
              </span>
            </div>
          )}

          {/* Action Controls */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={!previewUrl || isAnalyzing}
              onClick={handleClassify}
              className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 bg-lavender-600 hover:bg-lavender-700 disabled:bg-mud-300 disabled:text-mud-600 text-parchment-light text-sm font-medium tracking-wide transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shadow-sm"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Examining Specimen...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Identify Spice
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenCamera}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 border border-mud-300 hover:border-lavender-500 hover:bg-lavender-50/60 text-xs font-mono uppercase tracking-wider text-mud-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 text-lavender-700" />
              Capture With Camera
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 bg-parchment-deep border border-mud-700 text-sm text-mud-ink flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-mud-900 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Right Plate: Classification Folio */}
        <div className="lg:col-span-7 folio-frame p-7 sm:p-9 min-h-[486px] flex flex-col justify-between relative overflow-hidden">
          {/* Quiet vintage Kolam watermark in top-right corner */}
          <KolamMedallion className="w-44 h-44 text-lavender-400/10 absolute -top-10 -right-10 pointer-events-none" />

          {isAnalyzing ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-16 space-y-4 relative z-10">
              <div className="w-16 h-16 border border-lavender-300 bg-lavender-50 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-lavender-600 animate-spin" />
              </div>
              <div>
                <p className="font-display text-3xl font-semibold text-mud-ink">
                  Examining Botanical Traits
                </p>
                <p className="text-sm italic text-mud-700 mt-1.5 max-w-md">
                  Evaluating texture, colour, venation, and botanical morphology of your spice specimen.
                </p>
              </div>
            </div>
          ) : result ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="space-y-6 relative z-10"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-mud-200 pb-5">
                <div className="flex items-start gap-4">
                  {matchedCatalog && (
                    <div className="hidden sm:block p-1 bg-mud-900 border border-mud-400 shrink-0">
                      <img
                        src={matchedCatalog.imageUrl}
                        alt={matchedCatalog.displayName}
                        className="w-18 h-18 object-cover"
                      />
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-mono uppercase tracking-[0.18em] text-lavender-700">
                      {result.isRecognizedSpice
                        ? `${matchedCatalog?.botanicalName ?? ''} · ${result.formDetected}`
                        : `Unrecognized Specimen · ${result.formDetected}`}
                    </p>
                    <h3 className="text-4xl sm:text-5xl font-semibold text-mud-ink mt-1 leading-none">
                      {result.displayName}
                    </h3>
                    {matchedCatalog && (
                      <p className="text-xs font-mono text-mud-600 mt-2">
                        {matchedCatalog.sanskritName} · {matchedCatalog.hindiName} · {matchedCatalog.tamilName}
                      </p>
                    )}
                  </div>
                </div>

                <div className="sm:text-right shrink-0 bg-lavender-50 border border-lavender-300 px-4 py-2.5">
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-lavender-700">
                    Confidence
                  </p>
                  <p className="text-3xl font-mono font-medium text-mud-ink tabular-nums">
                    {result.confidence.toFixed(1)}%
                  </p>
                </div>
              </div>

              {result.spiceInfo && (
                <dl className="divide-y divide-mud-200 border-b border-mud-200">
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    <dt className="text-xs font-mono uppercase tracking-wider text-mud-600">
                      Origin
                    </dt>
                    <dd className="sm:col-span-2 text-sm text-mud-ink font-medium">
                      {result.spiceInfo.Origin}
                    </dd>
                  </div>
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    <dt className="text-xs font-mono uppercase tracking-wider text-mud-600">
                      Importance
                    </dt>
                    <dd className="sm:col-span-2 text-sm text-mud-800">
                      {result.spiceInfo.Importance}
                    </dd>
                  </div>
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    <dt className="text-xs font-mono uppercase tracking-wider text-mud-600">
                      Culinary Uses
                    </dt>
                    <dd className="sm:col-span-2 text-sm text-mud-800">
                      {result.spiceInfo.Uses}
                    </dd>
                  </div>
                </dl>
              )}

              <div className="parchment-well p-5 space-y-3">
                <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-lavender-700">
                  Dravya AI Botanical Note
                </p>
                <p className="text-sm text-mud-ink leading-relaxed vintage-dropcap">
                  {result.aiCommentary}
                </p>
                {result.qualityAssessment && (
                  <p className="text-xs text-mud-700 pt-2.5 border-t border-mud-200 clear-both">
                    <span className="font-mono uppercase tracking-wider text-mud-600 mr-2">
                      Quality:
                    </span>
                    {result.qualityAssessment}
                  </p>
                )}
                {result.visualCues.length > 0 && (
                  <ul className="pt-2.5 border-t border-mud-200 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {result.visualCues.map((cue, idx) => (
                      <li key={idx} className="text-xs text-mud-800 flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-lavender-600 shrink-0 mt-0.5" />
                        <span>{cue}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-mono uppercase tracking-[0.16em] text-mud-600">
                  Spice Probability Distribution
                </p>
                <div className="space-y-2">
                  {result.probabilities.map((item) => {
                    const isTop = item.spiceClass === result.predictedClass;
                    return (
                      <div key={item.spiceClass} className="grid grid-cols-12 items-center gap-3">
                        <span
                          className={`col-span-4 sm:col-span-3 text-xs truncate ${
                            isTop ? 'font-semibold text-mud-ink' : 'text-mud-700'
                          }`}
                        >
                          {item.displayName}
                        </span>
                        <div className="col-span-6 sm:col-span-7 h-2 bg-parchment-deep overflow-hidden">
                          <div
                            className={isTop ? 'h-full bg-lavender-600' : 'h-full bg-mud-400'}
                            style={{ width: `${Math.max(item.score, 0.8)}%` }}
                          />
                        </div>
                        <span className="col-span-2 text-right font-mono text-xs tabular-nums text-mud-800">
                          {item.score.toFixed(1)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {matchedCatalog && (
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-mud-200">
                  <button
                    type="button"
                    onClick={() => onConsultAI(matchedCatalog.key)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-mud-900 hover:bg-mud-800 text-parchment-light text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-lavender-300" />
                    Ask AI About {matchedCatalog.displayName}
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddToBlend(matchedCatalog.key)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 border border-mud-400 hover:border-lavender-600 hover:bg-lavender-50 text-mud-900 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Compose Masala Blend
                  </button>
                  {voiceAvailable && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isSpeaking) {
                          stopSpiceVoice();
                          setIsSpeaking(false);
                        } else {
                          speakSpiceIdentification(
                            {
                              displayName: result.displayName,
                              origin: result.spiceInfo?.Origin ?? null,
                              isRecognized: result.isRecognizedSpice,
                            },
                            setIsSpeaking
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 border border-lavender-300 bg-lavender-50 hover:bg-lavender-100 text-lavender-700 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {isSpeaking ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5" />
                          Stop Voice
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          Hear Name &amp; Origin
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          ) : (
            <div className="flex-1 flex flex-col justify-between space-y-8 relative z-10">
              <div className="space-y-3.5">
                <div className="inline-flex items-center gap-2 text-lavender-700">
                  <KolamMedallion className="w-5 h-5 shrink-0" />
                  <p className="text-xs font-mono uppercase tracking-[0.22em]">
                    Plate II · Botanical Ledger
                  </p>
                </div>
                <h3 className="text-3xl sm:text-4xl font-semibold text-mud-ink leading-tight">
                  Ready for Spice Identification
                </h3>
                <p className="text-sm text-mud-700 leading-relaxed max-w-xl">
                  Place a clear photograph of your spice on the left plate and click <span className="font-medium text-mud-ink">Identify Spice</span>. Dravya AI examines texture, colour, and botanical morphology to identify your spice and provide its geographical origin, culinary uses, and AI notes.
                </p>
              </div>

              <div className="border-t border-mud-200 pt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="parchment-well p-4">
                  <p className="text-[11px] font-mono text-lavender-700 tracking-widest">I</p>
                  <p className="font-display text-xl font-semibold text-mud-ink mt-1">
                    Mount Photo
                  </p>
                  <p className="text-xs text-mud-700 mt-1.5 leading-relaxed">
                    Upload or capture a close-up of whole or ground spice.
                  </p>
                </div>
                <div className="parchment-well p-4">
                  <p className="text-[11px] font-mono text-lavender-700 tracking-widest">II</p>
                  <p className="font-display text-xl font-semibold text-mud-ink mt-1">
                    Inspect Traits
                  </p>
                  <p className="text-xs text-mud-700 mt-1.5 leading-relaxed">
                    Receive confidence scores, origin, and botanical cues.
                  </p>
                </div>
                <div className="parchment-well p-4">
                  <p className="text-[11px] font-mono text-lavender-700 tracking-widest">III</p>
                  <p className="font-display text-xl font-semibold text-mud-ink mt-1">
                    Consult AI
                  </p>
                  <p className="text-xs text-mud-700 mt-1.5 leading-relaxed">
                    Discover pairings, roasting order, and masala formulas.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact Recent Scans Ledger */}
      {history.length > 0 && (
        <div className="folio-frame p-6">
          <div className="flex items-center justify-between border-b border-mud-200 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-lavender-700" />
              <h3 className="text-xl font-semibold text-mud-ink">Recent Identifications</h3>
            </div>
            <button
              type="button"
              onClick={() => persistHistory([])}
              className="inline-flex items-center gap-1.5 text-xs font-mono text-mud-600 hover:text-mud-900 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {history.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  setPreviewUrl(entry.thumbnail);
                  setResult(entry.result);
                  setFileName(`${entry.displayName.toLowerCase().replace(/\s+/g, '_')}.jpg`);
                }}
                className="flex items-center gap-3 p-2.5 bg-parchment border border-mud-200 hover:border-lavender-500 text-left transition-colors cursor-pointer"
              >
                <img
                  src={entry.thumbnail}
                  alt={entry.displayName}
                  className="w-13 h-13 object-cover border border-mud-300 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-semibold text-mud-ink truncate">
                    {entry.displayName}
                  </p>
                  <p className="text-xs font-mono text-lavender-700 tabular-nums">
                    {entry.confidence.toFixed(1)}% · {entry.timestamp}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
