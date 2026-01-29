import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { eq, desc } from "drizzle-orm";
import { pgTable, varchar, text, timestamp, boolean, jsonb, integer, real } from "drizzle-orm/pg-core";

const { Pool } = pg;

const supabaseSchema = {
  emails: pgTable("emails", {
    id: varchar("id").primaryKey(),
    gmailMessageId: varchar("gmail_message_id"),
    gmailThreadId: varchar("gmail_thread_id"),
    subject: varchar("subject"),
    senderEmail: varchar("sender_email"),
    senderName: varchar("sender_name"),
    bodyPreview: text("body_preview"),
    body: text("body"),
    receivedAt: timestamp("received_at"),
    status: varchar("status"),
    labelId: varchar("label_id"),
    isRead: boolean("is_read").default(false),
    isStarred: boolean("is_starred").default(false),
    gmailLabels: jsonb("gmail_labels"),
    aiConfidence: real("ai_confidence"),
    aiCanRespond: boolean("ai_can_respond"),
    aiReason: text("ai_reason"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  }),
  labels: pgTable("labels", {
    id: varchar("id").primaryKey(),
    name: varchar("name").notNull(),
    description: text("description"),
    color: varchar("color"),
    icon: varchar("icon"),
    isActive: boolean("is_active").default(true),
    emailCount: integer("email_count").default(0),
    lastUsedAt: timestamp("last_used_at"),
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
