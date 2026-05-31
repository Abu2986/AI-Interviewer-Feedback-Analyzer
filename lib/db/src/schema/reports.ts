import { pgTable, serial, integer, text, timestamp, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const reportsTable = pgTable("feedback_reports", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().unique(),
  overallScore: real("overall_score").notNull(),
  communicationScore: real("communication_score").notNull(),
  technicalScore: real("technical_score").notNull(),
  confidenceScore: real("confidence_score").notNull(),
  relevanceScore: real("relevance_score").notNull(),
  strengths: text("strengths").notNull(),
  weaknesses: text("weaknesses").notNull(),
  recommendations: text("recommendations").notNull(),
  summary: text("summary").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertReportSchema = createInsertSchema(reportsTable).omit({ id: true, createdAt: true });
export type InsertReport = z.infer<typeof insertReportSchema>;
export type Report = typeof reportsTable.$inferSelect;
