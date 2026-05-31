import { useEffect, useRef, useState } from "react";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useAnswerAnalysis } from "@/hooks/useAnswerAnalysis";
import type { ConfidenceLabel } from "@/hooks/useAnswerAnalysis";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Mic,
  MicOff,
  Send,
  Loader2,
  AlertCircle,
  RotateCcw,
  Volume2,
  Sparkles,
} from "lucide-react";

interface VoiceAnswerInputProps {
  value: string;
  onChange: (val: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  questionsLeft: number;
  showFinishEarly?: boolean;
  onFinishEarly?: () => void;
  sessionId: number;
  questionText: string;
}

const LABEL_CONFIG: Record<ConfidenceLabel, { color: string; bar: string; bg: string }> = {
  Weak:   { color: "text-red-500",    bar: "bg-red-400",    bg: "bg-red-50 border-red-100" },
  Fair:   { color: "text-amber-500",  bar: "bg-amber-400",  bg: "bg-amber-50 border-amber-100" },
  Good:   { color: "text-emerald-600",bar: "bg-emerald-400",bg: "bg-emerald-50 border-emerald-100" },
  Strong: { color: "text-primary",    bar: "bg-primary",    bg: "bg-primary/5 border-primary/20" },
};

const PULSE_RING_COUNT = 3;

export default function VoiceAnswerInput({
  value,
  onChange,
  onSubmit,
  disabled,
  questionsLeft,
  showFinishEarly,
  onFinishEarly,
  sessionId,
  questionText,
}: VoiceAnswerInputProps) {
  const [mode, setMode] = useState<"voice" | "text">("voice");
  const [volumeLevel, setVolumeLevel] = useState(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number>(0);

  const { isSupported, status, interimTranscript, finalTranscript, errorMessage, start, stop, reset } =
    useSpeechRecognition({
      onFinalTranscript: (text) => {
        onChange(text);
      },
      continuous: true,
    });

  const isListening = status === "listening";

  const startVolumeAnalysis = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const audioCtx = new AudioContext();
      audioContextRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      analyserRef.current = analyser;
      analyser.fftSize = 256;

      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setVolumeLevel(Math.min(100, avg * 2));
        animFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Permission denied or unavailable
    }
  };

  const stopVolumeAnalysis = () => {
    cancelAnimationFrame(animFrameRef.current);
    audioContextRef.current?.close();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    audioContextRef.current = null;
    analyserRef.current = null;
    streamRef.current = null;
    setVolumeLevel(0);
  };

  const toggleListening = () => {
    if (isListening) {
      stop();
      stopVolumeAnalysis();
    } else {
      reset();
      onChange("");
      start();
      startVolumeAnalysis();
    }
  };

  const handleSubmit = () => {
    if (isListening) {
      stop();
      stopVolumeAnalysis();
    }
    onSubmit();
  };

  useEffect(() => {
    if (status === "idle" || status === "error") {
      stopVolumeAnalysis();
    }
  }, [status]);

  useEffect(() => {
    return () => {
      stopVolumeAnalysis();
      stop();
    };
  }, []);

  const displayText = finalTranscript || value;
  const canSubmit = displayText.trim().length > 0 && !disabled;

  const { analysis, status: analysisStatus } = useAnswerAnalysis(sessionId, questionText, displayText);
  const cfg = analysis ? LABEL_CONFIG[analysis.label as ConfidenceLabel] : null;

  const ConfidenceMeter = () => {
    if (analysisStatus === "idle") return null;
    return (
      <div className={`rounded-lg border p-3 space-y-2 transition-all ${cfg ? cfg.bg : "bg-muted/40 border-border"}`}>
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <span className="text-xs font-medium text-muted-foreground">AI Coach</span>
          {analysisStatus === "pending" && (
            <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
              <Loader2 className="w-3 h-3 animate-spin" /> Analyzing…
            </span>
          )}
          {analysisStatus === "ready" && analysis && (
            <Badge className={`ml-auto text-xs px-2 py-0 ${cfg?.color ?? ""} bg-transparent border-current`} variant="outline">
              {analysis.label}
            </Badge>
          )}
        </div>
        {analysisStatus === "ready" && analysis && (
          <>
            <div className="flex items-center gap-2">
              <Progress value={analysis.score} className="h-1.5 flex-1" />
              <span className={`text-xs font-semibold tabular-nums ${cfg?.color ?? ""}`}>
                {analysis.score}
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">{analysis.tip}</p>
          </>
        )}
      </div>
    );
  };

