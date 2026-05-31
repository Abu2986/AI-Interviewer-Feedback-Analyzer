import { useState, useEffect, useRef } from "react";
import { useParams, useLocation } from "wouter";
import Layout from "@/components/Layout";
import {
  useGetSession,
  useGetNextQuestion,
  useSubmitAnswer,
  useCompleteSession,
  useGenerateReport,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import VoiceAnswerInput from "@/components/VoiceAnswerInput";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { CheckCircle, BrainCircuit, MessageSquare, Loader2, Volume2, VolumeX, Square } from "lucide-react";
import type { Question, Answer } from "@workspace/api-client-react";

const MAX_QUESTIONS = 8;

interface QA {
  question: Question;
  answer?: Answer;
}

export default function Interview() {
  const { id } = useParams<{ id: string }>();
  const sessionId = Number(id);
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const [qa, setQa] = useState<QA[]>([]);
  const [currentAnswer, setCurrentAnswer] = useState("");
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [isFinished, setIsFinished] = useState(false);
  const [phase, setPhase] = useState<"loading_question" | "answering" | "evaluating" | "done">("loading_question");
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: session } = useGetSession(sessionId);
  const { speak, stop, status: ttsStatus, isSupported: ttsSupported } = useSpeechSynthesis({ rate: 0.95 });

  const { mutate: getNextQuestion } = useGetNextQuestion({
    mutation: {
      onSuccess: (question) => {
        setCurrentQuestion(question);
        setPhase("answering");
      },
      onError: () => {
        setPhase("done");
        setIsFinished(true);
      },
    },
  });

  const { mutate: submitAnswer, isPending: submitting } = useSubmitAnswer({
    mutation: {
      onSuccess: (answer) => {
        setQa((prev) =>
          prev.map((item) =>
            item.question.id === currentQuestion?.id ? { ...item, answer } : item
          )
        );
        setCurrentAnswer("");
        setCurrentQuestion(null);

        const newCount = qa.length + 1;
        if (newCount >= MAX_QUESTIONS) {
          finishSession();
        } else {
          setPhase("loading_question");
          getNextQuestion({ id: sessionId });
        }
      },
    },
  });

  const { mutate: completeSession } = useCompleteSession({
    mutation: {
      onSuccess: () => {
        generateReport({ id: sessionId });
      },
    },
  });

  const { mutate: generateReport } = useGenerateReport({
    mutation: {
      onSuccess: () => {
        setPhase("done");
        toast({ title: "Interview complete!", description: "Your feedback report is ready." });
        setTimeout(() => navigate(`/candidate/report/${sessionId}`), 1500);
      },
      onError: () => {
        setPhase("done");
        navigate(`/candidate/report/${sessionId}`);
      },
    },
  });

  const finishSession = () => {
    setIsFinished(true);
    setPhase("evaluating");
    completeSession({ id: sessionId });
  };

  useEffect(() => {
    if (session) {
      if (session.status === "completed") {
        navigate(`/candidate/report/${sessionId}`);
        return;
      }
      getNextQuestion({ id: sessionId });
    }
  }, [session?.id]);

  useEffect(() => {
    if (currentQuestion && phase === "answering" && ttsSupported) {
      speak(currentQuestion.text);
    }
    return () => {
      stop();
    };
  }, [currentQuestion?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [qa, currentQuestion, phase]);

  const handleSubmit = () => {
    if (!currentAnswer.trim() || !currentQuestion) return;
    setQa((prev) => [...prev, { question: currentQuestion }]);
    setPhase("evaluating");
    submitAnswer({
      id: sessionId,
      data: { questionId: currentQuestion.id, text: currentAnswer.trim() },
    });
  };

  const progress = Math.round((qa.length / MAX_QUESTIONS) * 100);

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold">{session?.jobRole ?? "Interview"}</h1>
            <p className="text-sm text-muted-foreground capitalize">
              {session?.domain} · {session?.difficulty}
            </p>
          </div>
          <Badge variant="secondary">
            {qa.length} / {MAX_QUESTIONS} questions
          </Badge>
        </div>

        <Progress value={progress} className="h-2" />

        <div className="space-y-4">
          {qa.map((item, i) => (
            <div key={item.question.id} className="space-y-2">
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center shrink-0">
                      <BrainCircuit className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-primary mb-1">Question {i + 1}</p>
                      <p className="text-sm text-foreground leading-relaxed">{item.question.text}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {item.answer ? (
                <Card className="border-border/50">
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center shrink-0">
                        <MessageSquare className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm text-foreground leading-relaxed">{item.answer.text}</p>
                        {item.answer.score != null && (
                          <div className="mt-2 flex items-center gap-2">
                            <Badge variant="outline" className="text-xs">
                              Score: {item.answer.score.toFixed(0)}%
                            </Badge>
                            {item.answer.feedback && (
                              <p className="text-xs text-muted-foreground italic">
                                {item.answer.feedback.length > 100
                                  ? item.answer.feedback.slice(0, 100) + "..."
                                  : item.answer.feedback}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                      <CheckCircle className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                    </div>
                  </CardContent>
                </Card>
              ) : phase === "evaluating" && i === qa.length - 1 ? (
                <Card className="border-border/50">
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-center gap-3 text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <p className="text-sm">Evaluating your response...</p>
                    </div>
                  </CardContent>
                </Card>
              ) : null}
            </div>
          ))}

          {phase === "loading_question" && (
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center">
                    <BrainCircuit className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1">
                    <Skeleton className="h-4 w-3/4 mb-1" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {phase === "evaluating" && isFinished && (
            <Alert>
              <Loader2 className="h-4 w-4 animate-spin" />
              <AlertDescription>
                Generating your feedback report... This may take a moment.
              </AlertDescription>
            </Alert>
          )}

          {phase === "done" && (
            <Alert>
              <CheckCircle className="h-4 w-4 text-green-500" />
              <AlertDescription>
                Interview complete! Redirecting to your report...
              </AlertDescription>
            </Alert>
          )}

          {currentQuestion && phase === "answering" && (
            <>
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center shrink-0">
                      <BrainCircuit className="w-4 h-4 text-white" />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-medium text-primary mb-1">
                        Question {qa.length + 1}
                      </p>
                      <p className="text-sm text-foreground leading-relaxed">{currentQuestion.text}</p>
                    </div>
                    {ttsSupported && (
                      <div className="flex items-center gap-1 shrink-0">
                        {ttsStatus === "speaking" ? (
                          <>
                            <span className="flex gap-0.5 items-end h-4 mr-1">
                              <span className="w-0.5 bg-primary rounded-full animate-[soundbar_0.8s_ease-in-out_infinite]" style={{ height: "8px", animationDelay: "0ms" }} />
                              <span className="w-0.5 bg-primary rounded-full animate-[soundbar_0.8s_ease-in-out_infinite]" style={{ height: "14px", animationDelay: "150ms" }} />
                              <span className="w-0.5 bg-primary rounded-full animate-[soundbar_0.8s_ease-in-out_infinite]" style={{ height: "10px", animationDelay: "300ms" }} />
                              <span className="w-0.5 bg-primary rounded-full animate-[soundbar_0.8s_ease-in-out_infinite]" style={{ height: "16px", animationDelay: "450ms" }} />
                              <span className="w-0.5 bg-primary rounded-full animate-[soundbar_0.8s_ease-in-out_infinite]" style={{ height: "8px", animationDelay: "600ms" }} />
                            </span>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-primary hover:text-primary"
                              onClick={stop}
                              title="Stop reading"
                            >
                              <Square className="w-3.5 h-3.5 fill-current" />
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-primary"
                            onClick={() => speak(currentQuestion.text)}
                            title="Read question aloud"
                          >
                            <Volume2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-4 pb-4">
                  <VoiceAnswerInput
                    value={currentAnswer}
                    onChange={setCurrentAnswer}
                    onSubmit={handleSubmit}
                    disabled={submitting}
                    questionsLeft={MAX_QUESTIONS - qa.length - 1}
                    showFinishEarly={qa.length >= 3}
                    onFinishEarly={finishSession}
                    sessionId={sessionId}
                    questionText={currentQuestion.text}
                  />
                </CardContent>
              </Card>
            </>
          )}

          <div ref={bottomRef} />
        </div>
      </div>
    </Layout>
  );
}
