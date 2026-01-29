import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Star, Reply, Send, Save, ChevronDown, ChevronUp, Mail, Sparkles } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { fr } from "date-fns/locale";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import DOMPurify from "dompurify";

interface ThreadMessage {
  id: string;
  gmailMessageId: string;
  gmailThreadId: string;
  subject: string;
  senderEmail: string;
  senderName: string;
  bodyPreview: string;
  body: string;
  receivedAt: string;
  isRead: boolean;
  isStarred: boolean;
  gmailLabels: string[];
  to?: string;
  isSent?: boolean;
}

interface Draft {
  draftId: string;
  messageId: string;
  threadId: string;
  subject: string;
  to: string;
  body: string;
  snippet: string;
}

function MessageSkeleton() {
  return (
    <Card className="border border-border/50 bg-card/80">
      <CardContent className="p-6">
        <div className="flex items-center gap-4 mb-4">
          <Skeleton className="w-12 h-12 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-60" />
          </div>
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-32 w-full" />
      </CardContent>
    </Card>
  );
}

function MessageItem({ message, isExpanded, onToggle }: { message: ThreadMessage; isExpanded: boolean; onToggle: () => void }) {
  const initials = message.senderName
    .split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const isSentByMe = message.isSent || message.gmailLabels?.includes("SENT");

  return (
    <Card 
      className={`border border-border/50 bg-card/80 ${isSentByMe ? "bg-primary/5" : ""}`}
      data-testid={`message-${message.id}`}
    >
      <CardContent className="p-4">
        <div 
          className="flex items-center gap-4 cursor-pointer"
          onClick={onToggle}
          data-testid={`message-header-${message.id}`}
        >
          <Avatar className="h-10 w-10 shrink-0">
            <AvatarFallback className={`text-sm font-medium ${isSentByMe ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"}`}>
              {isSentByMe ? "Moi" : initials}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-foreground" data-testid={`sender-${message.id}`}>
                {isSentByMe ? "Moi" : message.senderName}
              </span>
              {isSentByMe && (
                <Badge variant="outline" className="text-xs border-primary text-primary">
                  Envoyé
                </Badge>
              )}
            </div>
            {!isExpanded && (
              <p className="text-sm text-muted-foreground truncate">{message.bodyPreview}</p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-muted-foreground" data-testid={`date-${message.id}`}>
              {format(new Date(message.receivedAt), "d MMM yyyy HH:mm", { locale: fr })}
            </span>
            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
        </div>

        {isExpanded && (
          <div className="mt-4 pt-4 border-t border-border/50">
            <div className="text-sm text-muted-foreground mb-2">
              {isSentByMe ? `À: ${message.to}` : `De: ${message.senderEmail}`}
            </div>
            <div 
              className="prose prose-sm max-w-none dark:prose-invert whitespace-pre-wrap"
              data-testid={`body-${message.id}`}
              dangerouslySetInnerHTML={{ 
                __html: DOMPurify.sanitize(message.body?.replace(/\n/g, '<br/>') || message.bodyPreview, {
                  ALLOWED_TAGS: ['p', 'br', 'b', 'i', 'u', 'strong', 'em', 'a', 'ul', 'ol', 'li', 'div', 'span', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
                  ALLOWED_ATTR: ['href', 'target', 'rel', 'class', 'style'],
                })
              }}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function EmailDetailPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const params = useParams<{ messageId: string; threadId?: string }>();
  
  const messageId = params.messageId || "";
  const threadId = params.threadId || "";
  
  const [expandedMessages, setExpandedMessages] = useState<Set<string>>(new Set());
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replyTo, setReplyTo] = useState("");
  const [replySubject, setReplySubject] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);
  const [isBoosting, setIsBoosting] = useState(false);

  const { data: thread, isLoading: threadLoading, error: threadError } = useQuery<ThreadMessage[]>({
    queryKey: ["/api/gmail/thread", threadId || messageId],
    queryFn: async () => {
      const res = await fetch(`/api/gmail/thread/${threadId || messageId}`);
      if (!res.ok) throw new Error("Failed to fetch thread");
      return res.json();
    },
    enabled: !!(threadId || messageId),
  });

  const { data: existingDraft } = useQuery<Draft | null>({
    queryKey: ["/api/gmail/thread", threadId || messageId, "draft"],
    queryFn: async () => {
      const res = await fetch(`/api/gmail/thread/${threadId || messageId}/draft`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!(threadId || messageId),
  });

  useEffect(() => {
    if (thread && thread.length > 0) {
      // Start with all messages collapsed by default
      setExpandedMessages(new Set());
      
      // Get the FIRST message in the thread that was received (the original client's email)
      // This is the person we want to reply to, not the last message
      const firstReceived = thread.find(m => !m.isSent && !m.gmailLabels?.includes("SENT"));
      if (firstReceived) {
        setReplyTo(firstReceived.senderEmail);
        const subject = firstReceived.subject || "";
        setReplySubject(subject.startsWith("Re:") ? subject : `Re: ${subject}`);
      }
    }
  }, [thread]);

  useEffect(() => {
    if (existingDraft) {
      setCurrentDraftId(existingDraft.draftId);
      if (existingDraft.to) {
        setReplyTo(existingDraft.to);
      }
      setReplySubject(existingDraft.subject);
      setReplyBody(existingDraft.body);
      setShowReplyForm(true);
    }
  }, [existingDraft]);

  // Afficher automatiquement le formulaire si un brouillon existe
  const hasDraft = !!existingDraft || !!currentDraftId;

  const saveDraftMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/gmail/draft", {
        draftId: currentDraftId,
        threadId: threadId || messageId,
        to: replyTo,
        subject: replySubject,
        body: replyBody,
      });
    },
    onSuccess: (data: any) => {
      setCurrentDraftId(data.id);
      toast({ title: "Brouillon enregistré" });
      // Invalidate drafts, thread, and sidebar for instant refresh
      queryClient.invalidateQueries({ queryKey: ["/api/gmail/drafts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/gmail/thread", threadId || messageId] });
      queryClient.invalidateQueries({ queryKey: ["/api/sidebar/stats"] });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de sauvegarder le brouillon", variant: "destructive" });
    },
  });

  const sendReplyMutation = useMutation({
    mutationFn: async () => {
      const lastMessage = thread?.filter(m => !m.isSent && !m.gmailLabels?.includes("SENT")).pop();
      return apiRequest("POST", "/api/gmail/send", {
        to: replyTo,
        subject: replySubject,
        body: replyBody,
        threadId: threadId || messageId,
        inReplyTo: lastMessage?.gmailMessageId,
      });
    },
    onSuccess: () => {
      toast({ title: "Email envoyé" });
      setReplyBody("");
      setShowReplyForm(false);
      setCurrentDraftId(null);
      // Invalidate all related queries for instant refresh
      queryClient.invalidateQueries({ queryKey: ["/api/gmail/thread", threadId || messageId] });
      queryClient.invalidateQueries({ queryKey: ["/api/gmail/drafts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/gmail/inbox"] });
      queryClient.invalidateQueries({ queryKey: ["/api/gmail/sent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/supabase/needs-review"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sidebar/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/labels/email-counts"] });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible d'envoyer l'email", variant: "destructive" });
    },
  });

  const handleBoostMessage = async () => {
    if (!replyBody.trim()) return;
    
    setIsBoosting(true);
    try {
      const res = await fetch("/api/ai/boost-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: replyBody }),
      });
      if (!res.ok) throw new Error("Failed to boost message");
      const data = await res.json();
      setReplyBody(data.improvedMessage);
      toast({ title: "Message amélioré par l'IA" });
    } catch {
      toast({ title: "Erreur", description: "Impossible d'améliorer le message", variant: "destructive" });
    } finally {
      setIsBoosting(false);
    }
  };

  const toggleMessage = (id: string) => {
    setExpandedMessages(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const firstMessage = thread?.[0];
  const subject = firstMessage?.subject || "Chargement...";

  return (
    <div className="p-6 space-y-4 max-w-4xl mx-auto" data-testid="email-detail-page">
      <div className="flex items-center gap-4">
        <Button 
          variant="ghost" 
          size="icon"
          onClick={() => navigate("/inbox")}
          data-testid="button-back"
        >
          <ArrowLeft size={20} />
        </Button>
        <h1 className="text-xl font-semibold text-foreground flex-1 truncate" data-testid="email-subject">
          {subject}
        </h1>
        {firstMessage?.isStarred && (
          <Star size={20} className="text-warning fill-warning shrink-0" />
        )}
      </div>

      {threadLoading ? (
        <div className="space-y-4">
          <MessageSkeleton />
          <MessageSkeleton />
        </div>
      ) : threadError ? (
        <Card className="border border-destructive/50 bg-destructive/10">
          <CardContent className="p-6 text-center">
            <Mail size={48} className="mx-auto text-destructive mb-4" />
            <p className="text-destructive">Impossible de charger l'email</p>
            <Button 
              variant="outline" 
              className="mt-4"
              onClick={() => navigate("/inbox")}
            >
              Retour à la boîte de réception
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="text-sm text-muted-foreground">
            {thread?.length === 1 ? "1 message" : `${thread?.length} messages dans cette conversation`}
          </div>

          <div className="space-y-3">
            {thread?.map(message => (
              <MessageItem 
                key={message.id}
                message={message}
                isExpanded={expandedMessages.has(message.id)}
                onToggle={() => toggleMessage(message.id)}
              />
            ))}
          </div>

          {!showReplyForm && !hasDraft ? (
            <Button 
              onClick={() => setShowReplyForm(true)}
              className="w-full"
              data-testid="button-reply"
            >
              <Reply size={16} className="mr-2" />
              Répondre
            </Button>
          ) : (showReplyForm || hasDraft) && (
            <Card className="border border-primary/30 bg-card" data-testid="reply-form">
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium">
                    {currentDraftId ? "Brouillon de réponse" : "Nouvelle réponse"}
                  </h3>
                  {currentDraftId && (
                    <Badge variant="outline" className="text-xs">
                      Brouillon enregistré
                    </Badge>
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-sm text-muted-foreground">À:</label>
                    <Input 
                      value={replyTo}
                      onChange={(e) => setReplyTo(e.target.value)}
                      placeholder="destinataire@email.com"
                      data-testid="input-reply-to"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Sujet:</label>
                    <Input 
                      value={replySubject}
                      onChange={(e) => setReplySubject(e.target.value)}
                      placeholder="Sujet"
                      data-testid="input-reply-subject"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Message:</label>
                    <Textarea 
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder="Écrivez votre réponse..."
                      className="min-h-[150px]"
                      data-testid="textarea-reply-body"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <Button 
                    onClick={() => sendReplyMutation.mutate()}
                    disabled={!replyTo || !replyBody || sendReplyMutation.isPending}
                    data-testid="button-send-reply"
                  >
                    <Send size={16} className="mr-2" />
                    {sendReplyMutation.isPending ? "Envoi..." : "Envoyer"}
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => saveDraftMutation.mutate()}
                    disabled={!replyTo || saveDraftMutation.isPending}
                    data-testid="button-save-draft"
                  >
                    <Save size={16} className="mr-2" />
                    {saveDraftMutation.isPending ? "Sauvegarde..." : "Enregistrer brouillon"}
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={handleBoostMessage}
                    disabled={!replyBody?.trim() || isBoosting}
                    data-testid="button-boost-message"
                  >
                    <Sparkles size={16} className="mr-2" />
                    {isBoosting ? "Amélioration..." : "Boost IA"}
                  </Button>
                  <Button 
                    variant="ghost"
                    onClick={() => {
                      setShowReplyForm(false);
                      if (!currentDraftId) {
                        setReplyBody("");
                      }
                    }}
                    data-testid="button-cancel-reply"
                  >
                    Annuler
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