  if (!isSupported || mode === "text") {
    return (
      <div className="space-y-3">
        {isSupported && (
          <div className="flex justify-end">
            <button
              onClick={() => setMode("voice")}
              className="text-xs text-primary hover:underline flex items-center gap-1"
            >
              <Mic className="w-3 h-3" /> Switch to voice mode
            </button>
          </div>
        )}
        <Textarea
          placeholder="Type your answer here..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={5}
          className="resize-none"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              handleSubmit();
            }
          }}
        />
        <ConfidenceMeter />
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            {questionsLeft <= 0 ? "Last question" : `${questionsLeft} question${questionsLeft !== 1 ? "s" : ""} remaining`}
          </p>
          <div className="flex gap-2">
            {showFinishEarly && (
              <Button variant="outline" size="sm" onClick={onFinishEarly} disabled={disabled}>
                Finish early
              </Button>
            )}
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={!value.trim() || disabled}
              className="gap-2"
            >
              {disabled ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Submit
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => { stop(); stopVolumeAnalysis(); setMode("text"); }}
          className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
        >
          Switch to text mode
        </button>
      </div>

      {status === "error" && errorMessage && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col items-center py-6 gap-6">
        <div className="relative flex items-center justify-center">
          {isListening &&
            Array.from({ length: PULSE_RING_COUNT }).map((_, i) => (
              <span
                key={i}
                className="absolute rounded-full border-2 border-primary/40 animate-ping"
                style={{
                  width: `${80 + i * 28 + (volumeLevel / 100) * 20}px`,
                  height: `${80 + i * 28 + (volumeLevel / 100) * 20}px`,
                  animationDelay: `${i * 200}ms`,
                  animationDuration: "1.2s",
                  opacity: Math.max(0, 0.6 - i * 0.2),
                }}
              />
            ))}
          <button
            onClick={toggleListening}
            disabled={disabled}
            className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-lg ${
              isListening
                ? "bg-red-500 hover:bg-red-600 text-white scale-110"
                : "bg-primary hover:bg-primary/90 text-white"
            } ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
          >
            {isListening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
          </button>
        </div>

        <div className="text-center">
          {isListening ? (
            <div className="flex items-center gap-2">
              <div className="flex gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="w-1 rounded-full bg-primary transition-all"
                    style={{
                      height: `${8 + (volumeLevel / 100) * 24 * Math.sin((Date.now() / 200 + i) * 1)}px`,
                      minHeight: "8px",
                    }}
                  />
                ))}
              </div>
              <Badge variant="outline" className="text-xs text-red-500 border-red-200 animate-pulse">
                Listening...
              </Badge>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {status === "idle" && !displayText
                ? "Tap the microphone to start speaking"
                : status === "idle" && displayText
                ? "Tap to record more or submit your answer"
                : ""}
            </p>
          )}
        </div>

        {(displayText || interimTranscript) && (
          <div className="w-full max-w-lg space-y-3">
            <div className="relative bg-muted/60 rounded-xl p-4 min-h-20 border border-border">
              <div className="flex items-start gap-2 mb-2">
                <Volume2 className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
                <p className="text-xs font-medium text-muted-foreground">Your answer</p>
                {(displayText || interimTranscript) && (
                  <button
                    onClick={() => {
                      reset();
                      onChange("");
                    }}
                    className="ml-auto text-muted-foreground hover:text-foreground transition-colors"
                    title="Clear"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                {displayText}
                {interimTranscript && (
                  <span className="text-muted-foreground italic ml-1">{interimTranscript}</span>
                )}
              </p>
            </div>
            <ConfidenceMeter />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {questionsLeft <= 0 ? "Last question" : `${questionsLeft} question${questionsLeft !== 1 ? "s" : ""} remaining`}
        </p>
        <div className="flex gap-2">
          {showFinishEarly && (
            <Button variant="outline" size="sm" onClick={onFinishEarly} disabled={disabled}>
              Finish early
            </Button>
          )}
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="gap-2"
          >
            {disabled ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Submit answer
          </Button>
        </div>
      </div>
    </div>
  );
}
