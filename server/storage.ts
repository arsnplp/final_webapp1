import { db } from "./db";
import { emails, labels, appSettings, companyDocuments, notifications, oauthTokens } from "@shared/schema";
import type { 
  Email, InsertEmail, Label, InsertLabel,
  AppSetting, InsertAppSetting, CompanyDocument, InsertCompanyDocument,
  Notification, InsertNotification, OAuthToken, InsertOAuthToken,
  DashboardStats, WeeklyVolume, CategoryDistribution, AISummary, SidebarStats 
} from "@shared/schema";
import { eq, desc, and, sql, count } from "drizzle-orm";

export interface IStorage {
  // Emails
  getEmails(): Promise<Email[]>;
  getEmailById(id: string): Promise<Email | undefined>;
  getEmailByGmailId(gmailMessageId: string): Promise<Email | undefined>;
  createEmail(email: InsertEmail): Promise<Email>;
  updateEmail(id: string, data: Partial<Email>): Promise<Email | undefined>;
  upsertEmailByGmailId(email: InsertEmail): Promise<Email>;
  
  // Labels
  getLabels(): Promise<Label[]>;
  getLabelById(id: string): Promise<Label | undefined>;
  createLabel(label: InsertLabel): Promise<Label>;
  updateLabel(id: string, data: Partial<Label>): Promise<Label | undefined>;
  
  // Documents
  getDocuments(): Promise<CompanyDocument[]>;
  getDocumentById(id: string): Promise<CompanyDocument | undefined>;
  createDocument(doc: InsertCompanyDocument): Promise<CompanyDocument>;
  updateDocument(id: string, data: Partial<CompanyDocument>): Promise<CompanyDocument | undefined>;
  deleteDocument(id: string): Promise<boolean>;
  
  // App Settings
  getSetting(key: string): Promise<AppSetting | undefined>;
  setSetting(key: string, value: any, description?: string): Promise<AppSetting>;
  
  // OAuth Tokens
  getOAuthToken(provider: string): Promise<OAuthToken | undefined>;
  saveOAuthToken(token: InsertOAuthToken): Promise<OAuthToken>;
  updateOAuthToken(provider: string, data: Partial<OAuthToken>): Promise<OAuthToken | undefined>;
  deleteOAuthToken(provider: string): Promise<boolean>;
  
  // Dashboard
  getDashboardStats(): Promise<DashboardStats>;
  getWeeklyVolume(): Promise<WeeklyVolume[]>;
  getCategoryDistribution(): Promise<CategoryDistribution[]>;
  getAISummary(): Promise<AISummary[]>;
  getSidebarStats(): Promise<SidebarStats>;
}

