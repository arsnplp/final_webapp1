import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Star, MoreHorizontal, RefreshCw, Loader2, Mail } from "lucide-react";
import type { Email, Label } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";

const pageConfig: Record<string, { title: string; filter: (email: Email) => boolean }> = {
  "/inbox": { 
    title: "Boîte de réception", 
    filter: (e) => e.status === "inbox"
  },
  "/starred": { 
    title: "Favoris", 
    filter: (e) => e.isStarred === true
  },
  "/drafts": { 
    title: "Brouillons", 
    filter: (e) => e.status === "draft"
  },
  "/sent": { 
    title: "Envoyés", 
    filter: (e) => e.status === "sent"
  },
  "/needs-review": { 
    title: "À traiter", 
    filter: (e) => e.status === "needs_review"
  },
  "/archived": { 
    title: "Archivés", 
    filter: (e) => e.status === "archived"
  },
};

function EmailListSkeleton() {
  return (
    <div className="space-y-2">
      {[...Array(5)].map((_, i) => (
        <Card key={i} className="border border-border/50 bg-card/80">
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <Skeleton className="w-5 h-5" />
              <Skeleton className="w-10 h-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
              <Skeleton className="h-4 w-16" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function EmptyState() {
  const { toast } = useToast();
  
  const syncMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/sync/gmail");
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Synchronisation réussie",
        description: `${data.count} emails synchronisés depuis Gmail`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sidebar/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/categories"] });
      queryClient.invalidateQueries({ queryKey: ["/api/labels"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de synchronisation",
        description: error.message || "Impossible de synchroniser Gmail",
        variant: "destructive",
      });
    },
  });

  const demoMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/demo/load");
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Données chargées",
        description: `${data.emails} emails et ${data.labels} étiquettes créés`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sidebar/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/categories"] });
      queryClient.invalidateQueries({ queryKey: ["/api/labels"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de charger les données",
        variant: "destructive",
      });
    },
  });

  return (
    <Card className="border border-border/50 bg-card/80">
      <CardContent className="p-12 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
          <Mail size={32} className="text-primary" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground mb-1">Aucun email</h3>
          <p className="text-muted-foreground text-sm">
            Synchronisez vos emails Gmail ou chargez des données de démonstration
          </p>
        </div>
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <Button 
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending || demoMutation.isPending}
            data-testid="button-sync-empty"
          >
            {syncMutation.isPending ? (
              <Loader2 size={18} className="animate-spin mr-2" />
            ) : (
              <RefreshCw size={18} className="mr-2" />
            )}
            Synchroniser Gmail
          </Button>
          <Button 
            variant="outline"
            onClick={() => demoMutation.mutate()}
            disabled={syncMutation.isPending || demoMutation.isPending}
            data-testid="button-load-demo"
          >
            {demoMutation.isPending ? (
              <Loader2 size={18} className="animate-spin mr-2" />
            ) : null}
            Charger la démo
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function EmailItem({ email, labels }: { email: Email; labels: Label[] }) {
  const label = labels.find(l => l.id === email.labelId);
  const senderName = email.senderName || email.senderEmail;
  const initials = senderName
    .split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const isUnread = !email.isRead;

  return (
    <Card 
      className={`border border-border/50 bg-card/80 hover-elevate cursor-pointer transition-all ${
        isUnread ? "bg-primary/5 border-primary/20" : ""
      }`}
      data-testid={`email-item-${email.id}`}
    >
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          <Checkbox data-testid={`checkbox-email-${email.id}`} />
          
          <Button 
            variant="ghost" 
            size="icon" 
            className={email.isStarred ? "text-warning" : "text-muted-foreground"}
            data-testid={`button-star-${email.id}`}
          >
            <Star size={16} fill={email.isStarred ? "currentColor" : "none"} />
          </Button>

          <Avatar className="h-10 w-10">
            <AvatarFallback className="bg-primary/10 text-primary text-sm font-medium">
              {initials}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className={`text-sm truncate ${isUnread ? "font-semibold text-foreground" : "font-medium text-foreground"}`} data-testid={`text-sender-${email.id}`}>
                {senderName}
              </span>
              {label && (
                <Badge 
                  variant="outline" 
                  className="text-xs px-2 py-0"
                  style={{ 
                    borderColor: label.color || "#3B82F6", 
                    color: label.color || "#3B82F6",
                    backgroundColor: `${label.color || "#3B82F6"}10`
                  }}
                >
                  {label.name}
                </Badge>
              )}
            </div>
            <p className={`text-sm truncate ${isUnread ? "font-medium text-foreground" : "text-foreground"}`} data-testid={`text-subject-${email.id}`}>
              {email.subject}
            </p>
            <p className="text-sm text-muted-foreground truncate" data-testid={`text-snippet-${email.id}`}>
              {email.bodyPreview}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-muted-foreground" data-testid={`text-date-${email.id}`}>
              {email.receivedAt && formatDistanceToNow(new Date(email.receivedAt), { addSuffix: true, locale: fr })}
            </span>
            <Button 
              variant="ghost" 
              size="icon" 
              className="text-muted-foreground"
              data-testid={`button-more-${email.id}`}
            >
              <MoreHorizontal size={16} />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function InboxPage() {
  const [location] = useLocation();
  
  const config = pageConfig[location] || { title: "Emails", filter: () => true };
  
  const { data: emails, isLoading: emailsLoading } = useQuery<Email[]>({
    queryKey: ["/api/emails"],
  });

  const { data: labels } = useQuery<Label[]>({
    queryKey: ["/api/labels"],
  });

  const filteredEmails = emails?.filter(config.filter) || [];

  return (
    <div className="p-6 space-y-4" data-testid="inbox-page">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold text-foreground" data-testid="page-title">{config.title}</h1>
        <div className="text-sm text-muted-foreground" data-testid="email-count">
          {filteredEmails.length} email{filteredEmails.length !== 1 ? "s" : ""}
        </div>
      </div>

      {emailsLoading ? (
        <EmailListSkeleton />
      ) : filteredEmails.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="space-y-2">
          {filteredEmails.map(email => (
            <EmailItem key={email.id} email={email} labels={labels || []} />
          ))}
        </div>
      )}
    </div>
  );
}
