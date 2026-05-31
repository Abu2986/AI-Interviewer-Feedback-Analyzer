import { Router, type IRouter } from "express";
import { db, sessionsTable, usersTable, answersTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { authMiddleware, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

router.use(authMiddleware);

function parseId(raw: string | string[]): number {
  const s = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(s ?? "0", 10);
}

function formatSession(session: any, candidateName?: string | null) {
  return {
    id: session.id,
    candidateId: session.candidateId,
    candidateName: candidateName ?? null,
    domain: session.domain,
    jobRole: session.jobRole,
    difficulty: session.difficulty,
    status: session.status,
    overallScore: session.overallScore,
    questionCount: null,
    createdAt: session.createdAt?.toISOString?.() ?? session.createdAt,
    completedAt: session.completedAt?.toISOString?.() ?? session.completedAt ?? null,
  };
}

// Dashboard stats (recruiter/admin)
router.get("/analytics/dashboard", requireRole("recruiter", "admin"), async (_req, res): Promise<void> => {
  const allSessions = await db.select().from(sessionsTable).orderBy(desc(sessionsTable.createdAt));
  const allCandidates = await db.select().from(usersTable).then(u => u.filter(x => x.role === "candidate"));

  const completedSessions = allSessions.filter(s => s.status === "completed");
  const scoredSessions = completedSessions.filter(s => s.overallScore !== null);
  const averageScore = scoredSessions.length > 0
    ? scoredSessions.reduce((sum, s) => sum + (s.overallScore ?? 0), 0) / scoredSessions.length
    : 0;

  // Score distribution
  const ranges = ["0-20", "21-40", "41-60", "61-80", "81-100"];
  const scoreDistribution = ranges.map(range => {
    const [min, max] = range.split("-").map(Number);
    const count = scoredSessions.filter(s => {
      const score = s.overallScore ?? 0;
      return score >= (min ?? 0) && score <= (max ?? 100);
    }).length;
    return { range, count };
  });

  // Domain breakdown
  const domains = ["technical", "hr", "behavioral"];
  const domainBreakdown = domains.map(domain => {
    const domainSessions = completedSessions.filter(s => s.domain === domain);
    const scored = domainSessions.filter(s => s.overallScore !== null);
    const avgScore = scored.length > 0
      ? scored.reduce((sum, s) => sum + (s.overallScore ?? 0), 0) / scored.length
      : 0;
    return { domain, count: domainSessions.length, averageScore: Math.round(avgScore * 10) / 10 };
  });

  // Recent sessions with candidate names
  const recentSessions = allSessions.slice(0, 10);
  const candidateIds = [...new Set(recentSessions.map(s => s.candidateId))];
  const candidateUsers = await db.select().from(usersTable)
    .then(u => u.filter(x => candidateIds.includes(x.id)));
  const nameMap = new Map(candidateUsers.map(u => [u.id, u.name]));

  res.json({
    totalCandidates: allCandidates.length,
    totalSessions: allSessions.length,
    completedSessions: completedSessions.length,
    averageScore: Math.round(averageScore * 10) / 10,
    recentSessions: recentSessions.map(s => formatSession(s, nameMap.get(s.candidateId))),
    scoreDistribution,
    domainBreakdown,
  });
});

// Candidate stats
router.get("/analytics/candidate/:id", requireRole("recruiter", "admin"), async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [candidate] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!candidate) { res.status(404).json({ error: "Candidate not found" }); return; }

  const sessions = await db.select().from(sessionsTable)
    .where(eq(sessionsTable.candidateId, id))
    .orderBy(desc(sessionsTable.createdAt));

  const completed = sessions.filter(s => s.status === "completed");
  const scored = completed.filter(s => s.overallScore !== null);
  const averageScore = scored.length > 0
    ? scored.reduce((sum, s) => sum + (s.overallScore ?? 0), 0) / scored.length
    : 0;
  const bestScore = scored.length > 0
    ? Math.max(...scored.map(s => s.overallScore ?? 0))
    : 0;

  res.json({
    candidateId: id,
    totalSessions: sessions.length,
    completedSessions: completed.length,
    averageScore: Math.round(averageScore * 10) / 10,
    bestScore: Math.round(bestScore * 10) / 10,
    sessions: sessions.map(s => formatSession(s, candidate.name)),
  });
});

export default router;
