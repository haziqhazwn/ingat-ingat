"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SpeechState = "idle" | "loading" | "speaking";

const VOICES_TIMEOUT_MS = 700;

export function useSpeech() {
  const [state, setState] = useState<SpeechState>("idle");
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const cancelledRef = useRef(false);

  const cleanupAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    setState("idle");
    setActiveKey(null);
  }, []);

  const stop = useCallback(() => {
    cancelledRef.current = true;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    cleanupAudio();
    reset();
  }, [cleanupAudio, reset]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      cleanupAudio();
    };
  }, [cleanupAudio]);

  const speakWithBrowser = useCallback(
    (text: string, voice: SpeechSynthesisVoice | null) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "ms-MY";
      if (voice) {
        utterance.voice = voice;
      }
      utterance.onend = () => reset();
      utterance.onerror = () => reset();
      window.speechSynthesis.speak(utterance);
    },
    [reset]
  );

  const speak = useCallback(
    async (text: string, key: string | null = null) => {
      stop();
      cancelledRef.current = false;
      setError(null);
      setActiveKey(key);

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const voices = await waitForVoices();
        const malayVoice =
          voices.find((voice) =>
            voice.lang.toLowerCase().startsWith("ms")
          ) ?? null;
        if (malayVoice && !cancelledRef.current) {
          setState("speaking");
          speakWithBrowser(text, malayVoice);
          return;
        }
      }

      setState("loading");
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });
        if (!res.ok) throw new Error("TTS request failed");

        const blob = await res.blob();
        if (cancelledRef.current) return;

        const url = URL.createObjectURL(blob);
        objectUrlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => reset();
        audio.onerror = () => reset();
        await audio.play();
        if (!cancelledRef.current) {
          setState("speaking");
        }
      } catch {
        if (cancelledRef.current) return;
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          setState("speaking");
          speakWithBrowser(text, null);
          return;
        }
        setError("Tidak dapat membaca dengan suara. Sila cuba lagi.");
        reset();
      }
    },
    [reset, speakWithBrowser, stop]
  );

  return { state, activeKey, error, speak, stop };
}

async function waitForVoices(): Promise<SpeechSynthesisVoice[]> {
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return existing;

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      resolve(window.speechSynthesis.getVoices());
    }, VOICES_TIMEOUT_MS);
    window.speechSynthesis.addEventListener(
      "voiceschanged",
      () => {
        window.clearTimeout(timer);
        resolve(window.speechSynthesis.getVoices());
      },
      { once: true }
    );
  });
}
