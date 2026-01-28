import { sql } from "drizzle-orm";
import { pgTable, text, varchar, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const emails = pgTable("emails", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gmailMessageId: text("gmail_message_id").notNull().unique(),
  gmailThreadId: text("gmail_thread_id").notNull(),
  subject: text("subject").notNull().default(""),
  senderEmail: text("sender_email").notNull(),
  senderName: text("sender_name").notNull(),
  snippet: text("snippet").notNull().default(""),
  body: text("body").notNull().default(""),
  receivedAt: timestamp("received_at").notNull().defaultNow(),
  status: text("status").notNull().default("unread"),
  labelId: varchar("label_id"),
  isFavorite: boolean("is_favorite").notNull().default(false),
  isSpam: boolean("is_spam").notNull().default(false),
  isTrash: boolean("is_trash").notNull().default(false),
  gmailDraftId: text("gmail_draft_id"),
});

export const labels = pgTable("labels", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  color: text("color").notNull().default("#7B3FF2"),
  icon: text("icon").notNull().default("hash"),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const insertEmailSchema = createInsertSchema(emails).omit({
  id: true,
});

export const insertLabelSchema = createInsertSchema(labels).omit({
  id: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export type InsertEmail = z.infer<typeof insertEmailSchema>;
export type Email = typeof emails.$inferSelect;

export type InsertLabel = z.infer<typeof insertLabelSchema>;
export type Label = typeof labels.$inferSelect;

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
