import { useState, useEffect, useRef } from "react";

export type ConfidenceLabel = "Weak" | "Fair" | "Good" | "Strong";

export interface AnswerAnalysis {
  score: number;
  label: ConfidenceLabel;
  tip: string;
}

export type AnalysisStatus = "idle" | "pending" | "ready" | "error";

const DEBOUNCE_MS = 1800;
const MIN_CHARS = 50;

export function useAnswerAnalysis(
  sessionId: number,
  questionText: string,
  draftText: string
) {
  const [analysis, setAnalysis] = useState<AnswerAnalysis | null>(null);
  const [status, setStatus] = useState<AnalysisStatus>("idle");
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (abortRef.current) abortRef.current.abort();

    if (draftText.trim().length < MIN_CHARS) {
      setStatus("idle");
      setAnalysis(null);
      return;
    }

    setStatus("pending");

    timerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const token = localStorage.getItem("auth_token");
        const res = await fetch(`/api/sessions/${sessionId}/analyze-draft`, {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ questionText, draftText }),
        });

        if (!res.ok) throw new Error("Analysis failed");
        const data: AnswerAnalysis = await res.json();
        setAnalysis(data);
        setStatus("ready");
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        setStatus("error");
      }
    }, DEBOUNCE_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, [draftText, sessionId, questionText]);

  return { analysis, status };
}
