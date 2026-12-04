type SpeechRecognitionResultLike = {
  isFinal: boolean;
  [index: number]: { transcript: string } | undefined;
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export type MalaySpeechController = {
  stop: () => void;
  result: Promise<string>;
};

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function listenForMalaySpeech(): MalaySpeechController {
  const SpeechRecognitionCtor = getSpeechRecognitionCtor();
  if (!SpeechRecognitionCtor) {
    return {
      stop: () => undefined,
      result: Promise.reject(
        new Error("Pelayar anda tidak menyokong input suara.")
      ),
    };
  }

  const recognition = new SpeechRecognitionCtor();
  recognition.lang = "ms-MY";
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  let finalTranscript = "";
  let settled = false;

  const result = new Promise<string>((resolve, reject) => {
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const recognitionResult = event.results[i];
        const alternative = recognitionResult[0];
        if (recognitionResult.isFinal && alternative) {
          const transcript = alternative.transcript.trim();
          if (transcript !== "") {
            finalTranscript =
              finalTranscript === ""
                ? transcript
                : `${finalTranscript} ${transcript}`;
          }
        }
      }
    };

    recognition.onerror = (event) => {
      if (settled || event.error === "aborted" || event.error === "no-speech") {
        return;
      }
      settled = true;
      reject(new Error("Masalah dengan mikrofon. Sila cuba lagi."));
    };

    recognition.onend = () => {
      if (settled) return;
      settled = true;
      if (finalTranscript.trim() !== "") {
        resolve(finalTranscript.trim());
      } else {
        reject(new Error("Tiada suara didengar. Sila cuba lagi."));
      }
    };
  });

  try {
    recognition.start();
  } catch {
    return {
      stop: () => undefined,
      result: Promise.reject(
        new Error("Tidak dapat mulakan mikrofon. Sila cuba lagi.")
      ),
    };
  }

  return {
    stop: () => {
      if (settled) return;
      try {
        recognition.stop();
      } catch {
        return;
      }
    },
    result,
  };
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const scopedWindow = window as unknown as Record<string, unknown>;
  const ctor = (
    scopedWindow.SpeechRecognition ?? scopedWindow.webkitSpeechRecognition
  ) as SpeechRecognitionCtor | undefined;
  return ctor ?? null;
}
