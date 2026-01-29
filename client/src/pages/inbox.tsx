import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Star, MoreHorizontal, Mail, AlertCircle, RefreshCw, Tag } from "lucide-react";
import type { Email, Label } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { queryClient } from "@/lib/queryClient";

interface GmailEmail {
  id: string;
  gmailMessageId: string;
  gmailThreadId: string;
  subject: string;
  senderEmail: string;
  senderName: string;
  bodyPreview: string;
  body?: string;
  receivedAt: string;
  isRead: boolean;
  isStarred: boolean;
  gmailLabels: string[];
  to?: string;
  isDraft?: boolean;
  draftId?: string;
}

interface EmailLabelMapping {
  labelId: string;
  labelName: string;
  labelColor: string;
}

interface SupabaseEmail {
  id: string;
  gmailMessageId: string | null;
  gmailThreadId: string | null;
  subject: string | null;
  senderEmail: string | null;
  senderName: string | null;
  bodyPreview: string | null;
  receivedAt: string | null;
  status: string | null;
  labelId: string | null;
  isRead: boolean | null;
  isStarred: boolean | null;
  gmailLabels: string | null;
  aiConfidence: string | null;
  aiCanRespond: boolean | null;
  aiReason: string | null;
}

type PageConfig = {
  title: string;
  apiEndpoint: string;
  useDatabase: boolean;
  isSupabase?: boolean;
  filter?: (email: Email) => boolean;
};

