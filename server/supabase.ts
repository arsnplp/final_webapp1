import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { eq, desc, isNotNull, gte, and, sql } from "drizzle-orm";
import { pgTable, varchar, text, timestamp, boolean, jsonb, integer, real } from "drizzle-orm/pg-core";
import * as localConfig from "./local-config";

const { Pool } = pg;

const supabaseSchema = {
  emails: pgTable("emails", {
    id: varchar("id").primaryKey(),
    gmailMessageId: varchar("gmail_message_id"),
    gmailThreadId: varchar("gmail_thread_id"),
    gmailDraftId: varchar("gmail_draft_id"),
    subject: varchar("subject"),
    senderEmail: varchar("sender_email"),
    senderName: varchar("sender_name"),
    bodyPreview: varchar("body_preview"),
    receivedAt: timestamp("received_at"),
    processedAt: timestamp("processed_at"),
    sentAt: timestamp("sent_at"),
    status: varchar("status"),
    labelId: varchar("label_id"),
    isRead: boolean("is_read").default(false),
    isStarred: boolean("is_starred").default(false),
    hasAttachments: boolean("has_attachments").default(false),
    attachmentCount: integer("attachment_count").default(0),
    gmailLabels: jsonb("gmail_labels"),
    aiConfidence: varchar("ai_confidence"),
    aiCanRespond: boolean("ai_can_respond"),
    aiReason: text("ai_reason"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  }),
  labels: pgTable("labels", {
    id: varchar("id").primaryKey(),
    name: varchar("name").notNull(),
    description: text("description").notNull(),
    color: varchar("color"),
    icon: varchar("icon"),
    isActive: boolean("is_active").default(true),
    emailCount: integer("email_count").default(0),
    lastUsedAt: timestamp("last_used_at"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  }),
  companyDocuments: pgTable("company_documents", {
    id: varchar("id").primaryKey(),
    title: varchar("title").notNull(),
    content: text("content").notNull(),
    type: varchar("type").notNull(),
    category: varchar("category"),
    isActive: boolean("is_active").default(true),
    fileUrl: text("file_url"),
    version: integer("version").default(1),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  }),
  oauthTokens: pgTable("oauth_tokens", {
    id: varchar("id").primaryKey(),
    provider: varchar("provider").notNull().default("google"),
    email: varchar("email").notNull(),
    accessToken: text("access_token").notNull(),
    refreshToken: text("refresh_token"),
    tokenType: varchar("token_type").default("Bearer"),
    expiresAt: timestamp("expires_at"),
    scope: text("scope"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  }),
  appSettings: pgTable("app_settings", {
    key: varchar("key").primaryKey(),
    value: jsonb("value").notNull(),
    description: text("description"),
    updatedAt: timestamp("updated_at").defaultNow(),
  }),
};

let supabasePool: pg.Pool | null = null;
let supabaseDb: ReturnType<typeof drizzle> | null = null;
let lastConnectionString: string | null = null;
let authErrorCount = 0;
const AUTH_ERROR_THRESHOLD = 5;

// Reset the connection pool - clears all cached connections and forces reconnection
export async function resetSupabaseConnection(): Promise<void> {
  console.log("[supabase] Resetting connection pool...");
  if (supabasePool) {
    try {
      await supabasePool.end();
    } catch (e) {
      // Ignore errors when closing pool
    }
  }
  supabaseDb = null;
  supabasePool = null;
  lastConnectionString = null;
  authErrorCount = 0;
  console.log("[supabase] Connection pool reset complete");
}

export function setStoredSupabaseUrl(url: string | null) {
  if (url) {
    // Auto-encode special characters in password if needed
    const encodedUrl = encodePasswordInUrl(url);
    localConfig.setSupabaseUrl(encodedUrl);
  } else {
    localConfig.deleteSupabaseUrl();
  }
  // Force reconnection with new URL (synchronous reset)
  if (supabasePool) {
    supabasePool.end().catch(() => {});
  }
  supabaseDb = null;
  supabasePool = null;
  lastConnectionString = null;
  authErrorCount = 0;
}

// Encode special characters in the password portion of a database URL
function encodePasswordInUrl(url: string): string {
  try {
    // Try to parse the URL - if it works, the password is already properly encoded
    new URL(url);
    return url;
  } catch {
    // URL parsing failed, likely due to special chars in password
    // Try to manually extract and encode the password
    const match = url.match(/^(postgres(?:ql)?:\/\/)([^:]+):(.+)@(.+)$/);
    if (match) {
      const [, protocol, user, passwordAndRest] = match;
      // Find the @ that separates password from host (last @ in passwordAndRest + host)
      const lastAtIndex = passwordAndRest.lastIndexOf('@');
      if (lastAtIndex === -1) {
        // Simple case: password:host:port/db
        const hostMatch = passwordAndRest.match(/^(.+?)@/);
        if (!hostMatch) {
          // No @ in password, the original match worked
          const password = passwordAndRest.split('@')[0];
          const host = match[4];
          const encodedPassword = encodeURIComponent(password);
          return `${protocol}${user}:${encodedPassword}@${host}`;
        }
      }
    }
    
    // Fallback: try a more robust approach
    // Match: protocol://user:password@host:port/database
    const robustMatch = url.match(/^(postgres(?:ql)?:\/\/)([^:]+):(.*)@([^@]+:\d+\/.*)$/);
    if (robustMatch) {
      const [, protocol, user, password, hostAndDb] = robustMatch;
      const encodedPassword = encodeURIComponent(password);
      return `${protocol}${user}:${encodedPassword}@${hostAndDb}`;
    }
    
    return url; // Return original if we can't parse it
  }
}

export function getStoredSupabaseUrl(): string | null {
  return localConfig.getSupabaseUrl();
}

function parseSupabaseUrl(url: string) {
  // Use URL class for proper parsing (handles query params like ?sslmode=require)
  try {
    const parsed = new URL(url);
    
    if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
      throw new Error("URL must start with postgresql:// or postgres://");
    }
    
    const user = parsed.username;
    const password = parsed.password;
    const host = parsed.hostname;
    const port = parseInt(parsed.port) || 5432;
    // Remove leading slash from pathname, and strip query params
    const database = parsed.pathname.slice(1).split('?')[0];
    
    if (!user || !password || !host || !database) {
      throw new Error("URL must include user, password, host, and database");
    }
    
    return {
      user: decodeURIComponent(user),
      password: decodeURIComponent(password),
      host,
      port,
      database,
    };
  } catch (error: any) {
    if (error.message.includes("Invalid URL")) {
      throw new Error("Invalid Supabase URL format. Expected: postgresql://user:password@host:port/database");
    }
    throw error;
  }
}

function getSupabaseConnection() {
  // Priority: 1. Local config file, 2. Environment variable
  const connectionString = localConfig.getSupabaseUrl();
  if (!connectionString) {
    throw new Error("SUPABASE_DATABASE_URL not configured");
  }
  
  // Reset connection if URL changed
  if (lastConnectionString !== connectionString) {
    if (supabasePool) {
      supabasePool.end().catch(() => {});
    }
    supabaseDb = null;
    supabasePool = null;
    lastConnectionString = connectionString;
  }
  
  if (!supabaseDb) {
    // Parse URL manually to handle special characters in username/password
    const config = parseSupabaseUrl(connectionString);
    
    supabasePool = new Pool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 10000,
    });
    
    supabaseDb = drizzle(supabasePool);
  }
  return supabaseDb;
}

