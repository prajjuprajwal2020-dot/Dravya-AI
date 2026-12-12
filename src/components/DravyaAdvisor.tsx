import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  ORDERED_SPICES,
  SPICE_CATALOG,
  type SpiceClassKey,
} from '../data/spices';
import { KolamMedallion } from './KolamOrnament';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface BlendFormulation {
  blendName: string;
  epithet: string;
  aromaProfile: string;
  ingredients: Array<{
    spice: string;
    measure: string;
    prepNote: string;
  }>;
  roastingSteps: string[];
  culinaryPairing: string;
  ayurvedicNote: string;
  storageTip: string;
}

const STARTER_PROMPTS = [
  'How do I tell freshly harvested whole spices apart from older stock?',
  'What is the right order for adding whole spices to hot oil for tadka?',
  'How should whole Indian spices be dry-roasted without turning bitter?',
  'What traditional methods keep aromatic whole spices fresh longest?',
];

const DISH_PRESETS = [
  'South Indian Sambar & Rasam Powder',
  'Fragrant Basmati Biryani or Pulao',
  'Slow-Simmered Heritage Curry',
  'Spiced Masala Chai & Kashayam',
  'Traditional Tempered Dal (Tadka)',
];

interface DravyaAdvisorProps {
  initialMode: 'chat' | 'blend';
  activeSpice: SpiceClassKey | null;
  preselectedBlendSpices: SpiceClassKey[];
  onClearActiveSpice: () => void;
}

