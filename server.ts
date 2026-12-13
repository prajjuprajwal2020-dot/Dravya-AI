import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SPICE_CLASSES = [
  'Black_Cardamom',
  'Black_Pepper',
  'Green_Cardamom',
  'Kala_Jeera',
  'Long_Pepper',
  'Tejpata',
  'Turmeric',
] as const;

type SpiceClassKey = (typeof SPICE_CLASSES)[number];

const SPICE_INFO: Record<
  SpiceClassKey,
  {
    displayName: string;
    Origin: string;
    Importance: string;
    Uses: string;
  }
> = {
  Black_Pepper: {
    displayName: 'Black Pepper',
    Origin: 'Malabar Coast, southwestern India',
    Importance: 'Known as the King of Spices and valued for its pungent flavour.',
    Uses: 'Curries, soups, sauces and marinades.',
  },
  Green_Cardamom: {
    displayName: 'Green Cardamom',
    Origin: 'Western Ghats, southern India',
    Importance: 'Popular for its sweet and aromatic fragrance.',
    Uses: 'Tea, biryani, sweets and desserts.',
  },
  Black_Cardamom: {
    displayName: 'Black Cardamom',
    Origin: 'Himalayan region and surrounding areas',
    Importance: 'Known for its strong smoky aroma.',
    Uses: 'Curries, biryani and savoury dishes.',
  },
  Tejpata: {
    displayName: 'Tejpata',
    Origin: 'Himalayan region and Indian subcontinent',
    Importance: 'Adds a distinctive aromatic flavour.',
    Uses: 'Pulao, biryani, rice and curries.',
  },
  Kala_Jeera: {
    displayName: 'Kala Jeera',
    Origin: 'Indian subcontinent',
    Importance: 'An aromatic spice used in traditional cooking.',
    Uses: 'Rice dishes, curries and spice blends.',
  },
  Turmeric: {
    displayName: 'Turmeric',
    Origin: 'Indian subcontinent',
    Importance: 'Known for its earthy flavour and yellow colour.',
    Uses: 'Curries, dals, pickles and spice mixtures.',
  },
  Long_Pepper: {
    displayName: 'Long Pepper',
    Origin: 'Indian subcontinent',
    Importance: 'An ancient spice with a distinctive pungent flavour.',
    Uses: 'Traditional spice blends, pickles and curries.',
  },
};

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_BASE64_LENGTH = 11_000_000;
const MODEL_ID = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isSpiceClassKey(value: string): value is SpiceClassKey {
  return (SPICE_CLASSES as readonly string[]).includes(value);
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '12mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    classes: SPICE_CLASSES,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/api/classify', async (req: Request, res: Response) => {
  try {
    const body = req.body as { imageBase64?: unknown; mimeType?: unknown };
    if (typeof body.imageBase64 !== 'string' || typeof body.mimeType !== 'string') {
      res.status(400).json({ error: 'Please provide an image file for classification.' });
      return;
    }

    const mimeType = body.mimeType.trim().toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      res.status(400).json({ error: 'Unsupported image format. Use JPG, PNG, WebP, or GIF.' });
      return;
    }

    const cleanedBase64 = body.imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
    if (cleanedBase64.length === 0 || cleanedBase64.length > MAX_BASE64_LENGTH) {
      res.status(400).json({ error: 'Image size must be under 8 MB.' });
      return;
    }

    const ai = createGeminiClient();

    const classificationPrompt = `You are Dravya AI, a botanical spice classifier built to mirror a 7-class Indian spice MobileNetV2 taxonomy.
Inspect the provided image carefully and classify it into exactly one of these 7 canonical Indian spice classes:
- Black_Pepper (round dark wrinkled peppercorns, Piper nigrum, or coarse black pepper)
- Green_Cardamom (small pale green striated oval pods, Elettaria cardamomum)
- Black_Cardamom (large dark brown rough fibrous smoky pods, Amomum subulatum)
- Tejpata (Indian bay leaf, Cinnamomum tamala — elongated olive-brown dried leaves with three prominent longitudinal veins)
- Kala_Jeera (shahi jeera / black cumin, Bunium persicum — slender dark curved aromatic seeds, distinct from wider nigella seeds)
- Turmeric (golden-yellow/ochre rhizomes, fresh or dried fingers, or vibrant golden turmeric powder, Curcuma longa)
- Long_Pepper (pippali, Piper longum — elongated dark catkin-like textured spikes/cones)

If the image clearly does NOT depict any of these 7 Indian spices (for example, a person, landscape, unrelated object, or a completely different spice such as cinnamon stick, star anise, or red chili), set predictedClass to "Unknown" and isRecognizedSpice to false.

Provide calibrated percentage probabilities across ALL 7 canonical classes (each 0 to 100, summing to roughly 100 if recognized, or low/distributed if Unknown).
Observe genuine morphological traits visible in the image for visualCues (3-4 crisp observations), concise qualityAssessment, and scholarly culinary/Ayurvedic aiCommentary (2-3 sentences).`;

    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanedBase64,
              },
            },
            { text: classificationPrompt },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            predictedClass: {
              type: Type.STRING,
              enum: [...SPICE_CLASSES, 'Unknown'],
            },
            confidence: {
              type: Type.NUMBER,
              description: 'Confidence score between 0 and 100.',
            },
            isRecognizedSpice: {
              type: Type.BOOLEAN,
            },
            formDetected: {
              type: Type.STRING,
              description: 'Physical form observed, e.g., Whole dried pods, Rhizome, Ground powder.',
            },
            probabilities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  spiceClass: {
                    type: Type.STRING,
                    enum: [...SPICE_CLASSES],
                  },
                  score: {
                    type: Type.NUMBER,
                  },
                },
                required: ['spiceClass', 'score'],
              },
            },
            visualCues: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            qualityAssessment: {
              type: Type.STRING,
            },
            aiCommentary: {
              type: Type.STRING,
            },
          },
          required: [
            'predictedClass',
            'confidence',
            'isRecognizedSpice',
            'formDetected',
            'probabilities',
            'visualCues',
            'qualityAssessment',
            'aiCommentary',
          ],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new Error('Model returned an empty classification response.');
    }

    const parsed = JSON.parse(rawText) as {
      predictedClass: string;
      confidence: number;
      isRecognizedSpice: boolean;
      formDetected: string;
      probabilities: Array<{ spiceClass: string; score: number }>;
      visualCues: string[];
      qualityAssessment: string;
      aiCommentary: string;
    };

    const scoreMap = new Map<SpiceClassKey, number>();
    for (const cls of SPICE_CLASSES) {
      scoreMap.set(cls, 0);
    }
    for (const item of parsed.probabilities ?? []) {
      if (isSpiceClassKey(item.spiceClass)) {
        const clamped = Math.max(0, Math.min(100, Number(item.score) || 0));
        scoreMap.set(item.spiceClass, Number(clamped.toFixed(2)));
      }
    }

    const normalizedProbabilities = SPICE_CLASSES.map((spiceClass) => ({
      spiceClass,
      displayName: SPICE_INFO[spiceClass].displayName,
      score: scoreMap.get(spiceClass) ?? 0,
    })).sort((a, b) => b.score - a.score);

    const isKnown = isSpiceClassKey(parsed.predictedClass) && parsed.isRecognizedSpice;
    const matchedInfo = isKnown ? SPICE_INFO[parsed.predictedClass as SpiceClassKey] : null;

    res.json({
      predictedClass: isKnown ? parsed.predictedClass : 'Unknown',
      displayName: matchedInfo ? matchedInfo.displayName : 'Unrecognized Specimen',
      confidence: Number(Math.max(0, Math.min(100, Number(parsed.confidence) || 0)).toFixed(2)),
      isRecognizedSpice: isKnown,
      formDetected: parsed.formDetected || 'Specimen analyzed',
      probabilities: normalizedProbabilities,
      visualCues: Array.isArray(parsed.visualCues) ? parsed.visualCues.slice(0, 5) : [],
      qualityAssessment: parsed.qualityAssessment || '',
      aiCommentary: parsed.aiCommentary || '',
      spiceInfo: matchedInfo
        ? {
            Origin: matchedInfo.Origin,
            Importance: matchedInfo.Importance,
            Uses: matchedInfo.Uses,
          }
        : null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to classify spice specimen.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ask', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      messages?: unknown;
      activeSpice?: unknown;
    };

    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Please send at least one message.' });
      return;
    }

    const recentMessages = body.messages.slice(-24);
    const sanitizedMessages: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const entry of recentMessages) {
      if (
        !entry ||
        typeof entry !== 'object' ||
        !('role' in entry) ||
        !('content' in entry) ||
        typeof (entry as { content: unknown }).content !== 'string'
      ) {
        res.status(400).json({ error: 'Invalid message structure.' });
        return;
      }
      const rawRole = (entry as { role: unknown }).role;
      const text = (entry as { content: string }).content.trim();
      if ((rawRole !== 'user' && rawRole !== 'assistant') || text.length === 0 || text.length > 2000) {
        res.status(400).json({ error: 'Messages must be valid text up to 2000 characters.' });
        return;
      }
      sanitizedMessages.push({
        role: rawRole === 'assistant' ? 'model' : 'user',
        parts: [{ text }],
      });
    }

    const activeSpiceKey =
      typeof body.activeSpice === 'string' && isSpiceClassKey(body.activeSpice)
        ? body.activeSpice
        : null;

    const contextLine = activeSpiceKey
      ? `The reader currently has "${SPICE_INFO[activeSpiceKey].displayName}" open in their herbarium ledger (Origin: ${SPICE_INFO[activeSpiceKey].Origin}; Importance: ${SPICE_INFO[activeSpiceKey].Importance}; Uses: ${SPICE_INFO[activeSpiceKey].Uses}).`
      : 'The reader is browsing the 7-spice Dravya AI Herbarium.';

    const ai = createGeminiClient();
    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: sanitizedMessages,
      config: {
        systemInstruction: `You are Dravya AI, a vintage Indian botanical apothecary and culinary scholar.
Your herbarium specializes in 7 classical Indian spices: Black Pepper (Piper nigrum), Green Cardamom (Elettaria cardamomum), Black Cardamom (Amomum subulatum), Tejpata (Cinnamomum tamala), Kala Jeera (Bunium persicum), Turmeric (Curcuma longa), and Long Pepper (Piper longum / Pippali).
${contextLine}
Answer questions with warmth, precision, and practical Indian culinary & Ayurvedic (Dravyaguna) insight: discuss whole-spice tempering (tadka), dry roasting, pairing ratios, botanical identification clues, and traditional storage.
Write cleanly in plain paragraphs or short hyphenated lines without raw markdown headings or asterisks. Keep responses focused, informative, and well-paced (120–240 words unless deeper detail is requested). If asked about medical treatment, note gently that Ayurvedic notes are traditional culinary/botanical lore rather than clinical advice.`,
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      throw new Error('Dravya AI returned an empty response.');
    }

    res.json({ reply });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach Dravya AI advisor.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/blend', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      selectedSpices?: unknown;
      dishType?: unknown;
      flavourGoal?: unknown;
    };

    if (!Array.isArray(body.selectedSpices) || body.selectedSpices.length === 0 || body.selectedSpices.length > 7) {
      res.status(400).json({ error: 'Select between 1 and 7 spices from the herbarium.' });
      return;
    }

    const validSpices: SpiceClassKey[] = [];
    for (const item of body.selectedSpices) {
      if (typeof item === 'string' && isSpiceClassKey(item) && !validSpices.includes(item)) {
        validSpices.push(item);
      }
    }

    if (validSpices.length === 0) {
      res.status(400).json({ error: 'Please select valid spices from the 7-spice catalog.' });
      return;
    }

    const dishType =
      typeof body.dishType === 'string' && body.dishType.trim().length > 0
        ? body.dishType.trim().slice(0, 120)
        : 'Traditional slow-simmered curry';
    const flavourGoal =
      typeof body.flavourGoal === 'string' && body.flavourGoal.trim().length > 0
        ? body.flavourGoal.trim().slice(0, 240)
        : 'Warm, balanced aromatic depth';

    const spiceNames = validSpices.map((key) => SPICE_INFO[key].displayName).join(', ');

    const ai = createGeminiClient();
    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Compose an authentic, small-batch Indian apothecary spice blend (masala) featuring these selected herbarium spices: ${spiceNames}.
