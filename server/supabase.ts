import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { eq, desc, isNotNull } from "drizzle-orm";
import { pgTable, varchar, text, timestamp, boolean, jsonb, integer, real } from "drizzle-orm/pg-core";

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
};

let supabasePool: pg.Pool | null = null;
let supabaseDb: ReturnType<typeof drizzle> | null = null;
let lastConnectionString: string | null = null;

function parseSupabaseUrl(url: string) {
  // Parse: postgresql://user:password@host:port/database
  const match = url.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)/);
  if (!match) {
    throw new Error("Invalid Supabase URL format");
  }
  return {
    user: decodeURIComponent(match[1]),
    password: decodeURIComponent(match[2]),
    host: match[3],
    port: parseInt(match[4]),
    database: match[5],
  };
}

function getSupabaseConnection() {
  const connectionString = process.env.SUPABASE_DATABASE_URL;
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

export async function getEmailLabelMappings(): Promise<Record<string, { labelId: string; labelName: string; labelColor: string }>> {
  try {
    const db = getSupabaseConnection();
    
    // Get all emails that have a labelId assigned
    const emails = await db
      .select({
        gmailMessageId: supabaseSchema.emails.gmailMessageId,
        labelId: supabaseSchema.emails.labelId,
      })
      .from(supabaseSchema.emails)
      .where(isNotNull(supabaseSchema.emails.labelId));
    
    // Get all labels
    const labels = await db
      .select()
      .from(supabaseSchema.labels);
    
    // Create label lookup map
    const labelMap: Record<string, { name: string; color: string }> = {};
    for (const label of labels) {
      labelMap[label.id] = { name: label.name, color: label.color || '#94a3b8' };
    }
    
    // Build result: gmailMessageId -> label info
    const result: Record<string, { labelId: string; labelName: string; labelColor: string }> = {};
    for (const email of emails) {
      if (email.gmailMessageId && email.labelId && labelMap[email.labelId]) {
        result[email.gmailMessageId] = {
          labelId: email.labelId,
          labelName: labelMap[email.labelId].name,
          labelColor: labelMap[email.labelId].color,
        };
      }
    }
    
    return result;
  } catch (error: any) {
    console.error("Email label mappings fetch error:", error.message);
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
