import { useState } from "react";
import Layout from "@/components/Layout";
import { useCreateSession } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Code2, Users, Heart, ChevronRight, ArrowLeft } from "lucide-react";
import type { SessionInputDomain, SessionInputDifficulty } from "@workspace/api-client-react";

const domains: { value: SessionInputDomain; label: string; icon: React.ReactNode; desc: string }[] = [
  {
    value: "technical",
    label: "Technical",
    icon: <Code2 className="w-6 h-6" />,
    desc: "Coding, system design, algorithms",
  },
  {
    value: "behavioral",
    label: "Behavioral",
    icon: <Users className="w-6 h-6" />,
    desc: "Leadership, teamwork, problem-solving stories",
  },
  {
    value: "hr",
    label: "HR / General",
    icon: <Heart className="w-6 h-6" />,
    desc: "Motivation, fit, career goals",
  },
];

const difficulties: { value: SessionInputDifficulty; label: string; color: string }[] = [
  { value: "easy", label: "Easy", color: "bg-green-100 text-green-700 border-green-200" },
  { value: "medium", label: "Medium", color: "bg-yellow-100 text-yellow-700 border-yellow-200" },
  { value: "hard", label: "Hard", color: "bg-red-100 text-red-700 border-red-200" },
];

export default function NewInterview() {
  const [, navigate] = useLocation();
  const [domain, setDomain] = useState<SessionInputDomain>("technical");
  const [difficulty, setDifficulty] = useState<SessionInputDifficulty>("medium");
  const [jobRole, setJobRole] = useState("");

  const { mutate, isPending } = useCreateSession({
    mutation: {
      onSuccess: (session) => {
        navigate(`/candidate/interview/${session.id}`);
      },
    },
  });

  const handleStart = () => {
    if (!jobRole.trim()) return;
    mutate({ data: { domain, difficulty, jobRole: jobRole.trim() } });
  };

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate("/candidate/dashboard")} className="gap-1 -ml-2">
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
        </div>

        <div>
          <h1 className="text-2xl font-bold">Start New Interview</h1>
          <p className="text-muted-foreground mt-1">
            Configure your interview session and practice with our AI interviewer
          </p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Job Role</CardTitle>
            <CardDescription>What position are you interviewing for?</CardDescription>
          </CardHeader>
          <CardContent>
            <Input
              placeholder="e.g. Full Stack Developer, Product Manager..."
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
              className="text-sm"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Interview Type</CardTitle>
            <CardDescription>Choose the type of questions you want to practice</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {domains.map((d) => (
              <button
                key={d.value}
                onClick={() => setDomain(d.value)}
                className={`flex items-center gap-4 p-4 rounded-lg border-2 text-left transition-all ${
                  domain === d.value
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-border/80 hover:bg-accent/50"
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    domain === d.value ? "bg-primary text-white" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {d.icon}
                </div>
                <div>
                  <p className="font-medium text-sm">{d.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{d.desc}</p>
                </div>
                {domain === d.value && (
                  <div className="ml-auto w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                    <ChevronRight className="w-3 h-3 text-white" />
                  </div>
                )}
              </button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Difficulty</CardTitle>
            <CardDescription>Select the challenge level for your interview</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-3">
            {difficulties.map((d) => (
              <button
                key={d.value}
                onClick={() => setDifficulty(d.value)}
                className={`flex-1 py-3 rounded-lg border-2 text-sm font-medium capitalize transition-all ${
                  difficulty === d.value
                    ? `${d.color} border-current`
                    : "border-border text-muted-foreground hover:bg-accent"
                }`}
              >
                {d.label}
              </button>
            ))}
          </CardContent>
        </Card>

        <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-lg border border-border text-sm text-muted-foreground">
          <Badge variant="secondary">Up to 8 questions</Badge>
          <span>The AI will ask relevant questions and evaluate your responses in real-time</span>
        </div>

        <Button
          className="w-full"
          size="lg"
          onClick={handleStart}
          disabled={!jobRole.trim() || isPending}
        >
          {isPending ? "Starting..." : "Start Interview"}
        </Button>
      </div>
    </Layout>
  );
}
