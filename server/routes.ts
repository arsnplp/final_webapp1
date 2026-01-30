import type { Express } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import { fetchGmailInbox, fetchGmailStarred, fetchGmailDrafts, fetchGmailArchived, fetchGmailSent, fetchGmailLabels, fetchGmailStats, checkGmailConnection } from "./gmail";
import { getAuthUrl, exchangeCodeForTokens, isGoogleConnected, disconnectGoogle, getOAuthConfig, getRedirectUri } from "./oauth";
import { 
  getSupabaseNeedsReviewEmails, 
  getSupabaseLabels, 
  getSupabaseNeedsReviewCount, 
  testSupabaseConnection,
  testSupabaseConnectionWithUrl,
  setStoredSupabaseUrl,
  getStoredSupabaseUrl,
  resetSupabaseConnection,
  getEmailLabelMappings,
  getLabelEmailCounts,
  createSupabaseLabel,
  updateSupabaseLabel,
  deleteSupabaseLabel,
  getSupabaseDocuments,
  createSupabaseDocument,
  updateSupabaseDocument,
  deleteSupabaseDocument,
  getSupabaseDashboardStats,
  getSupabaseWeeklyVolume,
  getSupabaseCategoryDistribution,
  isSupabaseConfigured,
  getSupabaseSetting,
  setSupabaseSetting,
  deleteSupabaseOAuthToken
} from "./supabase";
import * as localConfig from "./local-config";
import OpenAI from "openai";

// Dashboard period management (uses Supabase if connected, else returns current date)
const PERIOD_DAYS = 30;
const PERIOD_SETTING_KEY = "dashboard_period_start";

async function getDashboardPeriodStart(): Promise<Date> {
  try {
    // Only use Supabase if configured
    if (!isSupabaseConfigured()) {
      return new Date();
    }
    
    const value = await getSupabaseSetting(PERIOD_SETTING_KEY);
    if (value) {
      const valueStr = typeof value === 'string' ? value : String(value);
      const periodStart = new Date(valueStr);
      const now = new Date();
      const daysSincePeriodStart = Math.floor((now.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24));
      
      // Auto-reset if period exceeded 30 days
      if (daysSincePeriodStart >= PERIOD_DAYS) {
        const newPeriodStart = new Date();
        await setSupabaseSetting(PERIOD_SETTING_KEY, newPeriodStart.toISOString(), "Dashboard stats period start date");
        return newPeriodStart;
      }
      return periodStart;
    }
    
    // Initialize period if not set
    const newPeriodStart = new Date();
    await setSupabaseSetting(PERIOD_SETTING_KEY, newPeriodStart.toISOString(), "Dashboard stats period start date");
    return newPeriodStart;
  } catch (error) {
    // Return current date as fallback
    return new Date();
  }
}

async function resetDashboardPeriod(): Promise<Date> {
  const newPeriodStart = new Date();
  if (isSupabaseConfigured()) {
    await setSupabaseSetting(PERIOD_SETTING_KEY, newPeriodStart.toISOString(), "Dashboard stats period start date");
  }
  return newPeriodStart;
}