// Check if Supabase is configured
export function isSupabaseConfigured(): boolean {
  return !!localConfig.getSupabaseUrl();
}

// Test connection with a specific URL (used during configuration)
export async function testSupabaseConnectionWithUrl(url: string): Promise<{ connected: boolean; error?: string }> {
  try {
    // Auto-encode special characters in the URL before testing
    const encodedUrl = encodePasswordInUrl(url);
    const config = parseSupabaseUrl(encodedUrl);
    const testPool = new Pool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 10000,
    });
    
    const testDb = drizzle(testPool);
    await testDb.select().from(supabaseSchema.labels).limit(1);
    
    await testPool.end();
    return { connected: true };
  } catch (error: any) {
    return { connected: false, error: error.message };
  }
}

export async function getSupabaseNeedsReviewEmails() {
  try {
    const db = getSupabaseConnection();
    const result = await db
      .select()
      .from(supabaseSchema.emails)
      .where(eq(supabaseSchema.emails.status, "needs_review"))
      .orderBy(desc(supabaseSchema.emails.receivedAt));
    return result;
  } catch (error: any) {
    console.error("Supabase needs_review fetch error:", error.message);
    return [];
  }
}

export async function getSupabaseLabels() {
  try {
    const db = getSupabaseConnection();
    const result = await db
      .select()
      .from(supabaseSchema.labels)
      .orderBy(supabaseSchema.labels.name);
    return result;
  } catch (error: any) {
    console.error("Supabase labels fetch error:", error.message);
    return [];
  }
}