const pageConfig: Record<string, PageConfig> = {
  "/inbox": { 
    title: "Boîte de réception", 
    apiEndpoint: "/api/gmail/inbox",
    useDatabase: false,
  },
  "/starred": { 
    title: "Favoris", 
    apiEndpoint: "/api/gmail/starred",
    useDatabase: false,
  },
  "/drafts": { 
    title: "Brouillons", 
    apiEndpoint: "/api/gmail/drafts",
    useDatabase: false,
  },
  "/archived": { 
    title: "Archivés", 
    apiEndpoint: "/api/gmail/archived",
    useDatabase: false,
  },
  "/needs-review": { 
    title: "À traiter", 
    apiEndpoint: "/api/supabase/needs-review",
    useDatabase: true,
    isSupabase: true,
  },
  "/sent": { 
    title: "Envoyés", 
    apiEndpoint: "/api/emails",
    useDatabase: true,
    filter: (e) => e.status === "sent",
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

function EmptyState({ title }: { title: string }) {
  return (
    <Card className="border border-border/50 bg-card/80">
      <CardContent className="p-12 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
          <Mail size={32} className="text-primary" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground mb-1">Aucun email</h3>
          <p className="text-muted-foreground text-sm">
            Pas d'email dans {title.toLowerCase()}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="border border-destructive/50 bg-card/80">
      <CardContent className="p-12 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-full bg-destructive/10 flex items-center justify-center">
          <AlertCircle size={32} className="text-destructive" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground mb-1">Erreur de connexion</h3>
          <p className="text-muted-foreground text-sm">
            {message}
          </p>
        </div>
        <Button onClick={onRetry} variant="outline" data-testid="button-retry">
          <RefreshCw size={16} className="mr-2" />
          Réessayer
        </Button>
      </CardContent>
    </Card>
  );
}

function GmailEmailItem({ email, labelMapping, onNavigate }: { email: GmailEmail; labelMapping?: EmailLabelMapping; onNavigate: (messageId: string, threadId: string) => void }) {
  const senderName = email.senderName || email.senderEmail;
  const initials = senderName
    .split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const isUnread = !email.isRead;

  const handleClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input')) return;
    onNavigate(email.gmailMessageId, email.gmailThreadId);
  };

  return (
    <Card 
      className={`border border-border/50 bg-card/80 hover-elevate cursor-pointer transition-all ${
        isUnread ? "bg-primary/5 border-primary/20" : ""
      }`}
      data-testid={`email-item-${email.id}`}
      onClick={handleClick}
    >
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          <Checkbox data-testid={`checkbox-email-${email.id}`} onClick={(e) => e.stopPropagation()} />
          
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
                {email.isDraft ? `À: ${email.to || '(destinataire)'}` : senderName}
              </span>
              {email.isDraft && (
                <Badge variant="outline" className="text-xs px-2 py-0 border-orange-500 text-orange-500 bg-orange-500/10">
                  Brouillon
                </Badge>
              )}
              {labelMapping && (
                <Badge 
                  variant="outline" 
                  className="text-xs px-2 py-0"
                  style={{ 
                    borderColor: labelMapping.labelColor, 
                    color: labelMapping.labelColor,
                    backgroundColor: `${labelMapping.labelColor}10`
                  }}
                  data-testid={`badge-label-${email.id}`}
                >
                  {labelMapping.labelName}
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

function DatabaseEmailItem({ email, labels }: { email: Email; labels: Label[] }) {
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
              {email.aiConfidence !== null && email.aiConfidence !== undefined && (
                <Badge variant="outline" className="text-xs px-2 py-0 border-primary text-primary bg-primary/10">
                  IA: {Math.round(Number(email.aiConfidence || 0) * 100)}%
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

function SupabaseEmailItem({ email, labels, onNavigate }: { email: SupabaseEmail; labels: Label[]; onNavigate: (messageId: string, threadId: string) => void }) {
  // Find label by ID or by name (gmailLabels field stores the label name as string)
  const label = labels.find(l => 
    l.id === email.labelId || 
    (email.gmailLabels && l.name.toUpperCase() === String(email.gmailLabels).toUpperCase())
  );
  
  // Clean up sender name (remove "From: " prefix if present)
  const rawSenderName = email.senderName || email.senderEmail || "Inconnu";
  const senderName = rawSenderName.replace(/^From:\s*/i, "");
  const initials = senderName
    .split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "?";

  const isUnread = !email.isRead;
  
  // Clean up subject (remove "Subject: " prefix if present)
  const subject = (email.subject || "Sans sujet").replace(/^Subject:\s*/i, "");

  const handleClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input')) return;
    if (email.gmailMessageId) {
      onNavigate(email.gmailMessageId, email.gmailThreadId || email.gmailMessageId);
    }
  };

  return (
    <Card 
      className={`border border-border/50 bg-card/80 hover-elevate cursor-pointer transition-all ${
        isUnread ? "bg-primary/5 border-primary/20" : ""
      }`}
      data-testid={`email-item-${email.id}`}
      onClick={handleClick}
    >
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          <Checkbox data-testid={`checkbox-email-${email.id}`} onClick={(e) => e.stopPropagation()} />
          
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
              {email.aiConfidence && (
                <Badge variant="outline" className="text-xs px-2 py-0 border-primary text-primary bg-primary/10">
                  IA: {Math.round(Number(email.aiConfidence) * 100)}%
                </Badge>
              )}
            </div>
            <p className={`text-sm truncate ${isUnread ? "font-medium text-foreground" : "text-foreground"}`} data-testid={`text-subject-${email.id}`}>
              {subject}
            </p>
            <p className="text-sm text-muted-foreground truncate" data-testid={`text-snippet-${email.id}`}>
              {email.bodyPreview || ""}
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
  const [location, navigate] = useLocation();
  const [selectedLabelFilter, setSelectedLabelFilter] = useState<string | null>(null);
  
  // Check if we're on a label page (/label/:id)
  const labelMatch = location.match(/^\/label\/(.+)$/);
  const labelIdFromRoute = labelMatch ? labelMatch[1] : null;
  
  const config = pageConfig[location] || pageConfig["/inbox"];
  
  const { data: gmailEmails, isLoading: gmailLoading, error: gmailError, refetch: gmailRefetch } = useQuery<GmailEmail[]>({
    queryKey: [config.apiEndpoint],
    enabled: !config.useDatabase,
    staleTime: 30000,
    retry: 1,
  });

  const { data: dbEmails, isLoading: dbLoading } = useQuery<Email[]>({
    queryKey: [config.apiEndpoint],
    enabled: config.useDatabase && !config.isSupabase,
  });

  const { data: supabaseEmails, isLoading: supabaseLoading } = useQuery<SupabaseEmail[]>({
    queryKey: [config.apiEndpoint],
    enabled: config.isSupabase === true,
  });

  const { data: labels } = useQuery<Label[]>({
    queryKey: ["/api/labels"],
  });

  // Fetch email-label mappings from Supabase (for Gmail emails that have been processed)
  const { data: emailLabelMappings } = useQuery<Record<string, EmailLabelMapping>>({
    queryKey: ["/api/email-label-mappings"],
    staleTime: 30000,
  });

  const isLoading = config.isSupabase ? supabaseLoading : (config.useDatabase ? dbLoading : gmailLoading);
  const hasError = !config.useDatabase && gmailError;

  const filteredDbEmails = config.filter && dbEmails ? dbEmails.filter(config.filter) : dbEmails || [];
  const filteredSupabaseEmails = supabaseEmails || [];

  // Get the active label filter (from route or dropdown)
  const activeLabelFilter = labelIdFromRoute || selectedLabelFilter;

  // Filter Gmail emails by label if a label filter is selected
  const filteredGmailEmails = activeLabelFilter && emailLabelMappings
    ? gmailEmails?.filter(email => emailLabelMappings[email.gmailMessageId]?.labelId === activeLabelFilter)
    : gmailEmails;

  // Get current label info if on label route
  const currentLabel = labelIdFromRoute && labels 
    ? labels.find(l => l.id === labelIdFromRoute) 
    : null;

  // Get page title - use label name if on label page
  const pageTitle = currentLabel ? currentLabel.name : config.title;

  // Get unique labels that have emails in the current view
  const availableLabels = emailLabelMappings
    ? Object.values(emailLabelMappings).reduce((acc, mapping) => {
        if (!acc.find(l => l.labelId === mapping.labelId)) {
          acc.push(mapping);
        }
        return acc;
      }, [] as EmailLabelMapping[])
    : [];

  const handleRefresh = () => {
    if (config.useDatabase) {
      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
    } else {
      gmailRefetch();
    }
  };

  // For label pages, we use Gmail data (not database)
  const isLabelPage = !!labelIdFromRoute;
  const isSupabasePage = config.isSupabase === true;
  const useDatabase = isLabelPage ? false : (config.useDatabase && !isSupabasePage);
  const actualIsLoading = isSupabasePage ? supabaseLoading : (useDatabase ? dbLoading : gmailLoading);
  const actualHasError = !useDatabase && !isSupabasePage && gmailError;

  const handleEmailClick = (messageId: string, threadId: string) => {
    navigate(`/email/${messageId}/${threadId}`);
  };

  return (
    <div className="p-6 space-y-4" data-testid="inbox-page">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          {currentLabel && (
            <div 
              className="w-4 h-4 rounded-full shrink-0" 
              style={{ backgroundColor: currentLabel.color || "#3B82F6" }}
            />
          )}
          <h1 className="text-2xl font-bold text-foreground" data-testid="page-title">{pageTitle}</h1>
        </div>
        <div className="flex items-center gap-3">
          {/* Label filter dropdown - only show for Gmail pages with available labels, not on label pages */}
          {!useDatabase && !isLabelPage && availableLabels.length > 0 && (
            <Select 
              value={selectedLabelFilter || "all"} 
              onValueChange={(value) => setSelectedLabelFilter(value === "all" ? null : value)}
            >
              <SelectTrigger className="w-[180px]" data-testid="select-label-filter">
                <Tag size={14} className="mr-2 text-muted-foreground" />
                <SelectValue placeholder="Filtrer par label" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" data-testid="filter-all">
                  Tous les emails
                </SelectItem>
                {availableLabels.map((label) => (
                  <SelectItem 
                    key={label.labelId} 
                    value={label.labelId}
                    data-testid={`filter-label-${label.labelId}`}
                  >
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: label.labelColor }}
                      />
                      {label.labelName}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button 
            variant="ghost" 
            size="icon"
            onClick={handleRefresh}
            data-testid="button-refresh"
          >
            <RefreshCw size={18} />
          </Button>
          <span className="text-sm text-muted-foreground" data-testid="email-count">
            {isSupabasePage 
              ? `${filteredSupabaseEmails.length} email${filteredSupabaseEmails.length !== 1 ? "s" : ""}`
              : useDatabase 
                ? `${filteredDbEmails.length} email${filteredDbEmails.length !== 1 ? "s" : ""}`
                : `${filteredGmailEmails?.length || 0} email${(filteredGmailEmails?.length || 0) !== 1 ? "s" : ""}`
            }
          </span>
        </div>
      </div>

      {actualIsLoading ? (
        <EmailListSkeleton />
      ) : actualHasError ? (
        <ErrorState 
          message={(gmailError as Error)?.message || "Impossible de charger les emails"} 
          onRetry={() => gmailRefetch()} 
        />
      ) : isSupabasePage ? (
        filteredSupabaseEmails.length === 0 ? (
          <EmptyState title={pageTitle} />
        ) : (
          <div className="space-y-2">
            {filteredSupabaseEmails.map(email => (
              <SupabaseEmailItem key={email.id} email={email} labels={labels || []} onNavigate={handleEmailClick} />
            ))}
          </div>
        )
      ) : useDatabase ? (
        filteredDbEmails.length === 0 ? (
          <EmptyState title={pageTitle} />
        ) : (
          <div className="space-y-2">
            {filteredDbEmails.map(email => (
              <DatabaseEmailItem key={email.id} email={email} labels={labels || []} />
            ))}
          </div>
        )
      ) : (
        (filteredGmailEmails?.length || 0) === 0 ? (
          <EmptyState title={activeLabelFilter ? pageTitle : config.title} />
        ) : (
          <div className="space-y-2">
            {filteredGmailEmails?.map(email => (
              <GmailEmailItem 
                key={email.id} 
                email={email} 
                labelMapping={emailLabelMappings?.[email.gmailMessageId]}
                onNavigate={handleEmailClick}
              />
            ))}
          </div>
        )
      )}
    </div>
  );
}
