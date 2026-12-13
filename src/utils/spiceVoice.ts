let preferredVoice: SpeechSynthesisVoice | null = null;

function pickBestVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  // Prefer warm Indian English or crisp natural English voices
  const enIn = voices.find((v) => v.lang.toLowerCase().startsWith('en-in'));
  if (enIn) return enIn;

  const enGb = voices.find(
    (v) => v.lang.toLowerCase().startsWith('en-gb') && !v.name.toLowerCase().includes('compact')
  );
  if (enGb) return enGb;

  const enNatural = voices.find(
    (v) =>
      v.lang.toLowerCase().startsWith('en') &&
      /natural|google|samantha|daniel|karen|moira|veena|rishi/i.test(v.name)
  );
  if (enNatural) return enNatural;

  return voices.find((v) => v.lang.toLowerCase().startsWith('en')) ?? voices[0] ?? null;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  preferredVoice = pickBestVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    preferredVoice = pickBestVoice();
  });
}

export function isVoiceSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpiceVoice(): void {
  if (!isVoiceSupported()) return;
  window.speechSynthesis.cancel();
}

export function speakSpiceIdentification(
  params: {
    displayName: string;
    origin?: string | null;
    isRecognized: boolean;
  },
  onSpeakingChange?: (speaking: boolean) => void
): void {
  if (!isVoiceSupported()) return;

  window.speechSynthesis.cancel();

  const text = params.isRecognized
    ? params.origin
      ? `This spice is ${params.displayName}. Its origin is ${params.origin}.`
      : `This spice is ${params.displayName}.`
    : 'This spice specimen could not be confidently identified. Please try a clearer photograph.';

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = preferredVoice ?? pickBestVoice();
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = 'en-IN';
  }

  utterance.rate = 0.94;
  utterance.pitch = 1;
  utterance.volume = 1;

  utterance.onstart = () => onSpeakingChange?.(true);
  utterance.onend = () => onSpeakingChange?.(false);
  utterance.onerror = () => onSpeakingChange?.(false);

  window.speechSynthesis.speak(utterance);
}