export async function getSupabaseNeedsReviewCount(): Promise<number> {
  try {
    const db = getSupabaseConnection();
    const result = await db
      .select()
      .from(supabaseSchema.emails)
      .where(eq(supabaseSchema.emails.status, "needs_review"));
    return result.length;
  } catch (error: any) {
    console.error("Supabase count error:", error.message);
    return 0;
  }
}

export async function testSupabaseConnection(): Promise<{ connected: boolean; error?: string }> {
  try {
    const db = getSupabaseConnection();
    await db.select().from(supabaseSchema.labels).limit(1);
    return { connected: true };
  } catch (error: any) {
    return { connected: false, error: error.message };
  }
}

// Get all emails from Supabase (for debugging)
export async function getSupabaseEmails() {
  try {
    const db = getSupabaseConnection();
    const emails = await db.select().from(supabaseSchema.emails).limit(20);
    return emails;
  } catch (error: any) {
    console.error("Failed to get Supabase emails:", error.message);
    return [];
  }
}

export async function getEmailLabelMappings(): Promise<Record<string, { labelId: string; labelName: string; labelColor: string }>> {
  try {
    const db = getSupabaseConnection();
    
    // Get all emails (we'll check both labelId and gmailLabels fields)
    const emails = await db
      .select({
        gmailMessageId: supabaseSchema.emails.gmailMessageId,
        labelId: supabaseSchema.emails.labelId,
        gmailLabels: supabaseSchema.emails.gmailLabels,
      })
      .from(supabaseSchema.emails);
    
    // Get all labels
    const labels = await db
      .select()
      .from(supabaseSchema.labels);
    
    // Create label lookup maps - by ID and by name (for workflow compatibility)
    const labelMapById: Record<string, { id: string; name: string; color: string }> = {};
    const labelMapByName: Record<string, { id: string; name: string; color: string }> = {};
    for (const label of labels) {
      const labelInfo = { id: label.id, name: label.name, color: label.color || '#94a3b8' };
      labelMapById[label.id] = labelInfo;
      labelMapByName[label.name.toUpperCase()] = labelInfo;
    }
    
    // Build result: gmailMessageId -> label info
    const result: Record<string, { labelId: string; labelName: string; labelColor: string }> = {};
    for (const email of emails) {
      if (!email.gmailMessageId) continue;
      
      // First try labelId field
      if (email.labelId && labelMapById[email.labelId]) {
        const label = labelMapById[email.labelId];
        result[email.gmailMessageId] = {
          labelId: label.id,
          labelName: label.name,
          labelColor: label.color,
        };
        continue;
      }
      
      // Try gmailLabels field (workflow stores label name here)
      if (email.gmailLabels) {
        let labelName: string | null = null;
        
        // gmailLabels can be a string or array
        if (typeof email.gmailLabels === 'string') {
          labelName = email.gmailLabels.toUpperCase();
        } else if (Array.isArray(email.gmailLabels) && email.gmailLabels.length > 0) {
          // Look for known labels in the array
          for (const gl of email.gmailLabels) {
            const glUpper = String(gl).toUpperCase();
            if (labelMapByName[glUpper]) {
              labelName = glUpper;
              break;
            }
          }
        }
        
        if (labelName && labelMapByName[labelName]) {
          const label = labelMapByName[labelName];
          result[email.gmailMessageId] = {
            labelId: label.id,
            labelName: label.name,
            labelColor: label.color,
          };
        }
      }
    }
    
    return result;
  } catch (error: any) {
    console.error("Email label mappings fetch error:", error.message);
    return {};
  }
}

