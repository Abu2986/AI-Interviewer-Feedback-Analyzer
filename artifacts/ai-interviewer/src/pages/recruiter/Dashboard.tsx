import Layout from "@/components/Layout";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  Users,
  ClipboardList,
  CheckCircle,
  TrendingUp,
  ChevronRight,
  Clock,
} from "lucide-react";

const DOMAIN_COLORS: Record<string, string> = {
  technical: "#14b8a6",
  behavioral: "#8b5cf6",
  hr: "#f59e0b",
};

const PIE_COLORS = ["#14b8a6", "#3b82f6", "#8b5cf6", "#f59e0b", "#ef4444"];

function StatCard({
  label,
  value,
  icon: Icon,
  iconColor,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
}) {
  return (
    <Card>
      <CardContent className="pt-6 pb-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-3xl font-bold mt-1">{value}</p>
          </div>
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${iconColor}`}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function RecruiterDashboard() {
  const [, navigate] = useLocation();
  const { data: stats, isLoading } = useGetDashboardStats();

  return (
    <Layout title="Recruiter Dashboard">
      <div className="space-y-6">
        {isLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i}><CardContent className="pt-6"><Skeleton className="h-16 w-full" /></CardContent></Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Total Candidates"
              value={stats?.totalCandidates ?? 0}
              icon={Users}
              iconColor="bg-blue-100 text-blue-600"
            />
            <StatCard
              label="Total Sessions"
              value={stats?.totalSessions ?? 0}
              icon={ClipboardList}
              iconColor="bg-purple-100 text-purple-600"
            />
            <StatCard
              label="Completed"
              value={stats?.completedSessions ?? 0}
              icon={CheckCircle}
              iconColor="bg-green-100 text-green-600"
            />
            <StatCard
              label="Avg. Score"
              value={stats?.averageScore ? `${stats.averageScore.toFixed(0)}%` : "—"}
              icon={TrendingUp}
              iconColor="bg-orange-100 text-orange-600"
            />
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Score Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-48 w-full" />
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={stats?.scoreDistribution ?? []} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Domain Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-48 w-full" />
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={stats?.domainBreakdown ?? []}
                      dataKey="count"
                      nameKey="domain"
                      cx="50%"
                      cy="50%"
                      outerRadius={70}
                      label={({ domain, percent }) =>
                        `${domain} ${((percent ?? 0) * 100).toFixed(0)}%`
                      }
                      labelLine={false}
                    >
                      {(stats?.domainBreakdown ?? []).map((entry, i) => (
                        <Cell
                          key={entry.domain}
                          fill={DOMAIN_COLORS[entry.domain] ?? PIE_COLORS[i % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value, name) => [value, String(name)]} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Recent Sessions</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/recruiter/candidates")}
              className="text-primary gap-1"
            >
              View candidates <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-lg" />
                ))}
              </div>
            ) : (stats?.recentSessions ?? []).length === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-8">No sessions yet</p>
            ) : (
              <div className="space-y-2">
                {(stats?.recentSessions ?? []).map((session) => {
                  const score = session.overallScore;
                  const scoreColor =
                    score == null ? "text-muted-foreground" :
                    score >= 80 ? "text-green-600" :
                    score >= 60 ? "text-yellow-600" : "text-red-500";
                  return (
                    <div
                      key={session.id}
                      className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-accent/50 cursor-pointer transition-colors"
                      onClick={() => navigate(`/candidate/report/${session.id}`)}
                    >
                      {session.status === "completed" ? (
                        <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-yellow-500 shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{session.jobRole}</p>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs capitalize">
                            {session.domain}
                          </Badge>
                          {session.candidateName && (
                            <span className="text-xs text-muted-foreground">{session.candidateName}</span>
                          )}
                        </div>
                      </div>
                      <span className={`text-sm font-semibold ${scoreColor}`}>
                        {score != null ? `${score.toFixed(0)}%` : "—"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
