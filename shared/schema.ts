import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export interface Email {
  id: string;
  gmailMessageId: string;
  gmailThreadId: string;
  subject: string;
  senderEmail: string;
  senderName: string;
  snippet: string;
  body: string;
  receivedAt: string;
  status: "unread" | "read" | "draft" | "needs_review" | "sent";
  labelId: string | null;
  isFavorite: boolean;
  isSpam: boolean;
  isTrash: boolean;
  gmailDraftId: string | null;
}

export interface Label {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface DashboardStats {
  emailsEntrants: number;
  emailsEntrantsTrend: number;
  emailsTraites: number;
  emailsTraitesTrend: number;
  tempsReponseMoyen: number;
  tempsReponseMoyenTrend: number;
  emailsEnAttente: number;
  emailsEnAttenteTrend: number;
}

export interface WeeklyVolume {
  day: string;
  achats: number;
  autres: number;
  commandes: number;
  remboursements: number;
  support: number;
}

export interface CategoryDistribution {
  name: string;
  value: number;
  color: string;
}

export interface AISummary {
  type: "positive" | "negative" | "neutral";
  title: string;
  description: string;
}

export interface SidebarStats {
  inbox: number;
  favorites: number;
  drafts: number;
  sent: number;
  spam: number;
  trash: number;
}

export const emailSchema = z.object({
  id: z.string(),
  gmailMessageId: z.string(),
  gmailThreadId: z.string(),
  subject: z.string(),
  senderEmail: z.string(),
  senderName: z.string(),
  snippet: z.string(),
  body: z.string(),
  receivedAt: z.string(),
  status: z.enum(["unread", "read", "draft", "needs_review", "sent"]),
  labelId: z.string().nullable(),
  isFavorite: z.boolean(),
  isSpam: z.boolean(),
  isTrash: z.boolean(),
  gmailDraftId: z.string().nullable(),
});

export const labelSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  icon: z.string(),
});

export type InsertEmail = z.infer<typeof emailSchema>;
export type InsertLabel = z.infer<typeof labelSchema>;