// Get email counts per label (based on gmailLabels field or labelId)
export async function getLabelEmailCounts(): Promise<Record<string, number>> {
  try {
    const db = getSupabaseConnection();
    
    // Get all emails
    const emails = await db
      .select({
        labelId: supabaseSchema.emails.labelId,
        gmailLabels: supabaseSchema.emails.gmailLabels,
      })
      .from(supabaseSchema.emails);
    
    // Get all labels
    const labels = await db.select().from(supabaseSchema.labels);
    
    // Create label name to ID mapping
    const labelNameToId: Record<string, string> = {};
    for (const label of labels) {
      labelNameToId[label.name.toUpperCase()] = label.id;
    }
    
    // Count emails per label
    const counts: Record<string, number> = {};
    
    for (const email of emails) {
      let labelId: string | null = null;
      
      // First try labelId field
      if (email.labelId) {
        labelId = email.labelId;
      } else if (email.gmailLabels) {
        // Try gmailLabels field
        let labelName: string | null = null;
        if (typeof email.gmailLabels === 'string') {
          labelName = email.gmailLabels.toUpperCase();
        } else if (Array.isArray(email.gmailLabels) && email.gmailLabels.length > 0) {
          for (const gl of email.gmailLabels) {
            const glUpper = String(gl).toUpperCase();
            if (labelNameToId[glUpper]) {
              labelName = glUpper;
              break;
            }
          }
        }
        if (labelName && labelNameToId[labelName]) {
          labelId = labelNameToId[labelName];
        }
      }
      
      if (labelId) {
        counts[labelId] = (counts[labelId] || 0) + 1;
      }
    }
    
    return counts;
  } catch (error: any) {
    console.error("Label email counts fetch error:", error.message);
    return {};
  }
}

// ========== LABELS CRUD ==========

export async function createSupabaseLabel(data: {
  name: string;
  description: string;
  color?: string;
  icon?: string;
}) {
  const db = getSupabaseConnection();
  const id = crypto.randomUUID();
  
  await db.insert(supabaseSchema.labels).values({
    id,
    name: data.name,
    description: data.description,
    color: data.color || '#94a3b8',
    icon: data.icon || 'tag',
    isActive: true,
    emailCount: 0,
  });
  
  return { id, ...data };
}

export async function updateSupabaseLabel(id: string, data: {
  name?: string;
  description?: string;
  color?: string;
  icon?: string;
  isActive?: boolean;
}) {
  const db = getSupabaseConnection();
  
  const updateData: any = { updatedAt: new Date() };
  if (data.name !== undefined) updateData.name = data.name;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.color !== undefined) updateData.color = data.color;
  if (data.icon !== undefined) updateData.icon = data.icon;
  if (data.isActive !== undefined) updateData.isActive = data.isActive;
  
  await db.update(supabaseSchema.labels)
    .set(updateData)
    .where(eq(supabaseSchema.labels.id, id));
  
  return { id, ...data };
}

export async function deleteSupabaseLabel(id: string) {
  const db = getSupabaseConnection();
  await db.delete(supabaseSchema.labels)
    .where(eq(supabaseSchema.labels.id, id));
  return { success: true };
}

// ========== DOCUMENTS CRUD ==========

export async function getSupabaseDocuments() {
  try {
    const db = getSupabaseConnection();
    const result = await db
      .select()
      .from(supabaseSchema.companyDocuments)
      .orderBy(desc(supabaseSchema.companyDocuments.createdAt));
    return result;
  } catch (error: any) {
    console.error("Supabase documents fetch error:", error.message);
    return [];
  }
}

export async function createSupabaseDocument(data: {
  title: string;
  content: string;
  type: string;
  category?: string;
  fileUrl?: string;
}) {
  const db = getSupabaseConnection();
  const id = crypto.randomUUID();
  
  await db.insert(supabaseSchema.companyDocuments).values({
    id,
    title: data.title,
    content: data.content,
    type: data.type,
    category: data.category,
    fileUrl: data.fileUrl,
    isActive: true,
    version: 1,
  });
  
  return { id, ...data };
}

