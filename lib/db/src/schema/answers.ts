import { pgTable, serial, integer, text, timestamp, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const answersTable = pgTable("answers", {
  id: serial("id").primaryKey(),
  questionId: integer("question_id").notNull(),
  sessionId: integer("session_id").notNull(),
  text: text("text").notNull(),
  score: real("score"),
  feedback: text("feedback"),
  communicationScore: real("communication_score"),
  technicalScore: real("technical_score"),
  relevanceScore: real("relevance_score"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAnswerSchema = createInsertSchema(answersTable).omit({ id: true, createdAt: true, score: true, feedback: true, communicationScore: true, technicalScore: true, relevanceScore: true });
export type InsertAnswer = z.infer<typeof insertAnswerSchema>;
export type Answer = typeof answersTable.$inferSelect;
