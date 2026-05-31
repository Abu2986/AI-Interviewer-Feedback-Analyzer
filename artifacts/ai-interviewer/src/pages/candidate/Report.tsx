import { useParams, useLocation } from "wouter";
import Layout from "@/components/Layout";
import {
  useGetReport,
  useGetSession,
  useListSessionAnswers,
  useListSessionQuestions,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  TrendingUp,
  Star,
  AlertTriangle,
  Lightbulb,
  MessageSquare,
  CheckCircle,
} from "lucide-react";

function ScoreRing({ score, label }: { score?: number; label: string }) {
  const val = score ?? 0;
  const color =
    val >= 80 ? "text-green-600" : val >= 60 ? "text-yellow-600" : "text-red-500";
  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`text-2xl font-bold ${color}`}>{val.toFixed(0)}</div>
      <div className="text-xs text-muted-foreground text-center">{label}</div>
    </div>
  );
}

function BulletList({ text }: { text?: string }) {
  if (!text) return <p className="text-sm text-muted-foreground">N/A</p>;
  const lines = text.split("\n").filter(Boolean);
  return (
    <ul className="space-y-1.5">
      {lines.map((line, i) => (
        <li key={i} className="text-sm text-foreground leading-relaxed flex items-start gap-2">
          <span className="mt-1 shrink-0">•</span>
          <span>{line.replace(/^[-•]\s*/, "")}</span>
        </li>
      ))}
    </ul>
  );
}

export default function Report() {
  const { id } = useParams<{ id: string }>();
  const sessionId = Number(id);
  const [, navigate] = useLocation();

  const { data: session, isLoading: sessionLoading } = useGetSession(sessionId);
  const { data: report, isLoading: reportLoading } = useGetReport(sessionId);
  const { data: questions } = useListSessionQuestions(sessionId);
  const { data: answers } = useListSessionAnswers(sessionId);

  const isLoading = sessionLoading || reportLoading;

  const answerMap = new Map(answers?.map((a) => [a.questionId, a]) ?? []);

  if (isLoading) {
    return (
      <Layout>
        <div className="max-w-3xl mx-auto space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-60 w-full rounded-xl" />
          <Skeleton className="h-60 w-full rounded-xl" />
        </div>
      </Layout>
    );
  }

  if (!report) {
    return (
      <Layout>
        <div className="max-w-3xl mx-auto text-center py-20">
          <p className="text-muted-foreground">Report not found or still being generated.</p>
          <Button variant="outline" className="mt-4" onClick={() => window.history.back()}>
            Go back
          </Button>
        </div>
      </Layout>
    );
  }

  const overall = report.overallScore ?? 0;
  const overallColor =
    overall >= 80 ? "text-green-600" : overall >= 60 ? "text-yellow-600" : "text-red-500";
  const overallBg =
    overall >= 80 ? "bg-green-50 border-green-200" : overall >= 60 ? "bg-yellow-50 border-yellow-200" : "bg-red-50 border-red-200";

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => window.history.back()} className="gap-1 -ml-2">
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
        </div>

        <div>
          <h1 className="text-2xl font-bold">Feedback Report</h1>
          {session && (
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="outline" className="capitalize">{session.domain}</Badge>
              <span className="text-sm text-muted-foreground">{session.jobRole}</span>
              <span className="text-sm text-muted-foreground">·</span>
              <span className="text-sm text-muted-foreground">
                {new Date(report.createdAt).toLocaleDateString()}
              </span>
            </div>
          )}
        </div>

        <Card className={`border-2 ${overallBg}`}>
          <CardContent className="pt-6 pb-6">
            <div className="flex items-center justify-between flex-wrap gap-6">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Overall Score</p>
                <p className={`text-6xl font-bold mt-1 ${overallColor}`}>
                  {overall.toFixed(0)}
                  <span className="text-2xl">%</span>
                </p>
                <div className="mt-3 w-48">
                  <Progress value={overall} className="h-2" />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <ScoreRing score={report.communicationScore} label="Communication" />
                <ScoreRing score={report.technicalScore} label="Technical" />
                <ScoreRing score={report.confidenceScore} label="Confidence" />
                <ScoreRing score={report.relevanceScore} label="Relevance" />
              </div>
            </div>
          </CardContent>
        </Card>

        {report.summary && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-foreground leading-relaxed">{report.summary}</p>
            </CardContent>
          </Card>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Star className="w-4 h-4 text-yellow-500" />
                Strengths
              </CardTitle>
            </CardHeader>
            <CardContent>
              <BulletList text={report.strengths} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-orange-500" />
                Areas to Improve
              </CardTitle>
            </CardHeader>
            <CardContent>
              <BulletList text={report.weaknesses} />
            </CardContent>
          </Card>
        </div>

        {report.recommendations && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-blue-500" />
                Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <BulletList text={report.recommendations} />
            </CardContent>
          </Card>
        )}

        {questions && questions.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-purple-500" />
                Question Review
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {questions.map((q, i) => {
                const ans = answerMap.get(q.id);
                return (
                  <div key={q.id}>
                    {i > 0 && <Separator className="mb-4" />}
                    <div className="space-y-2">
                      <div className="flex items-start gap-2">
                        <Badge variant="outline" className="text-xs shrink-0 mt-0.5">Q{i + 1}</Badge>
                        <p className="text-sm font-medium leading-relaxed">{q.text}</p>
                      </div>
                      {ans && (
                        <div className="ml-8 space-y-2">
                          <p className="text-sm text-foreground leading-relaxed bg-muted/50 p-3 rounded-md">
                            {ans.text}
                          </p>
                          <div className="flex items-center gap-3 flex-wrap">
                            {ans.score != null && (
                              <div className="flex items-center gap-1">
                                <CheckCircle className="w-3.5 h-3.5 text-green-500" />
                                <span className="text-xs font-medium">{ans.score.toFixed(0)}%</span>
                              </div>
                            )}
                            {ans.feedback && (
                              <p className="text-xs text-muted-foreground italic">{ans.feedback}</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        <div className="flex gap-3 pb-4">
          <Button variant="outline" onClick={() => navigate("/candidate/sessions")}>
            View all sessions
          </Button>
          <Button onClick={() => navigate("/candidate/new-interview")}>
            New interview
          </Button>
        </div>
      </div>
    </Layout>
  );
}
