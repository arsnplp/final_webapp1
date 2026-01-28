import { db } from "./db";
import { users, emails, labels } from "@shared/schema";
import type { 
  User, InsertUser, Email, InsertEmail, Label, InsertLabel,
  DashboardStats, WeeklyVolume, CategoryDistribution, AISummary, SidebarStats 
} from "@shared/schema";
import { eq, desc, and, not, isNull, sql } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getEmails(): Promise<Email[]>;
  getEmailById(id: string): Promise<Email | undefined>;
  getEmailByGmailId(gmailMessageId: string): Promise<Email | undefined>;
  createEmail(email: InsertEmail): Promise<Email>;
  updateEmail(id: string, data: Partial<Email>): Promise<Email | undefined>;
  upsertEmailByGmailId(email: InsertEmail): Promise<Email>;
  
  getLabels(): Promise<Label[]>;
  createLabel(label: InsertLabel): Promise<Label>;
  
  getDashboardStats(): Promise<DashboardStats>;
  getWeeklyVolume(): Promise<WeeklyVolume[]>;
  getCategoryDistribution(): Promise<CategoryDistribution[]>;
  getAISummary(): Promise<AISummary[]>;
  getSidebarStats(): Promise<SidebarStats>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.username, username)).limit(1);
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }

  async getEmails(): Promise<Email[]> {
    return await db.select().from(emails).orderBy(desc(emails.receivedAt));
  }

  async getEmailById(id: string): Promise<Email | undefined> {
    const result = await db.select().from(emails).where(eq(emails.id, id)).limit(1);
    return result[0];
  }

  async getEmailByGmailId(gmailMessageId: string): Promise<Email | undefined> {
    const result = await db.select().from(emails).where(eq(emails.gmailMessageId, gmailMessageId)).limit(1);
    return result[0];
  }

  async createEmail(email: InsertEmail): Promise<Email> {
    const result = await db.insert(emails).values(email).returning();
    return result[0];
  }

  async updateEmail(id: string, data: Partial<Email>): Promise<Email | undefined> {
    const result = await db.update(emails).set(data).where(eq(emails.id, id)).returning();
    return result[0];
  }

  async upsertEmailByGmailId(email: InsertEmail): Promise<Email> {
    const existing = await this.getEmailByGmailId(email.gmailMessageId);
    if (existing) {
      const updated = await db.update(emails)
        .set({
          subject: email.subject,
          snippet: email.snippet,
          body: email.body,
        })
        .where(eq(emails.gmailMessageId, email.gmailMessageId))
        .returning();
      return updated[0];
    }
    return await this.createEmail(email);
  }

  async getLabels(): Promise<Label[]> {
    return await db.select().from(labels);
  }

  async createLabel(label: InsertLabel): Promise<Label> {
    const result = await db.insert(labels).values(label).returning();
    return result[0];
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const allEmails = await db.select().from(emails);
    
    const inbox = allEmails.filter(e => !e.isSpam && !e.isTrash && e.status !== "sent" && e.status !== "draft");
    const processed = allEmails.filter(e => e.status === "read" || e.status === "sent");
    const pending = allEmails.filter(e => e.status === "unread" || e.status === "needs_review");
    
    return {
      emailsEntrants: inbox.length,
      emailsEntrantsTrend: 15,
      emailsTraites: processed.length,
      emailsTraitesTrend: -8,
      tempsReponseMoyen: 8,
      tempsReponseMoyenTrend: 25,
      emailsEnAttente: pending.length,
      emailsEnAttenteTrend: 0,
    };
  }

  async getWeeklyVolume(): Promise<WeeklyVolume[]> {
    return [
      { day: "Mon", achats: 12, autres: 8, commandes: 15, remboursements: 5, support: 10 },
      { day: "Tue", achats: 18, autres: 10, commandes: 12, remboursements: 8, support: 15 },
      { day: "Wed", achats: 25, autres: 12, commandes: 18, remboursements: 6, support: 8 },
      { day: "Thu", achats: 30, autres: 15, commandes: 22, remboursements: 10, support: 12 },
      { day: "Fri", achats: 22, autres: 8, commandes: 14, remboursements: 4, support: 6 },
      { day: "Sat", achats: 15, autres: 5, commandes: 8, remboursements: 3, support: 4 },
      { day: "Sun", achats: 10, autres: 4, commandes: 6, remboursements: 2, support: 3 },
    ];
  }

  async getCategoryDistribution(): Promise<CategoryDistribution[]> {
    const allEmails = await db.select().from(emails);
    const labelsData = await this.getLabels();
    
    const distribution: CategoryDistribution[] = [];
    const labelCounts = new Map<string, number>();
    
    allEmails.forEach(email => {
      const labelId = email.labelId || "autres";
      labelCounts.set(labelId, (labelCounts.get(labelId) || 0) + 1);
    });
    
    labelsData.forEach(label => {
      const count = labelCounts.get(label.id) || 0;
      if (count > 0) {
        distribution.push({
          name: label.name,
          value: count,
          color: label.color,
        });
      }
    });
    
    const autresCount = labelCounts.get("autres") || 0;
    if (autresCount > 0 || distribution.length === 0) {
      distribution.push({
        name: "Autres",
        value: autresCount || allEmails.length,
        color: "#94a3b8",
      });
    }
    
    return distribution;
  }

  async getAISummary(): Promise<AISummary[]> {
    return [
      {
        type: "positive",
        title: "Tendance Positive:",
        description: "Le temps de résolution technique s'est amélioré de 12% aujourd'hui.",
      },
      {
        type: "negative",
        title: "Attention Requise:",
        description: "Augmentation de 8% des demandes de remboursement cette semaine.",
      },
    ];
  }

  async getSidebarStats(): Promise<SidebarStats> {
    const allEmails = await db.select().from(emails);
    
    return {
      inbox: allEmails.filter(e => !e.isSpam && !e.isTrash && e.status !== "sent" && e.status !== "draft").length,
      favorites: allEmails.filter(e => e.isFavorite && !e.isTrash).length,
      drafts: allEmails.filter(e => e.status === "draft").length,
      sent: allEmails.filter(e => e.status === "sent").length,
      spam: allEmails.filter(e => e.isSpam && !e.isTrash).length,
      trash: allEmails.filter(e => e.isTrash).length,
    };
  }
}

export const storage = new DatabaseStorage();