// No initialization needed - Supabase URL is loaded from local config file automatically

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // OAuth routes
  app.get("/api/auth/google", async (req, res) => {
    try {
      const authUrl = await getAuthUrl(req);
      res.json({ authUrl });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to generate auth URL" });
    }
  });

  app.get("/api/auth/google/callback", async (req, res) => {
    try {
      const code = req.query.code as string;
      if (!code) {
        return res.status(400).send("Missing authorization code");
      }
      
      const userInfo = await exchangeCodeForTokens(req, code);
      
      res.send(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Connexion réussie</title>
            <style>
              body { font-family: system-ui, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #f5f5f5; }
              .card { background: white; padding: 2rem; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); text-align: center; max-width: 400px; }
              h1 { color: #7B3FF2; margin-bottom: 0.5rem; }
              p { color: #666; }
              .email { font-weight: bold; color: #333; }
              .btn { display: inline-block; margin-top: 1rem; padding: 0.75rem 1.5rem; background: #7B3FF2; color: white; text-decoration: none; border-radius: 8px; }
              .btn:hover { background: #6a35d4; }
            </style>
          </head>
          <body>
            <div class="card">
              <h1>Connexion réussie!</h1>
              <p>Compte connecté: <span class="email">${userInfo.email}</span></p>
              <p>Vous pouvez fermer cette fenêtre et retourner à l'application.</p>
              <a href="/settings" class="btn">Retour aux paramètres</a>
            </div>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'oauth_success', email: '${userInfo.email}' }, '*');
                setTimeout(() => window.close(), 2000);
              }
            </script>
          </body>
        </html>
      `);
    } catch (error: any) {
      console.error("OAuth callback error:", error);
      res.status(500).send(`
        <!DOCTYPE html>
        <html>
          <head><title>Erreur de connexion</title></head>
          <body style="font-family: system-ui; display: flex; justify-content: center; align-items: center; min-height: 100vh;">
            <div style="text-align: center;">
              <h1 style="color: #dc2626;">Erreur de connexion</h1>
              <p>${error.message || "Une erreur s'est produite"}</p>
              <a href="/settings" style="color: #7B3FF2;">Retour aux paramètres</a>
            </div>
          </body>
        </html>
      `);
    }
  });

  app.get("/api/auth/google/status", async (req, res) => {
    try {
      const status = await isGoogleConnected();
      res.json(status);
    } catch (error: any) {
      res.status(500).json({ connected: false, error: error.message });
    }
  });

  app.post("/api/auth/google/disconnect", async (req, res) => {
    try {
      await disconnectGoogle();
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/auth/google/config", async (req, res) => {
    try {
      const { clientId, clientSecret } = await getOAuthConfig();
      const callbackUrl = getRedirectUri(req);
      res.json({ 
        configured: !!(clientId && clientSecret),
        callbackUrl,
        hasClientId: !!clientId,
        hasClientSecret: !!clientSecret,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/auth/google/config", async (req, res) => {
    try {
      let { clientId, clientSecret } = req.body;
      
      // Clean up the values - remove quotes, whitespace, newlines, URLs, and any garbage characters
      if (clientId) {
        // Remove all whitespace, newlines, quotes, URL prefixes, and trailing slashes
        clientId = String(clientId)
          .replace(/[\r\n\t\s]+/g, '') // Remove all whitespace including newlines
          .replace(/^["']+|["']+$/g, '') // Remove surrounding quotes
          .replace(/^https?:\/\//i, '') // Remove http:// or https:// prefix
          .replace(/\/+$/, ''); // Remove trailing slashes
        
        // Validate Client ID format (should end with .apps.googleusercontent.com)
        if (!clientId.endsWith('.apps.googleusercontent.com')) {
          return res.status(400).json({ 
            error: "Le Client ID doit se terminer par '.apps.googleusercontent.com'. Vérifiez que vous avez copié la bonne valeur." 
          });
        }
        
        // Save to local config file
        localConfig.setGoogleClientId(clientId);
      }
      
      if (clientSecret) {
        // Remove all whitespace, newlines, quotes, and keep only valid characters
        clientSecret = String(clientSecret)
          .replace(/[\r\n\t\s]+/g, '') // Remove all whitespace including newlines
          .replace(/^["']+|["']+$/g, ''); // Remove surrounding quotes
        
        // Validate Client Secret format (should start with GOCSPX- and not contain JSON artifacts)
        if (!clientSecret.startsWith('GOCSPX-')) {
          return res.status(400).json({ 
            error: "Le Client Secret doit commencer par 'GOCSPX-'. Vérifiez que vous avez copié uniquement le secret (pas le fichier JSON)." 
          });
        }
        
        if (clientSecret.includes('redirect_uri') || clientSecret.includes('{') || clientSecret.includes('}')) {
          return res.status(400).json({ 
            error: "Le Client Secret semble contenir du JSON. Copiez uniquement la valeur du secret, pas le fichier JSON entier." 
          });
        }
        
        // Save to local config file
        localConfig.setGoogleClientSecret(clientSecret);
      }
      
      // Clear old OAuth tokens when credentials change - user needs to re-authenticate
      if (clientId || clientSecret) {
        try {
          await deleteSupabaseOAuthToken("google");
          console.log("[oauth] Cleared old Google OAuth tokens after credential update");
        } catch (e) {
          // Ignore errors - tokens might not exist yet
        }
      }
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Sync emails from Gmail to database (for needs_review workflow)
  app.post("/api/sync/gmail", async (req, res) => {
    try {
      const gmailEmails = await fetchGmailInbox(50);
      const syncedEmails = [];
      
      for (const email of gmailEmails) {
        const synced = await storage.upsertEmailByGmailId({
          gmailMessageId: email.gmailMessageId,
          gmailThreadId: email.gmailThreadId,
          subject: email.subject,
          senderEmail: email.senderEmail,
          senderName: email.senderName,
          bodyPreview: email.bodyPreview,
          receivedAt: new Date(email.receivedAt),
          status: "needs_review",
          labelId: null,
          isRead: email.isRead,
          isStarred: email.isStarred,
          gmailLabels: email.gmailLabels,
          gmailDraftId: null,
        });
        syncedEmails.push(synced);
      }
      
      res.json({ success: true, count: syncedEmails.length });
    } catch (error: any) {
      console.error("Gmail sync error:", error);
      
      let message = error.message || "Failed to sync Gmail";
      if (message.includes("Insufficient Permission")) {
        message = "Permissions Gmail insuffisantes. L'intégration actuelle ne permet pas de lire la boîte de réception. Veuillez reconnecter Gmail avec les permissions 'Lire les emails'.";
      }
      
      res.status(500).json({ error: message });
    }
  });

  // Gmail direct read routes (no storage, real-time from Gmail)
  app.get("/api/gmail/inbox", async (req, res) => {
    try {
      const emails = await fetchGmailInbox(50);
      res.json(emails);
    } catch (error: any) {
      console.error("Gmail inbox error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch inbox" });
    }
  });

  app.get("/api/gmail/starred", async (req, res) => {
    try {
      const emails = await fetchGmailStarred(50);
      res.json(emails);
    } catch (error: any) {
      console.error("Gmail starred error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch starred" });
    }
  });

  app.get("/api/gmail/drafts", async (req, res) => {
    try {
      const emails = await fetchGmailDrafts(50);
      res.json(emails);
    } catch (error: any) {
      console.error("Gmail drafts error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch drafts" });
    }
  });

  app.get("/api/gmail/archived", async (req, res) => {
    try {
      const emails = await fetchGmailArchived(50);
      res.json(emails);
    } catch (error: any) {
      console.error("Gmail archived error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch archived" });
    }
  });

  app.get("/api/gmail/sent", async (req, res) => {
    try {
      const emails = await fetchGmailSent(50);
      res.json(emails);
    } catch (error: any) {
      console.error("Gmail sent error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch sent emails" });
    }
  });

  // Get a specific email message
  app.get("/api/gmail/message/:messageId", async (req, res) => {
    try {
      const { fetchGmailMessage } = await import("./gmail.js");
      const email = await fetchGmailMessage(req.params.messageId);
      res.json(email);
    } catch (error: any) {
      console.error("Gmail message error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch message" });
    }
  });

  // Get all messages in a thread (conversation)
  app.get("/api/gmail/thread/:threadId", async (req, res) => {
    try {
      const { fetchGmailThread } = await import("./gmail.js");
      const emails = await fetchGmailThread(req.params.threadId);
      res.json(emails);
    } catch (error: any) {
      console.error("Gmail thread error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch thread" });
    }
  });

  // Get draft for a specific thread
  app.get("/api/gmail/thread/:threadId/draft", async (req, res) => {
    try {
      const { fetchDraftForThread } = await import("./gmail.js");
      const draft = await fetchDraftForThread(req.params.threadId);
      res.json(draft);
    } catch (error: any) {
      console.error("Gmail draft for thread error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch draft" });
    }
  });

  // Create or update a draft
  app.post("/api/gmail/draft", async (req, res) => {
    try {
      const { createOrUpdateDraft } = await import("./gmail.js");
      const { draftId, threadId, to, subject, body, inReplyTo } = req.body;
      
      if (!to || !subject) {
        return res.status(400).json({ error: "Destinataire et sujet requis" });
      }
      
      const draft = await createOrUpdateDraft({ draftId, threadId, to, subject, body, inReplyTo });
      res.json(draft);
    } catch (error: any) {
      console.error("Gmail draft create/update error:", error);
      res.status(500).json({ error: error.message || "Failed to save draft" });
    }
  });

  // Send email via Gmail
  app.post("/api/gmail/send", async (req, res) => {
    try {
      let { to, subject, body, threadId, inReplyTo } = req.body;
      
      if (!to || typeof to !== 'string') {
        return res.status(400).json({ error: "L'adresse du destinataire est requise" });
      }
      
      // Sanitize inputs - convert to strings and remove CRLF to prevent header injection
      to = String(to).trim().replace(/[\r\n]/g, '');
      subject = String(subject || "(Sans objet)").replace(/[\r\n]/g, ' ');
      body = String(body || "");
      
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(to)) {
        return res.status(400).json({ error: "L'adresse email du destinataire est invalide" });
      }
      
      const { sendGmailEmail } = await import('./gmail');
      const result = await sendGmailEmail(to, subject, body, {
        threadId: threadId ? String(threadId) : undefined,
        inReplyTo: inReplyTo ? String(inReplyTo) : undefined,
      });
      
      // Update email status in Supabase to 'sent' after successful send
      try {
        const { updateEmailStatusByThreadId, updateEmailStatusByMessageId } = await import('./supabase');
        
        if (threadId) {
          // Try by threadId first (covers all emails in the thread)
          const updateResult = await updateEmailStatusByThreadId(String(threadId), 'sent', new Date());
          console.log(`Supabase status update by threadId: ${JSON.stringify(updateResult)}`);
        } else if (result.id) {
          // Fallback to messageId if no threadId provided
          const updateResult = await updateEmailStatusByMessageId(String(result.id), 'sent', new Date());
          console.log(`Supabase status update by messageId: ${JSON.stringify(updateResult)}`);
        }
      } catch (supabaseError: any) {
        // Log but don't fail the request - email was sent successfully
        console.error("Failed to update Supabase status:", supabaseError.message);
      }
      
      res.json({ success: true, messageId: result.id });
    } catch (error: any) {
      console.error("Gmail send error:", error);
      res.status(500).json({ error: error.message || "Erreur lors de l'envoi de l'email" });
    }
  });

  // Load sample demo data
  app.post("/api/demo/load", async (req, res) => {
    try {
      const existingEmails = await storage.getEmails();
      if (existingEmails.length > 0) {
        return res.json({ 
          success: true, 
          labels: 0, 
          emails: 0,
          message: "Des données existent déjà" 
        });
      }

      // Create demo labels with descriptions
      const labelData = [
        { name: "Achats", description: "Emails liés aux achats et confirmations", color: "#10b981", icon: "shopping-cart" },
        { name: "Commandes", description: "Questions et suivi de commandes", color: "#3b82f6", icon: "package" },
        { name: "Remboursements", description: "Demandes de remboursement", color: "#f59e0b", icon: "rotate-ccw" },
        { name: "Support", description: "Support technique et aide", color: "#8b5cf6", icon: "headphones" },
        { name: "Autres", description: "Autres demandes", color: "#94a3b8", icon: "tag" },
      ];

      const createdLabels = [];
      for (const label of labelData) {
        const created = await storage.createLabel(label);
        createdLabels.push(created);
      }

      // Create demo emails
      const timestamp = Date.now();
      const demoEmails = [
        {
          gmailMessageId: `demo_${timestamp}_1`,
          gmailThreadId: `thread_demo_1`,
          subject: "Question sur ma commande #12345",
          senderEmail: "marie.dupont@example.com",
          senderName: "Marie Dupont",
          bodyPreview: "Bonjour, je voudrais savoir quand ma commande sera livrée. J'ai passé la commande il y a 5 jours...",
          receivedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
          status: "inbox",
          labelId: createdLabels[1]?.id || null,
          isRead: false,
          isStarred: false,
        },
        {
          gmailMessageId: `demo_${timestamp}_2`,
          gmailThreadId: `thread_demo_2`,
          subject: "Demande de remboursement - Article défectueux",
          senderEmail: "jean.martin@example.com",
          senderName: "Jean Martin",
          bodyPreview: "J'ai reçu un article défectueux et je souhaiterais obtenir un remboursement...",
          receivedAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
          status: "needs_review",
          labelId: createdLabels[2]?.id || null,
          isRead: false,
          isStarred: false,
        },
        {
          gmailMessageId: `demo_${timestamp}_3`,
          gmailThreadId: `thread_demo_3`,
          subject: "Problème de connexion à mon compte",
          senderEmail: "sophie.bernard@example.com",
          senderName: "Sophie Bernard",
          bodyPreview: "Je n'arrive plus à me connecter à mon compte depuis ce matin...",
          receivedAt: new Date(Date.now() - 6 * 60 * 60 * 1000),
          status: "inbox",
          labelId: createdLabels[3]?.id || null,
          isRead: true,
          isStarred: false,
        },
        {
          gmailMessageId: `demo_${timestamp}_4`,
          gmailThreadId: `thread_demo_4`,
          subject: "Confirmation d'achat - Merci !",
          senderEmail: "pierre.leblanc@example.com",
          senderName: "Pierre Leblanc",
          bodyPreview: "Merci pour la livraison rapide ! Je suis très satisfait de mon achat...",
          receivedAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
          status: "archived",
          labelId: createdLabels[0]?.id || null,
          isRead: true,
          isStarred: true,
        },
        {
          gmailMessageId: `demo_${timestamp}_5`,
          gmailThreadId: `thread_demo_5`,
          subject: "Disponibilité produit XYZ-789",
          senderEmail: "camille.moreau@example.com",
          senderName: "Camille Moreau",
          bodyPreview: "Bonjour, le produit XYZ-789 sera-t-il bientôt disponible ?",
          receivedAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
          status: "inbox",
          labelId: createdLabels[4]?.id || null,
          isRead: true,
          isStarred: false,
        },
        {
          gmailMessageId: `demo_${timestamp}_6`,
          gmailThreadId: `thread_demo_6`,
          subject: "Modification de commande urgente",
          senderEmail: "lucas.petit@example.com",
          senderName: "Lucas Petit",
          bodyPreview: "J'ai fait une erreur dans mon adresse de livraison, pouvez-vous modifier...",
          receivedAt: new Date(Date.now() - 1 * 60 * 60 * 1000),
          status: "needs_review",
          labelId: createdLabels[1]?.id || null,
          isRead: false,
          isStarred: true,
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

  // Labels from Supabase
  app.get("/api/labels", async (req, res) => {
    try {
      const labels = await getSupabaseLabels();
      res.json(labels);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch labels" });
    }
  });

  // Get email-label mappings from Supabase (gmailMessageId -> label info)
  app.get("/api/email-label-mappings", async (req, res) => {
    try {
      const mappings = await getEmailLabelMappings();
      res.json(mappings);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch email label mappings" });
    }
  });

  // Get email counts per label
  app.get("/api/labels/email-counts", async (req, res) => {
    try {
      const counts = await getLabelEmailCounts();
      res.json(counts);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch label email counts" });
    }
  });

  // Create label in Supabase (description required)
  app.post("/api/labels", async (req, res) => {
    try {
      const { name, description, color, icon } = req.body;
      if (!name || !description) {
        return res.status(400).json({ error: "Le nom et la description sont obligatoires" });
      }
      const label = await createSupabaseLabel({ name, description, color, icon });
      res.status(201).json(label);
    } catch (error: any) {
      console.error("Create label error:", error);
      res.status(500).json({ error: error.message || "Failed to create label" });
    }
  });

  // Update label in Supabase
  app.patch("/api/labels/:id", async (req, res) => {
    try {
      const label = await updateSupabaseLabel(req.params.id, req.body);
      res.json(label);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to update label" });
    }
  });

  // Delete label from Supabase
  app.delete("/api/labels/:id", async (req, res) => {
    try {
      await deleteSupabaseLabel(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete label" });
    }
  });

  // Dashboard period info
  app.get("/api/dashboard/period", async (req, res) => {
    try {
      const periodStart = await getDashboardPeriodStart();
      const now = new Date();
      const daysRemaining = PERIOD_DAYS - Math.floor((now.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24));
      res.json({ 
        periodStart: periodStart.toISOString(), 
        daysRemaining: Math.max(0, daysRemaining),
        periodDays: PERIOD_DAYS
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to get dashboard period" });
    }
  });

  // Reset dashboard stats
  app.post("/api/dashboard/reset", async (req, res) => {
    try {
      const newPeriodStart = await resetDashboardPeriod();
      res.json({ 
        success: true, 
        periodStart: newPeriodStart.toISOString(),
        message: "Statistiques réinitialisées avec succès"
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to reset dashboard" });
    }
  });

  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const periodStart = await getDashboardPeriodStart();
      const supabaseStats = await getSupabaseDashboardStats(periodStart);
      
      // Get previous period stats for trend calculation (stored or calculated)
      const previousPeriodStart = new Date(periodStart);
      previousPeriodStart.setDate(previousPeriodStart.getDate() - PERIOD_DAYS);
      
      // Calculate trends (difference vs previous period or 0 if first period)
      res.json({
        emailsEntrants: supabaseStats.emailsReceived,
        emailsEntrantsTrend: 0, // Could calculate vs previous period
        emailsTraites: supabaseStats.emailsProcessed,
        emailsTraitesTrend: 0,
        tempsReponseMoyen: supabaseStats.avgResponseTimeMinutes,
        tempsReponseMoyenTrend: 0,
        emailsEnAttente: supabaseStats.emailsReceived - supabaseStats.emailsProcessed,
        emailsEnAttenteTrend: 0,
        periodStart: periodStart.toISOString(),
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch dashboard stats" });
    }
  });

  app.get("/api/dashboard/weekly-volume", async (req, res) => {
    try {
      const periodStart = await getDashboardPeriodStart();
      const weeklyData = await getSupabaseWeeklyVolume(periodStart);
      
      // Transform to expected format with label categories
      const volume = weeklyData.map(day => ({
        day: day.day,
        total: day.count,
        ...day.byLabel
      }));
      
      // If no data, return empty default structure
      if (volume.length === 0) {
        return res.json([
          { day: "Mon", total: 0 },
          { day: "Tue", total: 0 },
          { day: "Wed", total: 0 },
          { day: "Thu", total: 0 },
          { day: "Fri", total: 0 },
          { day: "Sat", total: 0 },
          { day: "Sun", total: 0 },
        ]);
      }
      
      res.json(volume);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch weekly volume" });
    }
  });

  app.get("/api/dashboard/categories", async (req, res) => {
    try {
      const periodStart = await getDashboardPeriodStart();
      const categories = await getSupabaseCategoryDistribution(periodStart);
      res.json(categories);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  app.get("/api/dashboard/summary", async (req, res) => {
    try {
      const periodStart = await getDashboardPeriodStart();
      const stats = await getSupabaseDashboardStats(periodStart);
      
      // Generate dynamic summary based on actual stats
      const summaries = [];
      
      if (stats.emailsProcessed > 0) {
        const processingRate = Math.round((stats.emailsProcessed / Math.max(1, stats.emailsReceived)) * 100);
        if (processingRate >= 80) {
          summaries.push({
            type: "positive",
            title: "Bonne Performance:",
            description: `${processingRate}% des emails ont été traités ce mois-ci.`,
          });
        } else if (processingRate < 50) {
          summaries.push({
            type: "negative",
            title: "Attention Requise:",
            description: `Seulement ${processingRate}% des emails ont été traités. ${stats.emailsReceived - stats.emailsProcessed} emails en attente.`,
          });
        }
      }
      
      if (stats.avgResponseTimeMinutes > 0) {
        if (stats.avgResponseTimeMinutes <= 60) {
          summaries.push({
            type: "positive",
            title: "Temps de Réponse:",
            description: `Temps moyen de réponse: ${stats.avgResponseTimeMinutes} minutes. Excellent!`,
          });
        } else {
          const hours = Math.round(stats.avgResponseTimeMinutes / 60);
          summaries.push({
            type: "negative",
            title: "Temps de Réponse:",
            description: `Temps moyen de réponse: ${hours}h. À améliorer.`,
          });
        }
      }
      
      // Default message if no data
      if (summaries.length === 0) {
        summaries.push({
          type: "positive",
          title: "Nouvelle Période:",
          description: "Les statistiques de cette période viennent de commencer.",
        });
      }
      
      res.json(summaries);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch summary" });
    }
  });

  app.get("/api/sidebar/stats", async (req, res) => {
    try {
      // Try to get real Gmail stats first
      try {
        const gmailStats = await fetchGmailStats();
        // Get needs_review count from Supabase (external workflow)
        const supabaseCount = await getSupabaseNeedsReviewCount();
        gmailStats.needsReview = supabaseCount;
        res.json(gmailStats);
      } catch (gmailError) {
        // Fall back to local database stats if Gmail is not connected
        const stats = await storage.getSidebarStats();
        // Still try to get Supabase count
        try {
          stats.needsReview = await getSupabaseNeedsReviewCount();
        } catch {}
        res.json(stats);
      }
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch sidebar stats" });
    }
  });

  // Needs review emails from Supabase (external workflow data)
  app.get("/api/emails/needs-review", async (req, res) => {
    try {
      const emails = await getSupabaseNeedsReviewEmails();
      res.json(emails);
    } catch (error: any) {
      console.error("Needs review fetch error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch needs_review emails" });
    }
  });

  // Labels from Supabase (external workflow data)
  app.get("/api/supabase/labels", async (req, res) => {
    try {
      const labels = await getSupabaseLabels();
      res.json(labels);
    } catch (error: any) {
      console.error("Supabase labels fetch error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch labels from Supabase" });
    }
  });

  // Emails needs_review from Supabase (external workflow data)
  app.get("/api/supabase/needs-review", async (req, res) => {
    try {
      const { getSupabaseNeedsReviewEmails } = await import("./supabase.js");
      const emails = await getSupabaseNeedsReviewEmails();
      res.json(emails);
    } catch (error: any) {
      console.error("Supabase needs-review fetch error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch needs_review emails from Supabase" });
    }
  });

  app.get("/api/gmail/status", async (req, res) => {
    try {
      await fetchGmailLabels();
      res.json({ connected: true });
    } catch (error: any) {
      res.json({ connected: false, error: error.message });
    }
  });

  // Document routes (Supabase)
  app.get("/api/documents", async (req, res) => {
    try {
      const documents = await getSupabaseDocuments();
      res.json(documents);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch documents" });
    }
  });

  // Create document in Supabase (title and content/description required)
  app.post("/api/documents", async (req, res) => {
    try {
      const { title, content, type, category, fileUrl } = req.body;
      if (!title || !content) {
        return res.status(400).json({ error: "Le titre et la description sont obligatoires" });
      }
      const document = await createSupabaseDocument({ 
        title, 
        content, 
        type: type || 'general',
        category,
        fileUrl
      });
      res.status(201).json(document);
    } catch (error: any) {
      console.error("Create document error:", error);
      res.status(500).json({ error: error.message || "Failed to create document" });
    }
  });

  // Update document in Supabase
  app.patch("/api/documents/:id", async (req, res) => {
    try {
      const document = await updateSupabaseDocument(req.params.id, req.body);
      res.json(document);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to update document" });
    }
  });

  // Delete document from Supabase
  app.delete("/api/documents/:id", async (req, res) => {
    try {
      await deleteSupabaseDocument(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete document" });
    }
  });

  // Supabase URL management (uses local config file for zero-database-dependency)
  
  app.get("/api/supabase/config", async (req, res) => {
    try {
      const storedUrl = getStoredSupabaseUrl();
      const hasStoredUrl = !!storedUrl;
      const hasEnvUrl = !!process.env.SUPABASE_DATABASE_URL;
      
      res.json({
        configured: hasStoredUrl || hasEnvUrl,
        hasStoredUrl,
        hasEnvUrl,
        source: hasStoredUrl ? "file" : hasEnvUrl ? "environment" : "none"
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to get Supabase config" });
    }
  });
  
  app.post("/api/supabase/config", async (req, res) => {
    try {
      const { databaseUrl, databasePassword } = req.body;
      
      if (!databaseUrl || typeof databaseUrl !== 'string' || databaseUrl.trim().length === 0) {
        return res.status(400).json({ error: "L'URL de la base de données est requise" });
      }
      
      if (!databasePassword || typeof databasePassword !== 'string' || databasePassword.trim().length === 0) {
        return res.status(400).json({ error: "Le mot de passe est requis" });
      }
      
      // Basic validation - just check it starts with postgres:// or postgresql://
      const trimmedUrl = databaseUrl.trim();
      const trimmedPassword = databasePassword.trim();
      
      if (!trimmedUrl.startsWith('postgres://') && !trimmedUrl.startsWith('postgresql://')) {
        return res.status(400).json({ 
          error: "L'URL doit commencer par postgresql:// ou postgres://" 
        });
      }
      
      // Replace [YOUR-PASSWORD] or similar placeholders with the actual encoded password
      const encodedPassword = encodeURIComponent(trimmedPassword);
      let finalUrl = trimmedUrl;
      
      // Handle common placeholder patterns
      if (trimmedUrl.includes('[YOUR-PASSWORD]')) {
        finalUrl = trimmedUrl.replace('[YOUR-PASSWORD]', encodedPassword);
      } else if (trimmedUrl.includes('[your-password]')) {
        finalUrl = trimmedUrl.replace('[your-password]', encodedPassword);
      } else if (trimmedUrl.includes('YOUR-PASSWORD')) {
        finalUrl = trimmedUrl.replace('YOUR-PASSWORD', encodedPassword);
      } else {
        // Try to find and replace any password placeholder pattern like :placeholder@
        // Match pattern: ://user:something@host
        const match = trimmedUrl.match(/^(postgres(?:ql)?:\/\/[^:]+:)([^@]*)(@.+)$/);
        if (match) {
          finalUrl = match[1] + encodedPassword + match[3];
        } else {
          return res.status(400).json({ 
            error: "Format d'URL non reconnu. L'URL doit contenir un placeholder de mot de passe comme [YOUR-PASSWORD]" 
          });
        }
      }
      
      // Test the connection with the final URL
      const testResult = await testSupabaseConnectionWithUrl(finalUrl);
      
      if (!testResult.connected) {
        return res.status(400).json({ 
          error: `Connexion échouée: ${testResult.error}` 
        });
      }
      
      // Save the final URL to local config file
      setStoredSupabaseUrl(finalUrl);
      
      // Force reset the connection pool to use the new URL immediately
      await resetSupabaseConnection();
      
      res.json({ success: true, message: "Base de données Supabase connectée avec succès" });
    } catch (error: any) {
      console.error("Supabase config save error:", error);
      res.status(500).json({ error: error.message || "Erreur lors de la sauvegarde" });
    }
  });
  
  app.delete("/api/supabase/config", async (req, res) => {
    try {
      setStoredSupabaseUrl(null);
      await resetSupabaseConnection();
      res.json({ success: true, message: "URL Supabase supprimée" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete Supabase config" });
    }
  });

  // OpenAI API Key management (uses local config file)
  
  app.get("/api/openai/config", async (req, res) => {
    try {
      const storedKey = localConfig.getOpenAIApiKey();
      const hasStoredKey = !!storedKey && !storedKey.includes('env.');
      const hasEnvKey = !!(process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY);
      
      res.json({
        configured: !!storedKey || hasEnvKey,
        hasStoredKey,
        hasEnvKey,
        source: hasStoredKey ? "file" : hasEnvKey ? "environment" : "none"
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to get OpenAI config" });
    }
  });
  
  app.post("/api/openai/config", async (req, res) => {
    try {
      const { apiKey } = req.body;
      
      if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length === 0) {
        return res.status(400).json({ error: "La clé API est requise" });
      }
      
      // Validate the API key format (sk-...)
      if (!apiKey.startsWith('sk-')) {
        return res.status(400).json({ error: "Format de clé API invalide. La clé doit commencer par 'sk-'" });
      }
      
      // Test the API key by making a simple request
      try {
        const testOpenai = new OpenAI({
          apiKey: apiKey.trim(),
        });
        await testOpenai.models.list();
      } catch (testError: any) {
        return res.status(400).json({ 
          error: "Clé API invalide ou non autorisée. Vérifiez votre clé sur platform.openai.com" 
        });
      }
      
      // Save the key to local config file
      localConfig.setOpenAIApiKey(apiKey.trim());
      
      res.json({ success: true, message: "Clé API sauvegardée" });
    } catch (error: any) {
      console.error("OpenAI config save error:", error);
      res.status(500).json({ error: error.message || "Erreur lors de la sauvegarde" });
    }
  });
  
  app.delete("/api/openai/config", async (req, res) => {
    try {
      localConfig.deleteOpenAIApiKey();
      res.json({ success: true, message: "Clé API supprimée" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete OpenAI config" });
    }
  });

  // AI text improvement route (uses local config or OPENAI_API_KEY env var)
  app.post("/api/ai/boost-message", async (req, res) => {
    try {
      const { message } = req.body;
      
      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        return res.status(400).json({ error: "Le message est requis" });
      }
      
      // Get OpenAI API key (localConfig checks env var first, then local config file)
      const apiKey = localConfig.getOpenAIApiKey();
      
      if (!apiKey) {
        return res.status(400).json({ 
          error: "Clé API OpenAI non configurée. Allez dans Paramètres → Intégrations pour l'ajouter." 
        });
      }
      
      const openai = new OpenAI({
        apiKey,
      });
      
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        max_completion_tokens: 1024,
        messages: [
          {
            role: "system",
            content: "Tu es un assistant qui améliore des emails professionnels pour une équipe de support e-commerce. Tu réponds UNIQUEMENT avec le message amélioré, sans commentaire ni explication."
          },
          {
            role: "user",
            content: `Améliore ce message en suivant ces règles :
1. Garde le sens et l'intention du message original
2. Corrige toutes les fautes d'orthographe et de grammaire
3. Améliore la formulation pour un ton professionnel et courtois
4. Ajoute une formule de politesse si manquante (pas de signature)
5. Garde le message concis - ne pas trop rallonger

Message à améliorer :
"""
${message}
"""`
          }
        ]
      });
      
      const improvedText = response.choices[0]?.message?.content?.trim() || message;
      
      res.json({ improved: improvedText });
    } catch (error: any) {
      console.error("AI boost error:", error);
      res.status(500).json({ error: error.message || "Erreur lors de l'amélioration du message" });
    }
  });

  // Integration status routes
  app.get("/api/integrations/status", async (req, res) => {
    try {
      let gmailConnected = false;
      let supabaseStatus: { connected: boolean; error?: string } = { connected: false };
      
      try {
        await fetchGmailLabels();
        gmailConnected = true;
      } catch (e) {}
      
      // Actually test Supabase connection
      supabaseStatus = await testSupabaseConnection();
      
      res.json({
        gmail: { connected: gmailConnected },
        supabase: supabaseStatus
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to check integration status" });
    }
  });

  return httpServer;
}
