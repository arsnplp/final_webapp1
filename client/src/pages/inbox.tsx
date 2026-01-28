import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Star, MoreHorizontal, Paperclip } from "lucide-react";
import type { Email, Label } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

const pageConfig: Record<string, { title: string; filter: (email: Email) => boolean }> = {
  "/inbox": { 
    title: "Boîte de réception", 
    filter: (e) => !e.isSpam && !e.isTrash && e.status !== "sent" && e.status !== "draft"
  },
  "/favorites": { 
    title: "Favoris", 
    filter: (e) => e.isFavorite && !e.isTrash
  },
  "/drafts": { 
    title: "Brouillons", 
    filter: (e) => e.status === "draft"
  },
  "/sent": { 
    title: "Envoyés", 
    filter: (e) => e.status === "sent"
  },
  "/spam": { 
    title: "Spams", 
    filter: (e) => e.isSpam && !e.isTrash
  },
  "/trash": { 
    title: "Corbeille", 
    filter: (e) => e.isTrash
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

function EmailItem({ email, labels }: { email: Email; labels: Label[] }) {
  const label = labels.find(l => l.id === email.labelId);
  const initials = email.senderName
    .split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <Card 
      className={`border border-border/50 bg-card/80 hover-elevate cursor-pointer transition-all ${
        email.status === "unread" ? "bg-primary/5 border-primary/20" : ""
      }`}
      data-testid={`email-item-${email.id}`}
    >
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          <Checkbox data-testid={`checkbox-email-${email.id}`} />
          
          <Button 
            variant="ghost" 
            size="icon" 
            className={email.isFavorite ? "text-warning" : "text-muted-foreground"}
            data-testid={`button-star-${email.id}`}
          >
            <Star size={16} fill={email.isFavorite ? "currentColor" : "none"} />
          </Button>

          <Avatar className="h-10 w-10">
            <AvatarFallback className="bg-primary/10 text-primary text-sm font-medium">
              {initials}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className={`text-sm truncate ${email.status === "unread" ? "font-semibold text-foreground" : "font-medium text-foreground"}`} data-testid={`text-sender-${email.id}`}>
                {email.senderName}
              </span>
              {label && (
                <Badge 
                  variant="outline" 
                  className="text-xs px-2 py-0"
                  style={{ 
                    borderColor: label.color, 
                    color: label.color,
                    backgroundColor: `${label.color}10`
                  }}
                >
                  {label.name}
                </Badge>
              )}
            </div>
            <p className={`text-sm truncate ${email.status === "unread" ? "font-medium text-foreground" : "text-foreground"}`} data-testid={`text-subject-${email.id}`}>
              {email.subject}
            </p>
            <p className="text-sm text-muted-foreground truncate" data-testid={`text-snippet-${email.id}`}>
              {email.snippet}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-muted-foreground" data-testid={`text-date-${email.id}`}>
              {formatDistanceToNow(new Date(email.receivedAt), { addSuffix: true, locale: fr })}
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
        <Card className="border border-border/50 bg-card/80">
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground">Aucun email dans cette section</p>
          </CardContent>
        </Card>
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
