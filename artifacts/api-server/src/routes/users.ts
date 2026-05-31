import { Router, type IRouter } from "express";
import { db, usersTable, sessionsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { UpdateUserBody, UpdateUserParams, GetUserParams, DeleteUserParams } from "@workspace/api-zod";
import { authMiddleware, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

router.use(authMiddleware);

function parseId(raw: string | string[]): number {
  const s = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(s ?? "0", 10);
}

function formatUser(user: any) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt.toISOString() };
}

// List all users (recruiter/admin)
router.get("/users", requireRole("recruiter", "admin"), async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt));
  res.json(users.map(formatUser));
});

// Get user by id
router.get("/users/:id", async (req, res): Promise<void> => {
  const user = (req as any).user;
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  // Candidates can only see their own profile
  if (user.role === "candidate" && user.id !== id) {
    res.status(403).json({ error: "Access denied" }); return;
  }

  const [found] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!found) { res.status(404).json({ error: "User not found" }); return; }

  res.json(formatUser(found));
});

// Update user (admin only)
router.patch("/users/:id", requireRole("admin"), async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const parsed = UpdateUserBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [updated] = await db.update(usersTable).set(parsed.data).where(eq(usersTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "User not found" }); return; }

  res.json(formatUser(updated));
});

// Delete user (admin only)
router.delete("/users/:id", requireRole("admin"), async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [deleted] = await db.delete(usersTable).where(eq(usersTable.id, id)).returning();
  if (!deleted) { res.status(404).json({ error: "User not found" }); return; }

  res.sendStatus(204);
});

export default router;
