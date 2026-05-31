import { Router, type IRouter } from "express";
import { db, sessionsTable, questionsTable, answersTable, usersTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import {
  CreateSessionBody,
  GetSessionParams,
  CompleteSessionParams,
  ListSessionsQueryParams,
  SubmitAnswerParams,
  SubmitAnswerBody,
  ListSessionQuestionsParams,
  GetNextQuestionParams,
  ListSessionAnswersParams,
  GetReportParams,
  GenerateReportParams,
} from "@workspace/api-zod";
import { authMiddleware, requireRole } from "../middlewares/auth";
import { generateInterviewQuestion, evaluateAnswer, generateFeedbackReport, analyzeDraftAnswer } from "../lib/ai";
import { reportsTable } from "@workspace/db";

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

// List sessions
router.get("/sessions", async (req, res): Promise<void> => {
  const user = (req as any).user;
  const params = ListSessionsQueryParams.safeParse(req.query);
  const query = params.success ? params.data : {};

  let dbSessions;
  if (user.role === "candidate") {
    dbSessions = await db.select().from(sessionsTable)
      .where(eq(sessionsTable.candidateId, user.id))
      .orderBy(desc(sessionsTable.createdAt));
  } else {
    // recruiter/admin: can filter by candidateId
    if (query.candidateId) {
      dbSessions = await db.select().from(sessionsTable)
        .where(eq(sessionsTable.candidateId, query.candidateId))
        .orderBy(desc(sessionsTable.createdAt));
    } else {
      dbSessions = await db.select().from(sessionsTable).orderBy(desc(sessionsTable.createdAt));
    }
  }

  // Get candidate names
  const candidateIds = [...new Set(dbSessions.map((s: any) => s.candidateId))];
  const candidateUsers = candidateIds.length > 0
    ? await db.select().from(usersTable).then(users => users.filter(u => candidateIds.includes(u.id)))
    : [];
  const nameMap = new Map(candidateUsers.map(u => [u.id, u.name]));

  // Get question counts
  const result = await Promise.all(
    dbSessions.map(async (session: any) => {
      const qCount = await db.select().from(questionsTable).where(eq(questionsTable.sessionId, session.id));
      return { ...formatSession(session, nameMap.get(session.candidateId)), questionCount: qCount.length };
    })
  );

  res.json(result);
});

// Create session
router.post("/sessions", async (req, res): Promise<void> => {
  const user = (req as any).user;
  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { domain, jobRole, difficulty } = parsed.data;
  const [session] = await db.insert(sessionsTable)
    .values({ candidateId: user.id, domain, jobRole, difficulty: difficulty ?? "medium", status: "in_progress" })
    .returning();

  res.status(201).json(formatSession(session, user.name));
});

// Get session by id
router.get("/sessions/:id", async (req, res): Promise<void> => {
  const user = (req as any).user;
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id));
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }

  if (user.role === "candidate" && session.candidateId !== user.id) {
    res.status(403).json({ error: "Access denied" }); return;
  }

  const [candidate] = await db.select().from(usersTable).where(eq(usersTable.id, session.candidateId));
  const qCount = await db.select().from(questionsTable).where(eq(questionsTable.sessionId, session.id));

  res.json({ ...formatSession(session, candidate?.name), questionCount: qCount.length });
});

// Complete session
router.post("/sessions/:id/complete", async (req, res): Promise<void> => {
  const user = (req as any).user;
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id));
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }
  if (user.role === "candidate" && session.candidateId !== user.id) {
    res.status(403).json({ error: "Access denied" }); return;
  }

  // Compute overall score from answers
  const answers = await db.select().from(answersTable).where(eq(answersTable.sessionId, id));
  let overallScore: number | undefined = undefined;
  if (answers.length > 0) {
    const scored = answers.filter(a => a.score !== null);
    if (scored.length > 0) {
      overallScore = scored.reduce((sum, a) => sum + (a.score ?? 0), 0) / scored.length;
    }
  }

  const [updated] = await db.update(sessionsTable)
    .set({ status: "completed", completedAt: new Date(), overallScore })
    .where(eq(sessionsTable.id, id))
    .returning();

  const [candidate] = await db.select().from(usersTable).where(eq(usersTable.id, updated.candidateId));
  res.json(formatSession(updated, candidate?.name));
});

// List questions for session
router.get("/sessions/:id/questions", async (req, res): Promise<void> => {
  const user = (req as any).user;
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id));
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }
  if (user.role === "candidate" && session.candidateId !== user.id) {
    res.status(403).json({ error: "Access denied" }); return;
  }

  const questions = await db.select().from(questionsTable)
    .where(eq(questionsTable.sessionId, id))
    .orderBy(questionsTable.orderIndex);

  res.json(questions.map(q => ({ ...q, createdAt: q.createdAt.toISOString() })));
});

