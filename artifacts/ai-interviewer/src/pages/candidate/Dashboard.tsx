import Layout from "@/components/Layout";
import { useAuth } from "@/context/AuthContext";
import { useGetCandidateStats, useListSessions } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PlusCircle,
  Trophy,
  ClipboardList,
  TrendingUp,
  CheckCircle,
  Clock,
  ChevronRight,
} from "lucide-react";

function ScoreBadge({ score }: { score?: number | null }) {
  if (score == null) return <Badge variant="secondary">In Progress</Badge>;
  const color =
    score >= 80 ? "bg-green-100 text-green-700" :
    score >= 60 ? "bg-yellow-100 text-yellow-700" :
    "bg-red-100 text-red-700";
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${color}`}>
      {score.toFixed(0)}%
    </span>
  );
}

export default function CandidateDashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();

  const { data: stats, isLoading: statsLoading } = useGetCandidateStats(user!.id);
  const { data: sessions, isLoading: sessionsLoading } = useListSessions({ candidateId: user!.id });

  const recentSessions = sessions?.slice(0, 5) ?? [];

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Welcome back, {user?.name.split(" ")[0]}!
            </h1>
            <p className="text-muted-foreground mt-0.5">
              Ready to practice your interview skills?
            </p>
          </div>
          <Button onClick={() => navigate("/candidate/new-interview")} className="gap-2">
            <PlusCircle className="w-4 h-4" />
            New Interview
          </Button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statsLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="pt-6">
                  <Skeleton className="h-8 w-16 mb-2" />
                  <Skeleton className="h-4 w-24" />
                </CardContent>
              </Card>
            ))
          ) : (
            <>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-primary" />
                    <span className="text-3xl font-bold">{stats?.totalSessions ?? 0}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">Total Sessions</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-green-500" />
                    <span className="text-3xl font-bold">{stats?.completedSessions ?? 0}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">Completed</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-blue-500" />
                    <span className="text-3xl font-bold">
                      {stats?.averageScore ? `${stats.averageScore.toFixed(0)}%` : "—"}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">Avg. Score</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-yellow-500" />
                    <span className="text-3xl font-bold">
                      {stats?.bestScore ? `${stats.bestScore.toFixed(0)}%` : "—"}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">Best Score</p>
                </CardContent>
              </Card>
            </>
          )}
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Recent Sessions</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/candidate/sessions")}
              className="text-primary gap-1"
            >
              View all <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {sessionsLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-lg" />
                ))}
              </div>
            ) : recentSessions.length === 0 ? (
              <div className="text-center py-10">
                <ClipboardList className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground text-sm">No sessions yet</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => navigate("/candidate/new-interview")}
                >
                  Start your first interview
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {recentSessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-accent/50 cursor-pointer transition-colors"
                    onClick={() =>
                      session.status === "completed"
                        ? navigate(`/candidate/report/${session.id}`)
                        : navigate(`/candidate/interview/${session.id}`)
                    }
                  >
                    <div className="flex items-center gap-3">
                      {session.status === "completed" ? (
                        <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-yellow-500 shrink-0" />
                      )}
                      <div>
                        <p className="text-sm font-medium">{session.jobRole}</p>
                        <p className="text-xs text-muted-foreground capitalize">
                          {session.domain} · {session.difficulty ?? "medium"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <ScoreBadge score={session.overallScore} />
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {!statsLoading && (stats?.totalSessions ?? 0) === 0 && (
          <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
            <CardContent className="pt-6 pb-6">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <h3 className="font-semibold text-foreground">Start your first AI interview</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    Practice with our AI interviewer and get instant feedback reports
                  </p>
                </div>
                <Button onClick={() => navigate("/candidate/new-interview")} className="gap-2">
                  <PlusCircle className="w-4 h-4" />
                  Get started
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
}
