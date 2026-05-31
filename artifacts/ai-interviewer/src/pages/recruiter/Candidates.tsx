import { useState } from "react";
import Layout from "@/components/Layout";
import { useListUsers, useGetCandidateStats, useListSessions } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Search, ChevronRight, Users, TrendingUp, CheckCircle } from "lucide-react";
import type { User } from "@workspace/api-client-react";

function CandidateDetail({ candidate, onClose }: { candidate: User; onClose: () => void }) {
  const [, navigate] = useLocation();
  const { data: stats, isLoading: statsLoading } = useGetCandidateStats(candidate.id);
  const { data: sessions, isLoading: sessionsLoading } = useListSessions({ candidateId: candidate.id });

  return (
    <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-white font-bold">
            {candidate.name.charAt(0)}
          </div>
          {candidate.name}
        </DialogTitle>
      </DialogHeader>

      <div className="space-y-4 mt-2">
        <p className="text-sm text-muted-foreground">{candidate.email}</p>

        {statsLoading ? (
          <div className="grid grid-cols-3 gap-3">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16" />)}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            <Card>
              <CardContent className="pt-3 pb-3 text-center">
                <p className="text-2xl font-bold">{stats?.totalSessions ?? 0}</p>
                <p className="text-xs text-muted-foreground">Sessions</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-3 pb-3 text-center">
                <p className="text-2xl font-bold">{stats?.completedSessions ?? 0}</p>
                <p className="text-xs text-muted-foreground">Completed</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-3 pb-3 text-center">
                <p className="text-2xl font-bold">
                  {stats?.averageScore ? `${stats.averageScore.toFixed(0)}%` : "—"}
                </p>
                <p className="text-xs text-muted-foreground">Avg Score</p>
              </CardContent>
            </Card>
          </div>
        )}

        {stats?.averageScore != null && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Average Score</span>
              <span>{stats.averageScore.toFixed(0)}%</span>
            </div>
            <Progress value={stats.averageScore} className="h-2" />
          </div>
        )}

        <Separator />

        <div>
          <h4 className="text-sm font-semibold mb-2">Sessions</h4>
          {sessionsLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : !sessions || sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sessions yet</p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-2 p-2 rounded border border-border hover:bg-accent/50 cursor-pointer text-sm"
                  onClick={() => {
                    onClose();
                    if (s.status === "completed") navigate(`/candidate/report/${s.id}`);
                  }}
                >
                  <CheckCircle
                    className={`w-3.5 h-3.5 shrink-0 ${s.status === "completed" ? "text-green-500" : "text-muted-foreground"}`}
                  />
                  <span className="flex-1 truncate">{s.jobRole}</span>
                  <Badge variant="outline" className="text-xs capitalize">{s.domain}</Badge>
                  {s.overallScore != null && (
                    <span className="font-medium">{s.overallScore.toFixed(0)}%</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DialogContent>
  );
}

export default function Candidates() {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<User | null>(null);

  const { data: users, isLoading } = useListUsers();

  const candidates = (users ?? []).filter((u) => u.role === "candidate");
  const filtered = candidates.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Layout title="Candidates">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search candidates..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Badge variant="secondary" className="ml-auto">
            {candidates.length} candidates
          </Badge>
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center py-16">
              <Users className="w-12 h-12 text-muted-foreground mb-3" />
              <p className="text-muted-foreground">
                {search ? "No candidates match your search" : "No candidates yet"}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((candidate) => (
              <Card
                key={candidate.id}
                className="cursor-pointer hover:shadow-md transition-shadow border-border/70"
                onClick={() => setSelected(candidate)}
              >
                <CardContent className="pt-5 pb-5">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0">
                      {candidate.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate">{candidate.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{candidate.email}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Member since {new Date(candidate.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 mt-1" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        {selected && (
          <CandidateDetail candidate={selected} onClose={() => setSelected(null)} />
        )}
      </Dialog>
    </Layout>
  );
}