export async function updateSupabaseDocument(id: string, data: {
  title?: string;
  content?: string;
  type?: string;
  category?: string;
  fileUrl?: string;
  isActive?: boolean;
}) {
  const db = getSupabaseConnection();
  
  const updateData: any = { updatedAt: new Date() };
  if (data.title !== undefined) updateData.title = data.title;
  if (data.content !== undefined) updateData.content = data.content;
  if (data.type !== undefined) updateData.type = data.type;
  if (data.category !== undefined) updateData.category = data.category;
  if (data.fileUrl !== undefined) updateData.fileUrl = data.fileUrl;
  if (data.isActive !== undefined) updateData.isActive = data.isActive;
  
  await db.update(supabaseSchema.companyDocuments)
    .set(updateData)
    .where(eq(supabaseSchema.companyDocuments.id, id));
  
  return { id, ...data };
}

export async function deleteSupabaseDocument(id: string) {
  const db = getSupabaseConnection();
  await db.delete(supabaseSchema.companyDocuments)
    .where(eq(supabaseSchema.companyDocuments.id, id));
  return { success: true };
}

// ========== EMAIL STATUS UPDATES ==========

export async function updateEmailStatusByThreadId(threadId: string, status: 'sent' | 'archived', sentAt?: Date) {
  try {
    const db = getSupabaseConnection();
    
    const updateData: any = { 
      status,
      updatedAt: new Date(),
      processedAt: new Date(),
    };
    
    if (sentAt) {
      updateData.sentAt = sentAt;
    }
    
    // Update all emails in this thread that are not already sent/archived
    // This covers needs_review, inbox, and any other pending status
    const result = await db.update(supabaseSchema.emails)
      .set(updateData)
      .where(and(
        eq(supabaseSchema.emails.gmailThreadId, threadId),
        sql`${supabaseSchema.emails.status} NOT IN ('sent', 'archived')`
      ));
    
    console.log(`Updated email status for thread ${threadId} to ${status}`);
    return { success: true, threadId };
  } catch (error: any) {
    console.error("Error updating email status in Supabase:", error.message);
    return { success: false, error: error.message };
  }
}

export async function updateEmailStatusByMessageId(gmailMessageId: string, status: 'sent' | 'archived', sentAt?: Date) {
  try {
    const db = getSupabaseConnection();
    
    const updateData: any = { 
      status,
      updatedAt: new Date(),
      processedAt: new Date(),
    };
    
    if (sentAt) {
      updateData.sentAt = sentAt;
    }
    
    await db.update(supabaseSchema.emails)
      .set(updateData)
      .where(and(
        eq(supabaseSchema.emails.gmailMessageId, gmailMessageId),
        sql`${supabaseSchema.emails.status} NOT IN ('sent', 'archived')`
      ));
    
    console.log(`Updated email status for message ${gmailMessageId} to ${status}`);
    return { success: true, gmailMessageId };
  } catch (error: any) {
    console.error("Error updating email status in Supabase:", error.message);
    return { success: false, error: error.message };
  }
}

// ========== DASHBOARD STATS ==========

export interface DashboardPeriodStats {
  periodStart: Date;
  emailsReceived: number;
  emailsProcessed: number;
  emailsByLabel: Record<string, number>;
  avgResponseTimeMinutes: number;
}

