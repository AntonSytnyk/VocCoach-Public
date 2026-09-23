import { useEffect, useState } from "react";

function voiceLang(courseCode?: string) {
  return courseCode === "pl" ? "pl-PL" : "en-GB";
}

function pickVoice(lang: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const prefix = lang.slice(0, 2).toLowerCase();
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => voice.lang === lang) ||
    voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix)) ||
    null
  );
}

export function speak(text: string, courseCode?: string, rate = 0.92) {
  const value = text.trim();
  if (!value || typeof window === "undefined" || !window.speechSynthesis) {
    return Promise.resolve();
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  try {
    synth.resume();
  } catch {
    /* iOS leaves the synth paused after cancel() */
  }
  const utterance = new SpeechSynthesisUtterance(value);
  utterance.lang = voiceLang(courseCode);
  utterance.rate = rate;
  const voice = pickVoice(utterance.lang);
  if (voice) utterance.voice = voice;
  return new Promise<void>((resolve) => {
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    synth.speak(utterance);
    if (synth.paused) {
      try {
        synth.resume();
      } catch {
        resolve();
      }
    }
  });
}

export function SpeakButton({
  text,
  courseCode,
  label = "Listen",
}: {
  text: string;
  courseCode?: string;
  label?: string;
}) {
  const [ready, setReady] = useState(
    typeof window !== "undefined" && "speechSynthesis" in window,
  );

  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      setReady(false);
      return;
    }
    const refresh = () => setReady(true);
    refresh();
    window.speechSynthesis.addEventListener("voiceschanged", refresh);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", refresh);
  }, []);

  if (!ready || !text.trim()) return null;

  return (
    <button
      type="button"
      className="speak-btn"
      title={label}
      aria-label={`${label}: ${text}`}
      onClick={() => speak(text, courseCode)}
    >
      🔊
    </button>
  );
}

export function Pronounce({
  word,
  ipa,
  courseCode,
  large = false,
}: {
  word: string;
  ipa?: string;
  courseCode?: string;
  large?: boolean;
}) {
  return (
    <span className={large ? "pronounce pronounce-lg" : "pronounce"}>
      <SpeakButton text={word} courseCode={courseCode} />
      {ipa ? <span className="ipa">{ipa}</span> : null}
    </span>
  );
}
