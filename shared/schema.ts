import { sql } from "drizzle-orm";
import { pgTable, text, varchar, boolean, timestamp, integer, jsonb, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const appSettings = pgTable("app_settings", {
  key: varchar("key").primaryKey(),
  value: jsonb("value").notNull(),
  description: text("description"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const companyDocuments = pgTable("company_documents", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  title: varchar("title").notNull(),
  content: text("content").notNull(),
  type: varchar("type").notNull(),
  category: varchar("category"),
  isActive: boolean("is_active").default(true),
  fileUrl: text("file_url"),
  version: integer("version").default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const labels = pgTable("labels", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull().unique(),
  description: text("description").notNull(),
  color: varchar("color").default("#3B82F6"),
  icon: varchar("icon").default("tag"),
  isActive: boolean("is_active").default(true),
  emailCount: integer("email_count").default(0),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const emails = pgTable("emails", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  subject: varchar("subject").notNull(),
  bodyPreview: varchar("body_preview"),
  senderEmail: varchar("sender_email").notNull(),
  senderName: varchar("sender_name"),
  gmailMessageId: varchar("gmail_message_id").notNull().unique(),
  gmailThreadId: varchar("gmail_thread_id").notNull(),
  gmailDraftId: varchar("gmail_draft_id"),
  gmailLabels: jsonb("gmail_labels").default([]),
  labelId: uuid("label_id").references(() => labels.id),
  status: varchar("status").default("inbox"),
  hasAttachments: boolean("has_attachments").default(false),
  attachmentCount: integer("attachment_count").default(0),
  receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  isRead: boolean("is_read").default(false),
  isStarred: boolean("is_starred").default(false),
  aiConfidence: varchar("ai_confidence"),
  aiCanRespond: boolean("ai_can_respond"),
  aiReason: text("ai_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  emailId: uuid("email_id").references(() => emails.id),
  type: varchar("type").notNull(),
  title: varchar("title").notNull(),
  message: text("message"),
  isRead: boolean("is_read").default(false),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const oauthTokens = pgTable("oauth_tokens", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  provider: varchar("provider").notNull().default("google"),
  email: varchar("email").notNull(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token"),
  tokenType: varchar("token_type").default("Bearer"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  scope: text("scope"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

// Insert schemas
export const insertAppSettingSchema = createInsertSchema(appSettings);
export const insertCompanyDocumentSchema = createInsertSchema(companyDocuments).omit({ id: true, createdAt: true, updatedAt: true });
export const insertLabelSchema = createInsertSchema(labels).omit({ id: true, createdAt: true, updatedAt: true, emailCount: true, lastUsedAt: true });
export const insertEmailSchema = createInsertSchema(emails).omit({ id: true, createdAt: true, updatedAt: true });
export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, createdAt: true });
export const insertOAuthTokenSchema = createInsertSchema(oauthTokens).omit({ id: true, createdAt: true, updatedAt: true });

// Types
export type AppSetting = typeof appSettings.$inferSelect;
export type InsertAppSetting = z.infer<typeof insertAppSettingSchema>;

export type CompanyDocument = typeof companyDocuments.$inferSelect;
export type InsertCompanyDocument = z.infer<typeof insertCompanyDocumentSchema>;

export type Label = typeof labels.$inferSelect;
export type InsertLabel = z.infer<typeof insertLabelSchema>;

export type Email = typeof emails.$inferSelect;
export type InsertEmail = z.infer<typeof insertEmailSchema>;

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;

export type OAuthToken = typeof oauthTokens.$inferSelect;
export type InsertOAuthToken = z.infer<typeof insertOAuthTokenSchema>;

// Dashboard types (for API responses)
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
  starred: number;
  drafts: number;
  sent: number;
  archived: number;
  needsReview: number;
}