export async function getSupabaseDashboardStats(periodStart: Date): Promise<DashboardPeriodStats> {
  try {
    const db = getSupabaseConnection();
    
    // Get all emails received since period start
    const allEmails = await db
      .select()
      .from(supabaseSchema.emails)
      .where(gte(supabaseSchema.emails.receivedAt, periodStart));
    
    // Get processed emails (those with status sent or archived)
    const processedEmails = allEmails.filter(e => 
      e.status === 'sent' || e.status === 'archived'
    );
    
    // Count emails by label
    const emailsByLabel: Record<string, number> = {};
    const labels = await db.select().from(supabaseSchema.labels);
    const labelMap: Record<string, string> = {};
    for (const label of labels) {
      labelMap[label.id] = label.name;
      emailsByLabel[label.name] = 0;
    }
    
    for (const email of allEmails) {
      if (email.labelId && labelMap[email.labelId]) {
        const labelName = labelMap[email.labelId];
        emailsByLabel[labelName] = (emailsByLabel[labelName] || 0) + 1;
      }
    }
    
    // Calculate average response time (difference between receivedAt and processedAt)
    let totalResponseTime = 0;
    let responsesCount = 0;
    
    for (const email of processedEmails) {
      if (email.receivedAt && email.processedAt) {
        const received = new Date(email.receivedAt).getTime();
        const processed = new Date(email.processedAt).getTime();
        const diffMinutes = (processed - received) / (1000 * 60);
        if (diffMinutes > 0 && diffMinutes < 10080) { // Max 1 week
          totalResponseTime += diffMinutes;
          responsesCount++;
        }
      }
    }
    
    const avgResponseTimeMinutes = responsesCount > 0 
      ? Math.round(totalResponseTime / responsesCount) 
      : 0;
    
    return {
      periodStart,
      emailsReceived: allEmails.length,
      emailsProcessed: processedEmails.length,
      emailsByLabel,
      avgResponseTimeMinutes,
    };
  } catch (error: any) {
    console.error("Supabase dashboard stats error:", error.message);
    return {
      periodStart,
      emailsReceived: 0,
      emailsProcessed: 0,
      emailsByLabel: {},
      avgResponseTimeMinutes: 0,
    };
  }
}

export async function getSupabaseWeeklyVolume(periodStart: Date): Promise<Array<{
  day: string;
  count: number;
  byLabel: Record<string, number>;
}>> {
  try {
    const db = getSupabaseConnection();
    
    // Get all emails since period start
    const allEmails = await db
      .select()
      .from(supabaseSchema.emails)
      .where(gte(supabaseSchema.emails.receivedAt, periodStart));
    
    // Get labels for mapping
    const labels = await db.select().from(supabaseSchema.labels);
    const labelMap: Record<string, string> = {};
    for (const label of labels) {
      labelMap[label.id] = label.name;
    }
    
    // Group by day of week
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weeklyData: Array<{ day: string; count: number; byLabel: Record<string, number> }> = 
      days.map(day => ({ day, count: 0, byLabel: {} }));
    
    for (const email of allEmails) {
      if (email.receivedAt) {
        const dayIndex = new Date(email.receivedAt).getDay();
        weeklyData[dayIndex].count++;
        
        if (email.labelId && labelMap[email.labelId]) {
          const labelName = labelMap[email.labelId];
          weeklyData[dayIndex].byLabel[labelName] = 
            (weeklyData[dayIndex].byLabel[labelName] || 0) + 1;
        }
      }
    }
    
    // Reorder to start from Monday
    const mondayFirst = [...weeklyData.slice(1), weeklyData[0]];
    return mondayFirst;
  } catch (error: any) {
    console.error("Supabase weekly volume error:", error.message);
    return [];
  }
}

