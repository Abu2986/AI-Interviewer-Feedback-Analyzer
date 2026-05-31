import { useState, useEffect, useRef, useCallback } from "react";

// Browser Speech Recognition API type declarations
declare global {
  interface Window {
    SpeechRecognition: typeof SpeechRecognition | undefined;
    webkitSpeechRecognition: typeof SpeechRecognition | undefined;
  }
}

interface SpeechRecognitionResultItem {
  readonly transcript: string;
  readonly confidence: number;
}

interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  item(index: number): SpeechRecognitionResultItem;
  [index: number]: SpeechRecognitionResultItem;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string;
  readonly message: string;
}

interface SpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((event: Event) => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: ((event: Event) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

declare const SpeechRecognition: {
  new (): SpeechRecognition;
  prototype: SpeechRecognition;
};

export type SpeechStatus = "idle" | "listening" | "processing" | "error" | "unsupported";

interface UseSpeechRecognitionOptions {
  onTranscript?: (text: string) => void;
  onFinalTranscript?: (text: string) => void;
  lang?: string;
  continuous?: boolean;
}

export function useSpeechRecognition({
  onTranscript,
  onFinalTranscript,
  lang = "en-US",
  continuous = false,
}: UseSpeechRecognitionOptions = {}) {
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [finalTranscript, setFinalTranscript] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const isSupported =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setStatus("idle");
    setInterimTranscript("");
  }, []);

  const start = useCallback(() => {
    if (!isSupported) {
      setStatus("unsupported");
      return;
    }

    stop();

    const SpeechRecognitionApi =
      (window as typeof window & { SpeechRecognition?: typeof SpeechRecognition; webkitSpeechRecognition?: typeof SpeechRecognition }).SpeechRecognition ||
      (window as typeof window & { webkitSpeechRecognition?: typeof SpeechRecognition }).webkitSpeechRecognition;

    if (!SpeechRecognitionApi) {
      setStatus("unsupported");
      return;
    }

    const recognition = new SpeechRecognitionApi();
    recognition.lang = lang;
    recognition.continuous = continuous;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      setStatus("listening");
      setErrorMessage("");
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = "";
      let final = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += transcript;
        } else {
          interim += transcript;
        }
      }

      setInterimTranscript(interim);

      if (final) {
        setFinalTranscript((prev) => {
          const updated = prev ? `${prev} ${final}` : final;
          onFinalTranscript?.(updated);
          return updated;
        });
        onTranscript?.(final);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === "aborted" || event.error === "no-speech") {
        setStatus("idle");
      } else {
        setStatus("error");
        setErrorMessage(
          event.error === "not-allowed"
            ? "Microphone access denied. Please allow microphone access in your browser."
            : event.error === "network"
            ? "Network error. Check your connection."
            : `Speech recognition error: ${event.error}`
        );
      }
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setInterimTranscript("");
      if (status === "listening") setStatus("idle");
    };

    recognition.start();
  }, [isSupported, lang, continuous, onTranscript, onFinalTranscript, stop, status]);

  const reset = useCallback(() => {
    stop();
    setFinalTranscript("");
    setInterimTranscript("");
    setErrorMessage("");
    setStatus("idle");
  }, [stop]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  return {
    isSupported,
    status,
    interimTranscript,
    finalTranscript,
    errorMessage,
    start,
    stop,
    reset,
    isListening: status === "listening",
  };
}
