import type { Express } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import { fetchGmailEmails, fetchGmailLabels } from "./gmail";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Sync emails from Gmail to database
  app.post("/api/sync/gmail", async (req, res) => {
    try {
      const gmailEmails = await fetchGmailEmails(50);
      const syncedEmails = [];
      
      for (const email of gmailEmails) {
        const synced = await storage.upsertEmailByGmailId({
          gmailMessageId: email.gmailMessageId,
          gmailThreadId: email.gmailThreadId,
          subject: email.subject,
          senderEmail: email.senderEmail,
          senderName: email.senderName,
          snippet: email.snippet,
          body: email.body,
          receivedAt: new Date(email.receivedAt),
          status: email.labelIds.includes("UNREAD") ? "unread" : "read",
          labelId: null,
          isFavorite: email.labelIds.includes("STARRED"),
          isSpam: email.labelIds.includes("SPAM"),
          isTrash: email.labelIds.includes("TRASH"),
          gmailDraftId: null,
        });
        syncedEmails.push(synced);
      }
      
      res.json({ success: true, count: syncedEmails.length });
    } catch (error: any) {
      console.error("Gmail sync error:", error);
      res.status(500).json({ error: error.message || "Failed to sync Gmail" });
    }
  });

  app.get("/api/emails", async (req, res) => {
    try {
      const emails = await storage.getEmails();
      res.json(emails);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch emails" });
    }
  });

  app.get("/api/emails/:id", async (req, res) => {
    try {
      const email = await storage.getEmailById(req.params.id);
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }
      res.json(email);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch email" });
    }
  });

  app.patch("/api/emails/:id", async (req, res) => {
    try {
      const email = await storage.updateEmail(req.params.id, req.body);
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }
      res.json(email);
    } catch (error) {
      res.status(500).json({ error: "Failed to update email" });
    }
  });

  app.get("/api/labels", async (req, res) => {
    try {
      const labels = await storage.getLabels();
      res.json(labels);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch labels" });
    }
  });

  app.post("/api/labels", async (req, res) => {
    try {
      const label = await storage.createLabel(req.body);
      res.json(label);
    } catch (error) {
      res.status(500).json({ error: "Failed to create label" });
    }
  });

  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch dashboard stats" });
    }
  });

  app.get("/api/dashboard/weekly-volume", async (req, res) => {
    try {
      const volume = await storage.getWeeklyVolume();
      res.json(volume);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch weekly volume" });
    }
  });

  app.get("/api/dashboard/categories", async (req, res) => {
    try {
      const categories = await storage.getCategoryDistribution();
      res.json(categories);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  app.get("/api/dashboard/summary", async (req, res) => {
    try {
      const summary = await storage.getAISummary();
      res.json(summary);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch summary" });
    }
  });

  app.get("/api/sidebar/stats", async (req, res) => {
    try {
      const stats = await storage.getSidebarStats();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch sidebar stats" });
    }
  });

  // Gmail connection status
  app.get("/api/gmail/status", async (req, res) => {
    try {
      await fetchGmailLabels();
      res.json({ connected: true });
    } catch (error: any) {
      res.json({ connected: false, error: error.message });
    }
  });

  return httpServer;
}