export async function getSupabaseCategoryDistribution(periodStart: Date): Promise<Array<{
  name: string;
  value: number;
  color: string;
}>> {
  try {
    const db = getSupabaseConnection();
    
    // Get all emails since period start
    const allEmails = await db
      .select({
        labelId: supabaseSchema.emails.labelId,
        gmailLabels: supabaseSchema.emails.gmailLabels,
      })
      .from(supabaseSchema.emails)
      .where(gte(supabaseSchema.emails.receivedAt, periodStart));
    
    // Get labels
    const labels = await db.select().from(supabaseSchema.labels);
    
    // Create label name to ID mapping and ID to label info mapping
    const labelNameToId: Record<string, string> = {};
    const labelById: Record<string, { name: string; color: string }> = {};
    for (const label of labels) {
      labelNameToId[label.name.toUpperCase()] = label.id;
      labelById[label.id] = { name: label.name, color: label.color || '#94a3b8' };
    }
    
    // Count emails per label (using both labelId and gmailLabels fields)
    const counts: Record<string, number> = {};
    let unlabeledCount = 0;
    
    for (const email of allEmails) {
      let labelId: string | null = null;
      
      // First try labelId field
      if (email.labelId) {
        labelId = email.labelId;
      } else if (email.gmailLabels) {
        // Try gmailLabels field
        let labelName: string | null = null;
        if (typeof email.gmailLabels === 'string') {
          labelName = email.gmailLabels.toUpperCase();
        } else if (Array.isArray(email.gmailLabels) && email.gmailLabels.length > 0) {
          for (const gl of email.gmailLabels) {
            const glUpper = String(gl).toUpperCase();
            if (labelNameToId[glUpper]) {
              labelName = glUpper;
              break;
            }
          }
        }
        if (labelName && labelNameToId[labelName]) {
          labelId = labelNameToId[labelName];
        }
      }
      
      if (labelId && labelById[labelId]) {
        counts[labelId] = (counts[labelId] || 0) + 1;
      } else {
        unlabeledCount++;
      }
    }
    
    // Build raw distribution
    const rawDistribution: Array<{ name: string; count: number; color: string }> = [];
    
    for (const [labelId, count] of Object.entries(counts)) {
      if (labelById[labelId]) {
        rawDistribution.push({
          name: labelById[labelId].name,
          count: count,
          color: labelById[labelId].color,
        });
      }
    }
    
    if (unlabeledCount > 0) {
      rawDistribution.push({
        name: 'Non catégorisé',
        count: unlabeledCount,
        color: '#94a3b8',
      });
    }
    
    // Calculate total
    const total = rawDistribution.reduce((sum, item) => sum + item.count, 0);
    
    if (total === 0) {
      return [];
    }
    
    // Convert to percentages and ensure they sum to 100%
    const rawPercentages = rawDistribution.map(item => ({
      name: item.name,
      rawValue: (item.count / total) * 100,
      value: Math.floor((item.count / total) * 100),
      color: item.color,
    }));
    
    // Sort by raw value descending
    rawPercentages.sort((a, b) => b.rawValue - a.rawValue);
    
    // Distribute remainder to ensure total = 100%
    const currentSum = rawPercentages.reduce((sum, item) => sum + item.value, 0);
    let remainder = 100 - currentSum;
    
    for (let i = 0; i < rawPercentages.length && remainder > 0; i++) {
      rawPercentages[i].value += 1;
      remainder--;
    }
    
    // Return final distribution without raw values
    return rawPercentages.map(({ name, value, color }) => ({ name, value, color }));
  } catch (error: any) {
    console.error("Supabase category distribution error:", error.message);
    return [];
  }
}

// Cleanup old emails (older than 30 days) - keeps labels and documents
export async function cleanupOldEmails(): Promise<{ deleted: number; error?: string }> {
  try {
    const db = getSupabaseConnection();
    
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    // Delete emails older than 30 days based on receivedAt or createdAt
    const result = await db.delete(supabaseSchema.emails)
      .where(
        sql`COALESCE(${supabaseSchema.emails.receivedAt}, ${supabaseSchema.emails.createdAt}) < ${thirtyDaysAgo}`
      )
      .returning({ id: supabaseSchema.emails.id });
    
    const deletedCount = result.length;
    
    if (deletedCount > 0) {
      console.log(`[Cleanup] Deleted ${deletedCount} emails older than 30 days`);
    }
    
    return { deleted: deletedCount };
  } catch (error: any) {
    console.error("Supabase cleanup error:", error.message);
    return { deleted: 0, error: error.message };
  }
}

// OAuth Token Management in Supabase
export async function getSupabaseOAuthToken(provider: string = "google"): Promise<{
  id: string;
  provider: string;
  email: string;
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
  scope: string | null;
} | null> {
  try {
    const db = getSupabaseConnection();
    const tokens = await db.select()
      .from(supabaseSchema.oauthTokens)
      .where(eq(supabaseSchema.oauthTokens.provider, provider))
      .limit(1);
    
    if (tokens.length === 0) return null;
    
    const token = tokens[0];
    return {
      id: token.id,
      provider: token.provider || "google",
      email: token.email,
      accessToken: token.accessToken,
      refreshToken: token.refreshToken,
      expiresAt: token.expiresAt,
      scope: token.scope,
    };
  } catch (error: any) {
    // Silently handle missing table errors - oauth_tokens table may not exist yet
    if (error.message?.includes('relation "oauth_tokens" does not exist')) {
      return null;
    }
    console.error("Supabase OAuth token fetch error:", error.message);
    return null;
  }
}

