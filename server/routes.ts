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
      
      // Provide helpful error messages
      let message = error.message || "Failed to sync Gmail";
      if (message.includes("Insufficient Permission")) {
        message = "Permissions Gmail insuffisantes. L'intégration actuelle ne permet pas de lire la boîte de réception. Veuillez reconnecter Gmail avec les permissions 'Lire les emails'.";
      }
      
      res.status(500).json({ error: message });
    }
  });

  // Load sample demo data
  app.post("/api/demo/load", async (req, res) => {
    try {
      // Check if demo data already exists
      const existingEmails = await storage.getEmails();
      if (existingEmails.length > 0) {
        return res.json({ 
          success: true, 
          labels: 0, 
          emails: 0,
          message: "Des données existent déjà" 
        });
      }

      // Create demo labels
      const labelColors = [
        { name: "Achats", color: "#10b981" },
        { name: "Commandes", color: "#3b82f6" },
        { name: "Remboursements", color: "#f59e0b" },
        { name: "Support", color: "#8b5cf6" },
        { name: "Autres", color: "#94a3b8" },
      ];

      const createdLabels = [];
      for (const labelData of labelColors) {
        const label = await storage.createLabel(labelData);
        createdLabels.push(label);
      }

      // Create demo emails with unique Gmail IDs
      const demoEmails = [
        {
          gmailMessageId: `demo_${Date.now()}_1`,
          gmailThreadId: `thread_demo_1`,
          subject: "Question sur ma commande #12345",
          senderEmail: "marie.dupont@example.com",
          senderName: "Marie Dupont",
          snippet: "Bonjour, je voudrais savoir quand ma commande sera livrée. J'ai passé la commande il y a 5 jours...",
          body: "Bonjour,\n\nJe voudrais savoir quand ma commande sera livrée. J'ai passé la commande il y a 5 jours et je n'ai toujours pas reçu de notification d'expédition.\n\nMerci d'avance,\nMarie Dupont",
          receivedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
          status: "unread" as const,
          labelId: createdLabels[1]?.id || null,
        },
        {
          gmailMessageId: `demo_${Date.now()}_2`,
          gmailThreadId: `thread_demo_2`,
          subject: "Demande de remboursement - Article défectueux",
          senderEmail: "jean.martin@example.com",
          senderName: "Jean Martin",
          snippet: "J'ai reçu un article défectueux et je souhaiterais obtenir un remboursement...",
          body: "Bonjour,\n\nJ'ai reçu un article défectueux (référence ABC123) et je souhaiterais obtenir un remboursement.\n\nPouvez-vous me donner les instructions pour retourner l'article ?\n\nCordialement,\nJean Martin",
          receivedAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
          status: "unread" as const,
          labelId: createdLabels[2]?.id || null,
        },
        {
          gmailMessageId: `demo_${Date.now()}_3`,
          gmailThreadId: `thread_demo_3`,
          subject: "Problème de connexion à mon compte",
          senderEmail: "sophie.bernard@example.com",
          senderName: "Sophie Bernard",
          snippet: "Je n'arrive plus à me connecter à mon compte depuis ce matin...",
          body: "Bonjour,\n\nJe n'arrive plus à me connecter à mon compte depuis ce matin. J'ai essayé de réinitialiser mon mot de passe mais je ne reçois pas l'email.\n\nPouvez-vous m'aider ?\n\nMerci,\nSophie Bernard",
          receivedAt: new Date(Date.now() - 6 * 60 * 60 * 1000),
          status: "read" as const,
          labelId: createdLabels[3]?.id || null,
        },
        {
          gmailMessageId: `demo_${Date.now()}_4`,
          gmailThreadId: `thread_demo_4`,
          subject: "Confirmation d'achat - Merci !",
          senderEmail: "pierre.leblanc@example.com",
          senderName: "Pierre Leblanc",
          snippet: "Merci pour la livraison rapide ! Je suis très satisfait de mon achat...",
          body: "Bonjour,\n\nMerci pour la livraison rapide ! Je suis très satisfait de mon achat. Le produit correspond exactement à la description.\n\nJe reviendrai certainement acheter chez vous !\n\nPierre Leblanc",
          receivedAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
          status: "read" as const,
          labelId: createdLabels[0]?.id || null,
          isFavorite: true,
        },
        {
          gmailMessageId: `demo_${Date.now()}_5`,
          gmailThreadId: `thread_demo_5`,
          subject: "Disponibilité produit XYZ-789",
          senderEmail: "camille.moreau@example.com",
          senderName: "Camille Moreau",
          snippet: "Bonjour, le produit XYZ-789 sera-t-il bientôt disponible ?",
          body: "Bonjour,\n\nJe souhaiterais commander le produit XYZ-789 mais il est actuellement indisponible.\n\nPouvez-vous me dire quand il sera de nouveau en stock ?\n\nMerci,\nCamille Moreau",
          receivedAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
          status: "read" as const,
          labelId: createdLabels[4]?.id || null,
        },
        {
          gmailMessageId: `demo_${Date.now()}_6`,
          gmailThreadId: `thread_demo_6`,
          subject: "Modification de commande urgente",
          senderEmail: "lucas.petit@example.com",
          senderName: "Lucas Petit",
          snippet: "J'ai fait une erreur dans mon adresse de livraison, pouvez-vous modifier...",
          body: "Bonjour,\n\nJ'ai fait une erreur dans mon adresse de livraison pour la commande #54321. Pouvez-vous la modifier avant l'expédition ?\n\nNouvelle adresse: 15 rue des Lilas, 75011 Paris\n\nMerci d'urgence,\nLucas Petit",
          receivedAt: new Date(Date.now() - 1 * 60 * 60 * 1000),
          status: "unread" as const,
          labelId: createdLabels[1]?.id || null,
        },
      ];

      const createdEmails = [];
      for (const emailData of demoEmails) {
        const email = await storage.createEmail(emailData);
        createdEmails.push(email);
      }

      res.json({ 
        success: true, 
        labels: createdLabels.length, 
        emails: createdEmails.length 
      });
    } catch (error: any) {
      console.error("Demo load error:", error);
      res.status(500).json({ error: error.message || "Failed to load demo data" });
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