export function DravyaAdvisor({
  initialMode,
  activeSpice,
  preselectedBlendSpices,
  onClearActiveSpice,
}: DravyaAdvisorProps) {
  const [mode, setMode] = useState<'chat' | 'blend'>(initialMode);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Welcome to Dravya AI. Ask about whole-spice tempering, South Indian masala pairings, roasting aroma cues, or traditional Ayurvedic Dravyaguna lore for Indian spices.',
    },
  ]);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [selectedSpices, setSelectedSpices] = useState<SpiceClassKey[]>(
    preselectedBlendSpices.length > 0
      ? preselectedBlendSpices
      : ['Black_Pepper', 'Green_Cardamom', 'Tejpata', 'Turmeric']
  );
  const [dishType, setDishType] = useState(DISH_PRESETS[0]);
  const [flavourGoal, setFlavourGoal] = useState('Warm, earthy South Indian depth with bright aromatic lift');
  const [isComposing, setIsComposing] = useState(false);
  const [blendError, setBlendError] = useState<string | null>(null);
  const [formulation, setFormulation] = useState<BlendFormulation | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (preselectedBlendSpices.length > 0) {
      setSelectedSpices((prev) => Array.from(new Set([...preselectedBlendSpices, ...prev])).slice(0, 7));
    }
  }, [preselectedBlendSpices]);

  useEffect(() => {
    if (messages.length > 1) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, isSending]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isSending) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setDraft('');
    setChatError(null);
    setIsSending(true);

    try {
      const apiMessages = nextHistory
        .filter((m) => m.id !== 'welcome')
        .slice(-16)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          activeSpice: activeSpice ?? undefined,
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Could not reach Dravya AI.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: data.reply!,
        },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to send inquiry.');
    } finally {
      setIsSending(false);
    }
  };

  const toggleSpice = (key: SpiceClassKey) => {
    setSelectedSpices((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key];
    });
  };

  const handleComposeBlend = async () => {
    if (selectedSpices.length === 0 || isComposing) return;
    setIsComposing(true);
    setBlendError(null);

    try {
      const res = await fetch('/api/blend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          selectedSpices,
          dishType,
          flavourGoal,
        }),
      });
      const data = (await res.json()) as { formulation?: BlendFormulation; error?: string };
      if (!res.ok || !data.formulation) {
        throw new Error(data.error || 'Unable to compose spice blend.');
      }
      setFormulation(data.formulation);
    } catch (err) {
      setBlendError(err instanceof Error ? err.message : 'Unable to generate masala formula.');
    } finally {
      setIsComposing(false);
    }
  };

  return (
    <section id="apothecary" aria-labelledby="apothecary-heading" className="scroll-mt-24 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-mud-300 pb-5">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.22em] text-lavender-700">
            Dravya AI Culinary &amp; Ayurvedic Companion
          </p>
          <h2 id="apothecary-heading" className="text-4xl lg:text-5xl font-semibold text-mud-ink mt-1.5">
            Dravya AI Guide
          </h2>
        </div>

        <div className="inline-flex border border-mud-300 bg-parchment-light p-1 self-start md:self-auto shadow-xs">
          <button
            type="button"
            onClick={() => setMode('chat')}
            className={`px-4 py-2 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'chat'
                ? 'bg-lavender-600 text-parchment-light'
                : 'text-mud-800 hover:bg-parchment-deep'
            }`}
          >
            Ask Dravya AI
          </button>
          <button
            type="button"
            onClick={() => setMode('blend')}
            className={`px-4 py-2 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'blend'
                ? 'bg-lavender-600 text-parchment-light'
                : 'text-mud-800 hover:bg-parchment-deep'
            }`}
          >
            Masala Formula
          </button>
        </div>
      </div>

      {mode === 'chat' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-4 space-y-5">
            {activeSpice && (
              <div className="folio-frame p-4 bg-lavender-50 border-lavender-300 flex items-center gap-3.5">
                <div className="p-0.5 bg-mud-900 border border-mud-400 shrink-0">
                  <img
                    src={SPICE_CATALOG[activeSpice].imageUrl}
                    alt={SPICE_CATALOG[activeSpice].displayName}
                    className="w-14 h-14 object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-lavender-700">
                      Focused Spice
                    </p>
                    <button
                      type="button"
                      onClick={onClearActiveSpice}
                      className="text-[11px] font-mono text-mud-600 hover:text-mud-900 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <p className="font-display text-xl font-semibold text-mud-ink truncate">
                    {SPICE_CATALOG[activeSpice].displayName}
                  </p>
                  <p className="text-xs text-mud-700 truncate">{SPICE_CATALOG[activeSpice].origin}</p>
                </div>
              </div>
            )}

            <div className="folio-frame p-6 space-y-3.5">
              <div className="flex items-center gap-2 border-b border-mud-200 pb-2.5">
                <KolamMedallion className="w-4 h-4 text-lavender-700 shrink-0" />
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-mud-700">
                  Suggested Questions
                </p>
              </div>
              <div className="space-y-2.5">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendQuestion(prompt)}
                    className="w-full text-left p-3.5 parchment-well hover:bg-lavender-50 hover:border-lavender-400 text-xs text-mud-800 leading-relaxed transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Vintage Correspondence Writing Desk */}
          <div className="lg:col-span-8 folio-frame flex flex-col h-[500px] overflow-hidden p-1.5">
            <div className="px-6 py-4 kolam-mud-surface border-b border-mud-800 flex items-center justify-between text-parchment-light">
              <div className="flex items-center gap-2.5">
                <KolamMedallion className="w-5 h-5 text-lavender-300 shrink-0" />
                <span className="font-display text-2xl font-semibold tracking-tight">
                  Dravya AI Correspondence
                </span>
              </div>
              <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-lavender-200">
                Spice Scholar
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-parchment-light">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-mud-600 mb-1.5">
                    {msg.role === 'user' ? 'Your Note' : 'Dravya AI'}
                  </span>
                  <div
                    className={`max-w-2xl px-4.5 py-3.5 text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-mud-900 text-parchment-light border border-mud-800'
                        : 'parchment-well text-mud-ink'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}

              {isSending && (
                <div className="flex items-center gap-2 text-xs font-mono text-lavender-700">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Thinking with Dravya AI...
                </div>
              )}

              {chatError && (
                <div role="alert" className="p-3 bg-parchment-deep border border-mud-700 text-xs text-mud-ink flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{chatError}</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendQuestion(draft);
              }}
              className="p-3.5 border-t border-mud-200 bg-parchment flex items-center gap-2.5"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask about roasting, tadka, pairings, or Ayurvedic properties..."
                maxLength={1500}
                className="flex-1 bg-parchment-light border border-mud-300 focus:border-lavender-600 focus:outline-none px-4 py-2.5 text-sm text-mud-ink placeholder:text-mud-600"
              />
              <button
                type="submit"
                disabled={isSending || draft.trim().length === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-lavender-600 hover:bg-lavender-700 disabled:bg-mud-300 text-parchment-light text-sm font-medium transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                Ask
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-5 folio-frame p-7 space-y-5">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.18em] text-mud-600">
                1 · Select Spices From Dabba ({selectedSpices.length} selected)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
                {ORDERED_SPICES.map((spice) => {
                  const checked = selectedSpices.includes(spice.key);
                  return (
                    <button
                      key={spice.key}
                      type="button"
                      onClick={() => toggleSpice(spice.key)}
                      className={`flex items-center gap-2.5 p-2 border text-left transition-colors cursor-pointer ${
                        checked
                          ? 'bg-lavender-50 border-lavender-500 text-mud-ink'
                          : 'parchment-well text-mud-700 hover:border-mud-400'
                      }`}
                    >
                      <img
                        src={spice.imageUrl}
                        alt={spice.displayName}
                        className="w-8 h-8 object-cover border border-mud-300 shrink-0"
                      />
                      <span className="text-xs font-medium flex-1 truncate">{spice.displayName}</span>
                      <span
                        className={`w-4 h-4 border flex items-center justify-center shrink-0 ${
                          checked
                            ? 'bg-lavender-600 border-lavender-600 text-parchment-light'
                            : 'border-mud-400 bg-parchment-light'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="dish-type"
                className="block text-xs font-mono uppercase tracking-[0.18em] text-mud-600"
              >
                2 · Dish or Preparation
              </label>
              <select
                id="dish-type"
                value={dishType}
                onChange={(e) => setDishType(e.target.value)}
                className="w-full parchment-well focus:border-lavender-600 focus:outline-none px-3.5 py-2.5 text-sm text-mud-ink"
              >
                {DISH_PRESETS.map((preset) => (
                  <option key={preset} value={preset}>
                    {preset}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="flavour-goal"
                className="block text-xs font-mono uppercase tracking-[0.18em] text-mud-600"
              >
                3 · Flavour Profile
              </label>
              <textarea
                id="flavour-goal"
                rows={2}
                value={flavourGoal}
                onChange={(e) => setFlavourGoal(e.target.value)}
                maxLength={240}
                className="w-full parchment-well focus:border-lavender-600 focus:outline-none px-3.5 py-2 text-sm text-mud-ink resize-none"
              />
            </div>

            <button
              type="button"
              disabled={isComposing || selectedSpices.length === 0}
              onClick={handleComposeBlend}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-lavender-600 hover:bg-lavender-700 disabled:bg-mud-300 text-parchment-light text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shadow-sm"
            >
              {isComposing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Drafting Formula...
                </>
              ) : (
                <>
                  <BookOpen className="w-4 h-4" />
                  Compose Masala Formula
                </>
              )}
            </button>

            {blendError && (
              <div role="alert" className="p-3 bg-parchment-deep border border-mud-700 text-xs text-mud-ink flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{blendError}</span>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 folio-frame p-7 sm:p-9 min-h-[456px] flex flex-col justify-center relative overflow-hidden">
            <KolamMedallion className="w-44 h-44 text-lavender-400/10 absolute -bottom-10 -right-10 pointer-events-none" />

            {isComposing ? (
              <div className="text-center py-14 space-y-3 relative z-10">
                <Loader2 className="w-7 h-7 text-lavender-600 animate-spin mx-auto" />
                <p className="font-display text-3xl font-semibold text-mud-ink">
                  Weighing Proportions &amp; Roasting Order
                </p>
                <p className="text-sm italic text-mud-700">
                  Crafting an authentic small-batch spice blend...
                </p>
              </div>
            ) : formulation ? (
              <div className="space-y-5 relative z-10">
                <div className="border-b border-mud-200 pb-4">
                  <p className="text-xs font-mono uppercase tracking-[0.2em] text-lavender-700">
                    Masala Formula · {dishType}
                  </p>
                  <h3 className="text-3xl sm:text-4xl font-semibold text-mud-ink mt-1">
                    {formulation.blendName}
                  </h3>
                  <p className="text-sm italic text-mud-700 mt-1">{formulation.epithet}</p>
                </div>

                <p className="text-sm text-mud-800 leading-relaxed">{formulation.aromaProfile}</p>

                <div className="divide-y divide-mud-200 border-t border-b border-mud-200">
                  {formulation.ingredients.map((item, idx) => (
                    <div key={idx} className="py-2.5 grid grid-cols-12 gap-2 text-sm">
                      <span className="col-span-4 font-medium text-mud-ink">{item.spice}</span>
                      <span className="col-span-3 font-mono text-xs text-lavender-700 self-center">
                        {item.measure}
                      </span>
                      <span className="col-span-5 text-xs text-mud-700 self-center">
                        {item.prepNote}
                      </span>
                    </div>
                  ))}
                </div>

                <ol className="space-y-2">
                  {formulation.roastingSteps.map((step, idx) => (
                    <li key={idx} className="text-sm text-mud-800 flex items-start gap-3">
                      <span className="font-mono text-xs text-lavender-700 tabular-nums mt-0.5">
                        0{idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-mud-200">
                  <div className="parchment-well p-3.5">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-mud-600">
                      Culinary Pairing
                    </p>
                    <p className="text-xs text-mud-800 mt-1 leading-relaxed">
                      {formulation.culinaryPairing}
                    </p>
                  </div>
                  <div className="bg-lavender-50 border border-lavender-200 p-3.5">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-lavender-700">
                      Dravyaguna &amp; Storage
                    </p>
                    <p className="text-xs text-mud-800 mt-1 leading-relaxed">
                      {formulation.ayurvedicNote} {formulation.storageTip}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center max-w-md mx-auto space-y-3.5 py-10 relative z-10">
                <KolamMedallion className="w-10 h-10 text-lavender-500/75 mx-auto" />
                <p className="text-xs font-mono uppercase tracking-[0.22em] text-lavender-700">
                  Small-Batch Masala Studio
                </p>
                <h3 className="text-3xl font-semibold text-mud-ink">
                  Compose a Custom Indian Masala
                </h3>
                <p className="text-sm italic text-mud-700 leading-relaxed">
                  Pick your spices from the brass dabba on the left, select your dish, and let Dravya AI craft exact kitchen ratios and dry-roasting steps.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