export class DatabaseStorage implements IStorage {
  // Email methods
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
    const result = await db.update(emails)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(emails.id, id))
      .returning();
    return result[0];
  }

  async upsertEmailByGmailId(email: InsertEmail): Promise<Email> {
    const existing = await this.getEmailByGmailId(email.gmailMessageId);
    if (existing) {
      const updated = await db.update(emails)
        .set({
          subject: email.subject,
          bodyPreview: email.bodyPreview,
          gmailLabels: email.gmailLabels,
          isRead: email.isRead,
          isStarred: email.isStarred,
          updatedAt: new Date(),
        })
        .where(eq(emails.gmailMessageId, email.gmailMessageId))
        .returning();
      return updated[0];
    }
    return await this.createEmail(email);
  }

  // Label methods
  async getLabels(): Promise<Label[]> {
    return await db.select().from(labels).orderBy(labels.name);
  }

  async getLabelById(id: string): Promise<Label | undefined> {
    const result = await db.select().from(labels).where(eq(labels.id, id)).limit(1);
    return result[0];
  }

  async createLabel(label: InsertLabel): Promise<Label> {
    const result = await db.insert(labels).values(label).returning();
    return result[0];
  }

  async updateLabel(id: string, data: Partial<Label>): Promise<Label | undefined> {
    const result = await db.update(labels)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(labels.id, id))
      .returning();
    return result[0];
  }

  // Document methods
  async getDocuments(): Promise<CompanyDocument[]> {
    return await db.select().from(companyDocuments).orderBy(desc(companyDocuments.createdAt));
  }

  async getDocumentById(id: string): Promise<CompanyDocument | undefined> {
    const result = await db.select().from(companyDocuments).where(eq(companyDocuments.id, id)).limit(1);
    return result[0];
  }

  async createDocument(doc: InsertCompanyDocument): Promise<CompanyDocument> {
    const result = await db.insert(companyDocuments).values(doc).returning();
    return result[0];
  }

  async updateDocument(id: string, data: Partial<CompanyDocument>): Promise<CompanyDocument | undefined> {
    const result = await db.update(companyDocuments)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(companyDocuments.id, id))
      .returning();
    return result[0];
  }

  async deleteDocument(id: string): Promise<boolean> {
    const result = await db.delete(companyDocuments).where(eq(companyDocuments.id, id)).returning();
    return result.length > 0;
  }

  // App Settings methods
  async getSetting(key: string): Promise<AppSetting | undefined> {
    const result = await db.select().from(appSettings).where(eq(appSettings.key, key)).limit(1);
    return result[0];
  }

  async setSetting(key: string, value: any, description?: string): Promise<AppSetting> {
    const existing = await this.getSetting(key);
    if (existing) {
      const result = await db.update(appSettings)
        .set({ value, description, updatedAt: new Date() })
        .where(eq(appSettings.key, key))
        .returning();
      return result[0];
    }
    const result = await db.insert(appSettings).values({ key, value, description }).returning();
    return result[0];
  }

  // Dashboard methods
  async getDashboardStats(): Promise<DashboardStats> {
    const allEmails = await db.select().from(emails);
    
    const inboxEmails = allEmails.filter(e => e.status === "inbox");
    const processedEmails = allEmails.filter(e => e.status === "sent" || e.status === "archived");
    const pendingEmails = allEmails.filter(e => e.status === "needs_review");

    return {
      emailsEntrants: inboxEmails.length,
      emailsEntrantsTrend: 15,
      emailsTraites: processedEmails.length,
      emailsTraitesTrend: -8,
      tempsReponseMoyen: 8,
      tempsReponseMoyenTrend: 25,
      emailsEnAttente: pendingEmails.length,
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
    const allLabels = await this.getLabels();
    const allEmails = await this.getEmails();

    if (allLabels.length === 0) {
      return [{ name: "Autres", value: allEmails.length || 0, color: "#94a3b8" }];
    }

    const distribution = allLabels.map(label => ({
      name: label.name,
      value: allEmails.filter(e => e.labelId === label.id).length,
      color: label.color || "#3B82F6",
    }));

    const unlabeled = allEmails.filter(e => !e.labelId).length;
    if (unlabeled > 0) {
      distribution.push({ name: "Non catégorisé", value: unlabeled, color: "#94a3b8" });
    }

    return distribution.filter(d => d.value > 0);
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
      inbox: allEmails.filter(e => e.status === "inbox").length,
      starred: allEmails.filter(e => e.isStarred).length,
      drafts: allEmails.filter(e => e.status === "draft").length,
      sent: allEmails.filter(e => e.status === "sent").length,
      archived: allEmails.filter(e => e.status === "archived").length,
      needsReview: allEmails.filter(e => e.status === "needs_review").length,
    };
  }

  // OAuth Token methods
  async getOAuthToken(provider: string): Promise<OAuthToken | undefined> {
    const result = await db.select().from(oauthTokens).where(eq(oauthTokens.provider, provider)).limit(1);
    return result[0];
  }

  async saveOAuthToken(token: InsertOAuthToken): Promise<OAuthToken> {
    // Delete existing token for this provider first
    await db.delete(oauthTokens).where(eq(oauthTokens.provider, token.provider || "google"));
    
    const result = await db.insert(oauthTokens).values(token).returning();
    return result[0];
  }

  async updateOAuthToken(provider: string, data: Partial<OAuthToken>): Promise<OAuthToken | undefined> {
    const result = await db.update(oauthTokens)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(oauthTokens.provider, provider))
      .returning();
    return result[0];
  }

  async deleteOAuthToken(provider: string): Promise<boolean> {
    const result = await db.delete(oauthTokens).where(eq(oauthTokens.provider, provider)).returning();
    return result.length > 0;
  }
}

export const storage = new DatabaseStorage();