Target dish or preparation: ${dishType}.
Desired aroma and flavour note: ${flavourGoal}.
Include exact kitchen measures (teaspoons/pods/leaves/rhizome pieces) centered around the selected spices (you may include 1-2 pantry support staples like coriander seed or sea salt only if genuinely helpful, clearly marked). Return structured JSON.`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            blendName: { type: Type.STRING },
            epithet: {
              type: Type.STRING,
              description: 'Short vintage botanical subtitle, 4-8 words.',
            },
            aromaProfile: { type: Type.STRING },
            ingredients: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  spice: { type: Type.STRING },
                  measure: { type: Type.STRING },
                  prepNote: { type: Type.STRING },
                },
                required: ['spice', 'measure', 'prepNote'],
              },
            },
            roastingSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            culinaryPairing: { type: Type.STRING },
            ayurvedicNote: { type: Type.STRING },
            storageTip: { type: Type.STRING },
          },
          required: [
            'blendName',
            'epithet',
            'aromaProfile',
            'ingredients',
            'roastingSteps',
            'culinaryPairing',
            'ayurvedicNote',
            'storageTip',
          ],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new Error('Model returned an empty formulation.');
    }

    const formulation = JSON.parse(rawText);
    res.json({ formulation });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate spice formulation.';
    res.status(500).json({ error: message });
  }
});

app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dravya AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start Dravya AI server:', error);
  process.exit(1);
});
