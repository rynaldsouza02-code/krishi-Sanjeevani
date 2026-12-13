/**
 * Kannada Grapheme-to-Phoneme & Bilingual Voice Engine
 * Phoneme tokenization adapted from https://github.com/ajhalthor/Kannada-Speech-to-Text
 * (syl_16K/python_scripts/tokens.py & syl_16K/tokens/{vowels,consonants,alankaras}.txt)
 */

import type { MutableRefObject } from "react";

const KANNADA_VOWELS = new Set([
  "ಅ", "ಆ", "ಇ", "ಈ", "ಉ", "ಊ", "ಋ", "ೠ", "ಎ", "ಏ", "ಐ", "ಒ", "ಓ", "ಔ",
]);

const KANNADA_CONSONANTS = new Set([
  "ಕ", "ಖ", "ಗ", "ಘ", "ಙ",
  "ಚ", "ಛ", "ಜ", "ಝ", "ಞ",
  "ಟ", "ಠ", "ಡ", "ಢ", "ಣ",
  "ತ", "ಥ", "ದ", "ಧ", "ನ",
  "ಪ", "ಫ", "ಬ", "ಭ", "ಮ",
  "ಯ", "ರ", "ಲ", "ಳ", "ವ",
  "ಶ", "ಷ", "ಸ", "ಹ",
]);

const KANNADA_ALANKARAS: Record<string, string> = {
  "ಾ": "ಆ",
  "ಿ": "ಇ",
  "ೀ": "ಈ",
  "ು": "ಉ",
  "ೂ": "ಊ",
  "ೃ": "ಋ",
  "ೄ": "ೠ",
  "ೆ": "ಎ",
  "ೇ": "ಏ",
  "ೈ": "ಐ",
  "ೊ": "ಒ",
  "ೋ": "ಓ",
  "ೌ": "ಔ",
};

const MONOPHONE_TO_LATIN: Record<string, string> = {
  "ಅ": "a",
  "ಆ": "aa",
  "ಇ": "i",
  "ಈ": "ee",
  "ಉ": "u",
  "ಊ": "oo",
  "ಋ": "ru",
  "ೠ": "roo",
  "ಎ": "e",
  "ಏ": "ay",
  "ಐ": "ai",
  "ಒ": "o",
  "ಓ": "oh",
  "ಔ": "au",
  "ಕ್": "k",
  "ಖ್": "kh",
  "ಗ್": "g",
  "ಘ್": "gh",
  "ಙ್": "ng",
  "ಚ್": "ch",
  "ಛ್": "chh",
  "ಜ್": "j",
  "ಝ್": "jh",
  "ಞ್": "ny",
  "ಟ್": "t",
  "ಠ್": "th",
  "ಡ್": "d",
  "ಢ್": "dh",
  "ಣ್": "n",
  "ತ್": "th",
  "ಥ್": "th",
  "ದ್": "d",
  "ಧ್": "dh",
  "ನ್": "n",
  "ಪ್": "p",
  "ಫ್": "ph",
  "ಬ್": "b",
  "ಭ್": "bh",
  "ಮ್": "m",
  "ಯ್": "y",
  "ರ್": "r",
  "ಲ್": "l",
  "ಳ್": "l",
  "ವ್": "v",
  "ಶ್": "sh",
  "ಷ್": "sh",
  "ಸ್": "s",
  "ಹ್": "h",
};

/**
 * Decomposes a Kannada word into its constituent monophones
 * matching ajhalthor/Kannada-Speech-to-Text tokens.py (`get_monophones`).
 */
export function getKannadaMonophones(word: string): string[] {
  const phonemes: string[] = [];

  for (const token of Array.from(word)) {
    if (token === "ಂ") {
      phonemes.push("ಮ್");
      continue;
    }
    if (token === "ಃ") {
      phonemes.push("ಹ್", "ಅ");
      continue;
    }
    if (KANNADA_VOWELS.has(token)) {
      phonemes.push(token);
      continue;
    }
    if (KANNADA_CONSONANTS.has(token)) {
      phonemes.push(`${token}್`, "ಅ");
      continue;
    }
    const alankaraVowel = KANNADA_ALANKARAS[token];
    if (alankaraVowel) {
      if (phonemes.length > 0 && phonemes[phonemes.length - 1] === "ಅ") {
        phonemes.pop();
      }
      phonemes.push(alankaraVowel);
      continue;
    }
    if (token === "್") {
      if (phonemes.length > 0 && phonemes[phonemes.length - 1] === "ಅ") {
        phonemes.pop();
      }
      continue;
    }
    phonemes.push(token);
  }

  return phonemes;
}

/**
 * Transliterates Kannada text into pronounceable phonetic syllables via monophone decomposition
 * for browsers/OS setups that do not have a local kn-IN speech voice installed.
 */
export function kannadaToPhoneticSpeech(text: string): string {
  return text.replace(/[\u0C80-\u0CFF]+/g, (knWord) => {
    const monophones = getKannadaMonophones(knWord);
    return monophones.map((m) => MONOPHONE_TO_LATIN[m] ?? m).join("");
  });
}

/**
 * Strips markdown symbols and emoji so speech synthesis sounds natural.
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

export function pickBrowserVoice(langCode: "kn" | "en"): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  if (langCode === "kn") {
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

export function cancelSpeech(sessionRef: MutableRefObject<number>): void {
  sessionRef.current += 1;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakAudioChunks(params: {
  chunks: string[];
  language: "en" | "kn";
  sessionRef: MutableRefObject<number>;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): void {
  const { chunks, language, sessionRef, rate = 0.95, onStart, onEnd, onError } = params;
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onError?.();
    return;
  }

  const cleanedChunks = chunks.map(cleanTextForSpeech).filter(Boolean);
  if (cleanedChunks.length === 0) {
    onEnd?.();
    return;
  }

  sessionRef.current += 1;
  const sessionId = sessionRef.current;
  window.speechSynthesis.cancel();
  onStart?.();

  const speakAt = (idx: number) => {
    if (sessionId !== sessionRef.current) return;
    if (idx >= cleanedChunks.length) {
      onEnd?.();
      return;
    }

    const knVoice = language === "kn" ? pickBrowserVoice("kn") : null;
    const enVoice = pickBrowserVoice("en");

    // If Kannada is requested and browser has a native kn voice, use it directly.
    // Otherwise fall back to phonetic Kannada -> en-IN speech using tokens.py monophones.
    const useNativeKn = language === "kn" && knVoice !== null;
    const textToSpeak =
      language === "kn" && !useNativeKn
        ? kannadaToPhoneticSpeech(cleanedChunks[idx])
        : cleanedChunks[idx];

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = useNativeKn ? "kn-IN" : "en-IN";
    utterance.rate = rate;
    if (useNativeKn && knVoice) {
      utterance.voice = knVoice;
    } else if (enVoice) {
      utterance.voice = enVoice;
    }

    utterance.onend = () => {
      if (sessionId !== sessionRef.current) return;
      speakAt(idx + 1);
    };

    utterance.onerror = () => {
      if (sessionId !== sessionRef.current) return;
      onError?.();
    };

    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    window.speechSynthesis.speak(utterance);
  };

  setTimeout(() => {
    if (sessionId !== sessionRef.current) return;
    if (window.speechSynthesis.getVoices().length === 0) {
      let started = false;
      const begin = () => {
        if (started || sessionId !== sessionRef.current) return;
        started = true;
        speakAt(0);
      };
      window.speechSynthesis.onvoiceschanged = begin;
      setTimeout(begin, 150);
    } else {
      speakAt(0);
    }
  }, 60);
}
