import type { 
  User, InsertUser, Email, Label, DashboardStats, 
  WeeklyVolume, CategoryDistribution, AISummary, SidebarStats 
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getEmails(): Promise<Email[]>;
  getEmailById(id: string): Promise<Email | undefined>;
  
  getLabels(): Promise<Label[]>;
  
  getDashboardStats(): Promise<DashboardStats>;
  getWeeklyVolume(): Promise<WeeklyVolume[]>;
  getCategoryDistribution(): Promise<CategoryDistribution[]>;
  getAISummary(): Promise<AISummary[]>;
  getSidebarStats(): Promise<SidebarStats>;
}

const sampleLabels: Label[] = [
  { id: "1", name: "Achat", color: "#22c55e", icon: "shopping-cart" },
  { id: "2", name: "Remboursement", color: "#f59e0b", icon: "refresh-ccw" },
  { id: "3", name: "N° Commande", color: "#7B3FF2", icon: "hash" },
  { id: "4", name: "Demande Info", color: "#3b82f6", icon: "help-circle" },
];

const sampleEmails: Email[] = [
  {
    id: "1",
    gmailMessageId: "msg1",
    gmailThreadId: "thread1",
    subject: "Demande de remboursement - Commande #45678",
    senderEmail: "client1@example.com",
    senderName: "Marie Dupont",
    snippet: "Bonjour, je souhaite demander un remboursement pour ma commande...",
    body: "Bonjour, je souhaite demander un remboursement pour ma commande #45678. Le produit reçu ne correspond pas à la description.",
    receivedAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
    status: "unread",
    labelId: "2",
    isFavorite: true,
    isSpam: false,
    isTrash: false,
    gmailDraftId: null,
  },
  {
    id: "2",
    gmailMessageId: "msg2",
    gmailThreadId: "thread2",
    subject: "Question sur ma commande en cours",
    senderEmail: "client2@example.com",
    senderName: "Jean Martin",
    snippet: "Pouvez-vous me donner le statut de ma commande #78901?",
    body: "Bonjour, pouvez-vous me donner le statut de ma commande #78901? Cela fait une semaine que je l'attends.",
    receivedAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    status: "read",
    labelId: "3",
    isFavorite: false,
    isSpam: false,
    isTrash: false,
    gmailDraftId: null,
  },
  {
    id: "3",
    gmailMessageId: "msg3",
    gmailThreadId: "thread3",
    subject: "Merci pour votre excellent service!",
    senderEmail: "client3@example.com",
    senderName: "Sophie Bernard",
    snippet: "Je tenais à vous remercier pour la qualité de votre service client...",
    body: "Bonjour, je tenais à vous remercier pour la qualité de votre service client. Ma demande a été traitée très rapidement!",
    receivedAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    status: "read",
    labelId: "4",
    isFavorite: true,
    isSpam: false,
    isTrash: false,
    gmailDraftId: null,
  },
  {
    id: "4",
    gmailMessageId: "msg4",
    gmailThreadId: "thread4",
    subject: "Nouveau achat - Confirmation",
    senderEmail: "client4@example.com",
    senderName: "Pierre Lefebvre",
    snippet: "Je viens de passer une nouvelle commande et j'aimerais confirmer...",
    body: "Bonjour, je viens de passer une nouvelle commande et j'aimerais confirmer les détails de livraison.",
    receivedAt: new Date(Date.now() - 1000 * 60 * 60 * 8).toISOString(),
    status: "unread",
    labelId: "1",
    isFavorite: false,
    isSpam: false,
    isTrash: false,
    gmailDraftId: null,
  },
  {
    id: "5",
    gmailMessageId: "msg5",
    gmailThreadId: "thread5",
    subject: "Problème de connexion au compte",
    senderEmail: "client5@example.com",
    senderName: "Isabelle Moreau",
    snippet: "Je n'arrive pas à me connecter à mon compte depuis hier...",
    body: "Bonjour, je n'arrive pas à me connecter à mon compte depuis hier. Pouvez-vous m'aider?",
    receivedAt: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
    status: "needs_review",
    labelId: "4",
    isFavorite: false,
    isSpam: false,
    isTrash: false,
    gmailDraftId: null,
  },
  {
    id: "6",
    gmailMessageId: "msg6",
    gmailThreadId: "thread6",
    subject: "Brouillon de réponse client",
    senderEmail: "support@leroi.com",
    senderName: "Support",
    snippet: "En réponse à votre demande concernant...",
    body: "Cher client, en réponse à votre demande concernant votre commande...",
    receivedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    status: "draft",
    labelId: null,
    isFavorite: false,
    isSpam: false,
    isTrash: false,
    gmailDraftId: "draft1",
  },
  {
    id: "7",
    gmailMessageId: "msg7",
    gmailThreadId: "thread7",
    subject: "Offre spéciale - 50% de réduction",
    senderEmail: "spam@unknown.com",
    senderName: "Promo Deals",
    snippet: "Gagnez des milliers d'euros maintenant...",
    body: "Félicitations! Vous avez été sélectionné pour une offre exclusive...",
    receivedAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    status: "read",
    labelId: null,
    isFavorite: false,
    isSpam: true,
    isTrash: false,
    gmailDraftId: null,
  },
];