// Get next question (AI-generated)
router.post("/sessions/:id/next-question", async (req, res): Promise<void> => {
  const user = (req as any).user;
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id));
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }
  if (user.role === "candidate" && session.candidateId !== user.id) {
    res.status(403).json({ error: "Access denied" }); return;
  }
  if (session.status === "completed") {
    res.status(400).json({ error: "Session is completed" }); return;
  }

  const existingQuestions = await db.select().from(questionsTable)
    .where(eq(questionsTable.sessionId, id))
    .orderBy(questionsTable.orderIndex);

  const maxQuestions = 8;
  if (existingQuestions.length >= maxQuestions) {
    res.status(400).json({ error: "Maximum questions reached" }); return;
  }

  const orderIndex = existingQuestions.length + 1;
  const previousTexts = existingQuestions.map(q => q.text);

  const { text, type } = await generateInterviewQuestion(
    session.domain, session.jobRole, session.difficulty, previousTexts, orderIndex
  );

  const [question] = await db.insert(questionsTable)
    .values({ sessionId: id, text, type: type as any, orderIndex })
    .returning();

  res.json({ ...question, createdAt: question.createdAt.toISOString() });
});

// List answers for session
router.get("/sessions/:id/answers", async (req, res): Promise<void> => {
  const user = (req as any).user;
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id));
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }
  if (user.role === "candidate" && session.candidateId !== user.id) {
    res.status(403).json({ error: "Access denied" }); return;
  }

  const answers = await db.select().from(answersTable)
    .where(eq(answersTable.sessionId, id))
    .orderBy(answersTable.createdAt);

  res.json(answers.map(a => ({ ...a, createdAt: a.createdAt.toISOString() })));
});

// Submit answer (AI-evaluated)
router.post("/sessions/:id/answers", async (req, res): Promise<void> => {
  const user = (req as any).user;
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id));
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }
  if (user.role === "candidate" && session.candidateId !== user.id) {
    res.status(403).json({ error: "Access denied" }); return;
  }

  const parsed = SubmitAnswerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message }); return;
  }
  const { questionId, text } = parsed.data;

  const [question] = await db.select().from(questionsTable).where(eq(questionsTable.id, questionId));
  if (!question) { res.status(404).json({ error: "Question not found" }); return; }

  // Evaluate the answer using AI
  const evaluation = await evaluateAnswer(question.text, text, session.domain, session.jobRole);

  const [answer] = await db.insert(answersTable)
    .values({
      questionId,
      sessionId: id,
      text,
      score: evaluation.score,
      feedback: evaluation.feedback,
      communicationScore: evaluation.communicationScore,
      technicalScore: evaluation.technicalScore,
      relevanceScore: evaluation.relevanceScore,
    })
    .returning();

  res.status(201).json({ ...answer, createdAt: answer.createdAt.toISOString() });
});

// Analyze draft answer in real-time
router.post("/sessions/:id/analyze-draft", async (req, res): Promise<void> => {
  const user = (req as any).user;
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id));
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }
  if (user.role === "candidate" && session.candidateId !== user.id) {
    res.status(403).json({ error: "Access denied" }); return;
  }

  const { questionText, draftText } = req.body as { questionText?: string; draftText?: string };
  if (!questionText || !draftText || draftText.trim().length < 10) {
    res.status(400).json({ error: "questionText and draftText are required (min 10 chars)" }); return;
  }

  const result = await analyzeDraftAnswer(questionText, draftText, session.domain, session.jobRole);
  res.json(result);
});

// Get feedback report
router.get("/sessions/:id/report", async (req, res): Promise<void> => {
  const user = (req as any).user;
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id));
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }
  if (user.role === "candidate" && session.candidateId !== user.id) {
    res.status(403).json({ error: "Access denied" }); return;
  }

  const [report] = await db.select().from(reportsTable).where(eq(reportsTable.sessionId, id));
  if (!report) { res.status(404).json({ error: "Report not found. Generate one first." }); return; }

  res.json({ ...report, createdAt: report.createdAt.toISOString() });
});

// Generate feedback report
router.post("/sessions/:id/report", async (req, res): Promise<void> => {
  const user = (req as any).user;
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id));
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }
  if (user.role === "candidate" && session.candidateId !== user.id) {
    res.status(403).json({ error: "Access denied" }); return;
  }

  const answers = await db.select().from(answersTable).where(eq(answersTable.sessionId, id));
  const questions = await db.select().from(questionsTable).where(eq(questionsTable.sessionId, id));
  const qMap = new Map(questions.map(q => [q.id, q]));

  const enriched = answers.map(a => ({
    question: qMap.get(a.questionId)?.text ?? "Question",
    answer: a.text,
    score: a.score,
    feedback: a.feedback,
  }));

  const reportData = await generateFeedbackReport(session.domain, session.jobRole, enriched);

  // Upsert report
  const existing = await db.select().from(reportsTable).where(eq(reportsTable.sessionId, id));
  let report;
  if (existing.length > 0) {
    [report] = await db.update(reportsTable).set(reportData).where(eq(reportsTable.sessionId, id)).returning();
  } else {
    [report] = await db.insert(reportsTable).values({ sessionId: id, ...reportData }).returning();
  }

  res.status(201).json({ ...report, createdAt: report.createdAt.toISOString() });
});

export default router;
