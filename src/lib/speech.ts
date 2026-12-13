/**
 * Bilingual Text-to-Speech (TTS) Engine for English (en-IN) and Kannada (kn-IN)
 * Supports sequential multi-language playback and automatic mixed-script splitting.
 */

export interface SpeechSegment {
  text: string;
  lang: "en-IN" | "kn-IN";
}

let activeRunId = 0;

/**
 * Cleans markdown formatting symbols so spoken audio sounds natural.
 */
export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#+\s*/gm, "")
    .replace(/[•🌱🍃🌾☁️🏛️🤖⚡🔬🐍🧪📷]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Splits a potentially mixed English + Kannada string into language-tagged segments
 * using the Kannada Unicode block (U+0C80–U+0CFF).
 */
export function splitBilingualText(text: string, defaultLang: "en" | "kn" = "en"): SpeechSegment[] {
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return [];

  const hasKannada = /[\u0C80-\u0CFF]/.test(cleaned);
  const hasLatin = /[A-Za-z]/.test(cleaned);

  if (!hasKannada) {
    return [{ text: cleaned, lang: "en-IN" }];
  }
  if (!hasLatin) {
    return [{ text: cleaned, lang: "kn-IN" }];
  }

  // Split into alternating Kannada and English chunks while keeping punctuation attached
  const tokens = cleaned.split(/([\u0C80-\u0CFF][\u0C80-\u0CFF0-9\s.,:;!?()/%-]*)/g);
  const segments: SpeechSegment[] = [];

  for (const token of tokens) {
    const trimmed = token.trim();
    if (!trimmed) continue;
    const isKn = /[\u0C80-\u0CFF]/.test(trimmed);
    const lang: "en-IN" | "kn-IN" = isKn ? "kn-IN" : defaultLang === "kn" && !/[A-Za-z]/.test(trimmed) ? "kn-IN" : "en-IN";

    const prev = segments[segments.length - 1];
    if (prev && prev.lang === lang) {
      prev.text = `${prev.text} ${trimmed}`;
    } else {
      segments.push({ text: trimmed, lang });
    }
  }

  return segments;
}

/**
 * Picks the best available SpeechSynthesisVoice for English or Kannada.
 */
function pickVoiceForLang(lang: "en-IN" | "kn-IN"): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  if (lang === "kn-IN") {
    return (
      voices.find((v) => v.lang.toLowerCase() === "kn-in") ||
      voices.find((v) => v.lang.toLowerCase().startsWith("kn")) ||
      voices.find((v) => v.name.toLowerCase().includes("kannada")) ||
      null
    );
  }

  return (
    voices.find((v) => v.lang.toLowerCase() === "en-in") ||
    voices.find((v) => v.lang.toLowerCase().startsWith("en-")) ||
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ||
    null
  );
}

/**
 * Stops any ongoing speech synthesis immediately.
 */
export function stopSpeaking(): void {
  activeRunId++;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Speaks an ordered list of English / Kannada segments sequentially.
 * Uses chained `onend` callbacks for reliable cross-language voice switching.
 */
export function speakSegments(
  segments: SpeechSegment[],
  options?: {
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    options?.onError?.();
    return;
  }

  const validSegments = segments
    .map((s) => ({ text: cleanTextForSpeech(s.text), lang: s.lang }))
    .filter((s) => s.text.length > 0);

  if (validSegments.length === 0) {
    options?.onEnd?.();
    return;
  }

  stopSpeaking();
  const runId = activeRunId;
  const rate = options?.rate ?? 0.95;

  const speakAtIndex = (index: number) => {
    if (runId !== activeRunId) return;
    if (index >= validSegments.length) {
      options?.onEnd?.();
      return;
    }

    const seg = validSegments[index];
    const utterance = new SpeechSynthesisUtterance(seg.text);
    utterance.lang = seg.lang;
    utterance.rate = rate;

    const matchedVoice = pickVoiceForLang(seg.lang);
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onend = () => {
      if (runId !== activeRunId) return;
      speakAtIndex(index + 1);
    };

    utterance.onerror = () => {
      if (runId !== activeRunId) return;
      // If one segment fails (e.g. missing voice), attempt remaining segments or finish cleanly
      if (index + 1 < validSegments.length) {
        speakAtIndex(index + 1);
      } else {
        options?.onError?.();
      }
    };

    window.speechSynthesis.speak(utterance);
  };

  options?.onStart?.();

  // Trigger voice loading in browsers that populate getVoices() asynchronously
  if (window.speechSynthesis.getVoices().length === 0) {
    let started = false;
    const startOnce = () => {
      if (started || runId !== activeRunId) return;
      started = true;
      speakAtIndex(0);
    };
    window.speechSynthesis.onvoiceschanged = startOnce;
    setTimeout(startOnce, 120);
  } else {
    speakAtIndex(0);
  }
}