const weeklyVolumeData: WeeklyVolume[] = [
  { day: "Mon", achats: 12, autres: 8, commandes: 15, remboursements: 5, support: 10 },
  { day: "Tue", achats: 18, autres: 10, commandes: 12, remboursements: 8, support: 15 },
  { day: "Wed", achats: 25, autres: 12, commandes: 18, remboursements: 6, support: 8 },
  { day: "Thu", achats: 30, autres: 15, commandes: 22, remboursements: 10, support: 12 },
  { day: "Fri", achats: 22, autres: 8, commandes: 14, remboursements: 4, support: 6 },
  { day: "Sat", achats: 15, autres: 5, commandes: 8, remboursements: 3, support: 4 },
  { day: "Sun", achats: 10, autres: 4, commandes: 6, remboursements: 2, support: 3 },
];

const categoryDistributionData: CategoryDistribution[] = [
  { name: "Achats", value: 35, color: "#22c55e" },
  { name: "Autres", value: 15, color: "#94a3b8" },
  { name: "Commandes", value: 25, color: "#f59e0b" },
  { name: "Remboursements", value: 12, color: "#7B3FF2" },
  { name: "Support", value: 13, color: "#3b82f6" },
];

const aiSummaryData: AISummary[] = [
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

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private emails: Map<string, Email>;
  private labels: Map<string, Label>;

  constructor() {
    this.users = new Map();
    this.emails = new Map();
    this.labels = new Map();
    
    sampleEmails.forEach(email => this.emails.set(email.id, email));
    sampleLabels.forEach(label => this.labels.set(label.id, label));
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async getEmails(): Promise<Email[]> {
    return Array.from(this.emails.values()).sort(
      (a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime()
    );
  }

  async getEmailById(id: string): Promise<Email | undefined> {
    return this.emails.get(id);
  }

  async getLabels(): Promise<Label[]> {
    return Array.from(this.labels.values());
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const emails = Array.from(this.emails.values());
    const inbox = emails.filter(e => !e.isSpam && !e.isTrash && e.status !== "sent" && e.status !== "draft");
    const processed = emails.filter(e => e.status === "read" || e.status === "sent");
    const pending = emails.filter(e => e.status === "unread" || e.status === "needs_review");
    
    return {
      emailsEntrants: 47,
      emailsEntrantsTrend: 15,
      emailsTraites: 23,
      emailsTraitesTrend: -8,
      tempsReponseMoyen: 8,
      tempsReponseMoyenTrend: 25,
      emailsEnAttente: 12,
      emailsEnAttenteTrend: 0,
    };
  }

  async getWeeklyVolume(): Promise<WeeklyVolume[]> {
    return weeklyVolumeData;
  }

  async getCategoryDistribution(): Promise<CategoryDistribution[]> {
    return categoryDistributionData;
  }

  async getAISummary(): Promise<AISummary[]> {
    return aiSummaryData;
  }

  async getSidebarStats(): Promise<SidebarStats> {
    const emails = Array.from(this.emails.values());
    return {
      inbox: emails.filter(e => !e.isSpam && !e.isTrash && e.status !== "sent" && e.status !== "draft").length,
      favorites: emails.filter(e => e.isFavorite && !e.isTrash).length,
      drafts: emails.filter(e => e.status === "draft").length,
      sent: emails.filter(e => e.status === "sent").length,
      spam: emails.filter(e => e.isSpam && !e.isTrash).length,
      trash: emails.filter(e => e.isTrash).length,
    };
  }
}

export const storage = new MemStorage();
