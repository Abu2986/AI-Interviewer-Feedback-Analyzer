import Layout from "@/components/Layout";
import { useAuth } from "@/context/AuthContext";
import { useListSessions } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
  CheckCircle,
  Clock,
  PlusCircle,
  Search,
  ChevronRight,
  ClipboardList,
} from "lucide-react";
import { useState } from "react";

function ScoreChip({ score }: { score?: number | null }) {
  if (score == null) return <Badge variant="secondary" className="text-xs">In Progress</Badge>;
  const cls =
    score >= 80 ? "bg-green-100 text-green-700" :
    score >= 60 ? "bg-yellow-100 text-yellow-700" :
    "bg-red-100 text-red-700";
  return <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${cls}`}>{score.toFixed(0)}%</span>;
}

export default function Sessions() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");

  const { data: sessions, isLoading } = useListSessions({ candidateId: user!.id });

  const filtered = (sessions ?? []).filter(
    (s) =>
      s.jobRole.toLowerCase().includes(search.toLowerCase()) ||
      s.domain.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Layout title="My Sessions">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search sessions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button onClick={() => navigate("/candidate/new-interview")} className="gap-2 ml-auto">
            <PlusCircle className="w-4 h-4" />
            New Interview
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-lg" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center py-16">
              <ClipboardList className="w-12 h-12 text-muted-foreground mb-3" />
              <p className="text-muted-foreground">
                {search ? "No sessions match your search" : "No sessions yet"}
              </p>
              {!search && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => navigate("/candidate/new-interview")}
                >
                  Start your first interview
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {filtered.map((session) => (
              <Card
                key={session.id}
                className="cursor-pointer hover:shadow-sm transition-shadow border-border/70"
                onClick={() =>
                  session.status === "completed"
                    ? navigate(`/candidate/report/${session.id}`)
                    : navigate(`/candidate/interview/${session.id}`)
                }
              >
                <CardContent className="flex items-center gap-4 py-4">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-muted">
                    {session.status === "completed" ? (
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    ) : (
                      <Clock className="w-4 h-4 text-yellow-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{session.jobRole}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge variant="outline" className="text-xs capitalize">
                        {session.domain}
                      </Badge>
                      {session.difficulty && (
                        <span className="text-xs text-muted-foreground capitalize">
                          {session.difficulty}
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {new Date(session.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <ScoreChip score={session.overallScore} />
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