export async function saveSupabaseOAuthToken(data: {
  provider: string;
  email: string;
  accessToken: string;
  refreshToken?: string | null;
  expiresAt?: Date | null;
  scope?: string | null;
}): Promise<boolean> {
  try {
    const db = getSupabaseConnection();
    
    // Check if token already exists for this provider
    const existing = await db.select({ id: supabaseSchema.oauthTokens.id })
      .from(supabaseSchema.oauthTokens)
      .where(eq(supabaseSchema.oauthTokens.provider, data.provider))
      .limit(1);
    
    const tokenId = existing.length > 0 ? existing[0].id : crypto.randomUUID();
    
    await db.insert(supabaseSchema.oauthTokens)
      .values({
        id: tokenId,
        provider: data.provider,
        email: data.email,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken || null,
        expiresAt: data.expiresAt || null,
        scope: data.scope || null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: supabaseSchema.oauthTokens.id,
        set: {
          email: data.email,
          accessToken: data.accessToken,
          refreshToken: data.refreshToken || null,
          expiresAt: data.expiresAt || null,
          scope: data.scope || null,
          updatedAt: new Date(),
        },
      });
    
    return true;
  } catch (error: any) {
    // Provide helpful error for missing table
    if (error.message?.includes('relation "oauth_tokens" does not exist')) {
      throw new Error('oauth_tokens table does not exist in Supabase. Please create it first.');
    }
    console.error("Supabase OAuth token save error:", error.message);
    return false;
  }
}

export async function deleteSupabaseOAuthToken(provider: string = "google"): Promise<boolean> {
  try {
    const db = getSupabaseConnection();
    await db.delete(supabaseSchema.oauthTokens)
      .where(eq(supabaseSchema.oauthTokens.provider, provider));
    return true;
  } catch (error: any) {
    // Silently handle missing table errors
    if (error.message?.includes('relation "oauth_tokens" does not exist')) {
      return true; // Nothing to delete
    }
    console.error("Supabase OAuth token delete error:", error.message);
    return false;
  }
}

export async function updateSupabaseOAuthToken(provider: string, data: {
  accessToken?: string;
  refreshToken?: string | null;
  expiresAt?: Date | null;
  scope?: string | null;
}): Promise<boolean> {
  try {
    const db = getSupabaseConnection();
    
    const updateData: any = { updatedAt: new Date() };
    if (data.accessToken !== undefined) updateData.accessToken = data.accessToken;
    if (data.refreshToken !== undefined) updateData.refreshToken = data.refreshToken;
    if (data.expiresAt !== undefined) updateData.expiresAt = data.expiresAt;
    if (data.scope !== undefined) updateData.scope = data.scope;
    
    await db.update(supabaseSchema.oauthTokens)
      .set(updateData)
      .where(eq(supabaseSchema.oauthTokens.provider, provider));
    
    return true;
  } catch (error: any) {
    // Silently handle missing table errors
    if (error.message?.includes('relation "oauth_tokens" does not exist')) {
      return false;
    }
    console.error("Supabase OAuth token update error:", error.message);
    return false;
  }
}

// App Settings Management in Supabase
export async function getSupabaseSetting(key: string): Promise<any> {
  try {
    const db = getSupabaseConnection();
    const settings = await db.select()
      .from(supabaseSchema.appSettings)
      .where(eq(supabaseSchema.appSettings.key, key))
      .limit(1);
    
    if (settings.length === 0) return null;
    return settings[0].value;
  } catch (error: any) {
    console.error("Supabase setting fetch error:", error.message);
    return null;
  }
}

export async function setSupabaseSetting(key: string, value: any, description?: string): Promise<boolean> {
  try {
    const db = getSupabaseConnection();
    
    await db.insert(supabaseSchema.appSettings)
      .values({
        key,
        value,
        description: description || null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: supabaseSchema.appSettings.key,
        set: {
          value,
          description: description || null,
          updatedAt: new Date(),
        },
      });
    
    return true;
  } catch (error: any) {
    console.error("Supabase setting save error:", error.message);
    return false;
  }
}

export async function deleteSupabaseSetting(key: string): Promise<boolean> {
  try {
    const db = getSupabaseConnection();
    await db.delete(supabaseSchema.appSettings)
      .where(eq(supabaseSchema.appSettings.key, key));
    return true;
  } catch (error: any) {
    console.error("Supabase setting delete error:", error.message);
    return false;
  }
}
