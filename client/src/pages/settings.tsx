import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { 
  Settings, 
  FileText, 
  Database, 
  Mail, 
  CheckCircle, 
  XCircle, 
  RefreshCw, 
  Plus, 
  Pencil, 
  Trash2,
  Loader2,
  ExternalLink,
  Unplug,
  Link2,
  AlertTriangle,
  Tag,
  Sparkles,
  Eye,
  EyeOff
} from "lucide-react";
import type { CompanyDocument, Label as LabelType } from "@shared/schema";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

export default function SettingsPage() {
  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="page-title">
          <Settings className="h-6 w-6" />
          Paramètres
        </h1>
        <p className="text-muted-foreground mt-1">
          Gérez vos intégrations et documents
        </p>
      </div>

      <Tabs defaultValue="integrations" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="integrations" className="gap-2" data-testid="tab-integrations">
            <Database className="h-4 w-4" />
            Intégrations
          </TabsTrigger>
          <TabsTrigger value="labels" className="gap-2" data-testid="tab-labels">
            <Tag className="h-4 w-4" />
            Labels
          </TabsTrigger>
          <TabsTrigger value="documents" className="gap-2" data-testid="tab-documents">
            <FileText className="h-4 w-4" />
            Documents
          </TabsTrigger>
        </TabsList>

        <TabsContent value="integrations">
          <IntegrationsSection />
        </TabsContent>

        <TabsContent value="labels">
          <LabelsSection />
        </TabsContent>

        <TabsContent value="documents">
          <DocumentsSection />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function IntegrationsSection() {
  const { toast } = useToast();
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [showConfig, setShowConfig] = useState(false);
  
  // Generate callback URL client-side so it's always visible immediately
  const clientSideCallbackUrl = typeof window !== 'undefined' 
    ? `${window.location.origin}/api/auth/google/callback`
    : "";
  
  const { data: oauthStatus, isLoading: oauthLoading, refetch: refetchOAuth } = useQuery<{
    connected: boolean;
    email?: string;
    scopes?: string;
    missingScopes?: string[];
    needsReauth?: boolean;
  }>({
    queryKey: ["/api/auth/google/status"],
  });

  const { data: oauthConfig, refetch: refetchConfig } = useQuery<{
    configured: boolean;
    callbackUrl: string;
    hasClientId: boolean;
    hasClientSecret: boolean;
  }>({
    queryKey: ["/api/auth/google/config"],
  });

  const { data: status, isLoading } = useQuery<{
    gmail: { connected: boolean };
    supabase: { connected: boolean };
  }>({
    queryKey: ["/api/integrations/status"],
  });

  const saveConfigMutation = useMutation({
    mutationFn: async (data: { clientId?: string; clientSecret?: string }) => {
      const res = await fetch("/api/auth/google/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Erreur de configuration");
      }
      return json;
    },
    onSuccess: () => {
      toast({ title: "Configuration sauvegardée", description: "Les identifiants OAuth ont été enregistrés." });
      refetchConfig();
      setClientId("");
      setClientSecret("");
      setShowConfig(false);
    },
    onError: (error: Error) => {
      toast({ title: "Erreur de validation", description: error.message, variant: "destructive" });
    },
  });

  const connectGmailMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/auth/google");
      const data = await res.json();
      if (data.authUrl) {
        window.open(data.authUrl, "_blank", "width=500,height=600");
      } else {
        throw new Error(data.error || "Failed to get auth URL");
      }
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message || "Impossible de démarrer la connexion.", variant: "destructive" });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/auth/google/disconnect", { method: "POST" });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Déconnecté", description: "Le compte Gmail a été déconnecté." });
      refetchOAuth();
    },
  });

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'oauth_success') {
        refetchOAuth();
        toast({ title: "Gmail connecté", description: `Compte ${event.data.email} connecté avec succès.` });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [refetchOAuth, toast]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-muted-foreground" />
            Configuration Google OAuth
          </CardTitle>
          <CardDescription>
            Configurez vos identifiants Google Cloud pour permettre la connexion Gmail
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              {oauthConfig?.configured ? (
                <>
                  <CheckCircle className="h-5 w-5 text-green-500" />
                  <span className="text-green-600 font-medium">Configuré</span>
                </>
              ) : (
                <>
                  <XCircle className="h-5 w-5 text-amber-500" />
                  <span className="text-amber-600 font-medium">Non configuré</span>
                </>
              )}
            </div>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setShowConfig(!showConfig)}
              data-testid="button-toggle-config"
            >
              <Settings className="h-4 w-4 mr-2" />
              {showConfig ? "Masquer" : "Configurer"}
            </Button>
          </div>

          {showConfig && (
            <div className="space-y-4 pt-4 border-t">
              <div className="bg-muted/50 p-4 rounded-lg space-y-3">
                <h4 className="font-medium text-sm">Guide de configuration Google Cloud</h4>
                <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
                  <li>Allez sur <a href="https://console.cloud.google.com" target="_blank" rel="noopener" className="underline">console.cloud.google.com</a></li>
                  <li>Créez un nouveau projet ou sélectionnez-en un existant</li>
                  <li>Activez l'API Gmail dans "APIs & Services" → "Library"</li>
                  <li>Configurez l'écran de consentement OAuth ("OAuth consent screen")</li>
                  <li>Allez dans "Credentials" et cliquez "Create Credentials" → "OAuth 2.0 Client ID"</li>
                  <li>Sélectionnez "Web application" comme type d'application</li>
                  <li>Ajoutez l'URL de redirection ci-dessous dans "Authorized redirect URIs"</li>
                  <li>Copiez le Client ID et Client Secret générés</li>
                </ol>
                <div className="mt-3 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                  <p className="text-sm text-amber-700 dark:text-amber-400">
                    <strong>Important :</strong> L'URL de redirection dépend de votre hébergement. 
                    Si vous hébergez sur Vercel, elle sera du type <code className="bg-muted px-1 rounded">https://votre-app.vercel.app/api/auth/google/callback</code>. 
                    Pour un domaine personnalisé : <code className="bg-muted px-1 rounded">https://votre-domaine.com/api/auth/google/callback</code>
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label>URL de redirection actuelle (à ajouter dans Google Cloud)</Label>
                <div className="flex gap-2">
                  <Input 
                    value={clientSideCallbackUrl} 
                    readOnly 
                    className="font-mono text-sm"
                    data-testid="input-callback-url"
                  />
                  <Button 
                    variant="outline" 
                    size="icon"
                    onClick={() => {
                      navigator.clipboard.writeText(clientSideCallbackUrl);
                      toast({ title: "Copié", description: "URL copiée dans le presse-papier" });
                    }}
                    data-testid="button-copy-callback-url"
                  >
                    <FileText className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Cette URL correspond à votre environnement actuel. Sur un autre hébergement (Vercel, etc.), l'URL changera automatiquement.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Client ID</Label>
                <Input 
                  value={clientId} 
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder={oauthConfig?.hasClientId ? "••••••••••••• (déjà configuré)" : "Entrez votre Client ID"}
                  data-testid="input-client-id"
                />
              </div>

              <div className="space-y-2">
                <Label>Client Secret</Label>
                <Input 
                  type="password"
                  value={clientSecret} 
                  onChange={(e) => setClientSecret(e.target.value)}
                  placeholder={oauthConfig?.hasClientSecret ? "••••••••••••• (déjà configuré)" : "Entrez votre Client Secret"}
                  data-testid="input-client-secret"
                />
              </div>

              <Button 
                onClick={() => saveConfigMutation.mutate({ clientId, clientSecret })}
                disabled={saveConfigMutation.isPending || (!clientId && !clientSecret)}
                data-testid="button-save-config"
              >
                {saveConfigMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                Sauvegarder
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-red-500" />
            Connexion Gmail
          </CardTitle>
          <CardDescription>
            Connectez votre compte Gmail pour synchroniser vos emails
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              {oauthLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              ) : oauthStatus?.connected ? (
                <>
                  {oauthStatus.needsReauth ? (
                    <AlertTriangle className="h-5 w-5 text-amber-500" />
                  ) : (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  )}
                  <div>
                    <span className={oauthStatus.needsReauth ? "text-amber-600 font-medium" : "text-green-600 font-medium"}>
                      {oauthStatus.needsReauth ? "Permissions incomplètes" : "Connecté"}
                    </span>
                    {oauthStatus.email && (
                      <span className="text-sm text-muted-foreground ml-2">({oauthStatus.email})</span>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <XCircle className="h-5 w-5 text-red-500" />
                  <span className="text-red-600 font-medium">Non connecté</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              {oauthStatus?.connected ? (
                <>
                  {oauthStatus.needsReauth && (
                    <Button 
                      variant="default" 
                      size="sm"
                      onClick={() => connectGmailMutation.mutate()}
                      disabled={connectGmailMutation.isPending}
                      data-testid="button-reauth-gmail"
                    >
                      {connectGmailMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <RefreshCw className="h-4 w-4 mr-2" />
                      )}
                      Réautoriser
                    </Button>
                  )}
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button 
                        variant="outline" 
                        size="sm"
                        className="text-destructive border-destructive/50 hover:bg-destructive/10"
                        data-testid="button-disconnect-gmail"
                      >
                        <Unplug className="h-4 w-4 mr-2" />
                        Déconnecter
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Déconnecter Gmail ?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Vous devrez vous reconnecter pour accéder à vos emails.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Annuler</AlertDialogCancel>
                        <AlertDialogAction onClick={() => disconnectMutation.mutate()}>
                          Déconnecter
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </>
              ) : (
                <Button 
                  variant="default" 
                  size="sm"
                  onClick={() => connectGmailMutation.mutate()}
                  disabled={!oauthConfig?.configured || connectGmailMutation.isPending}
                  data-testid="button-connect-gmail"
                >
                  {connectGmailMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Link2 className="h-4 w-4 mr-2" />
                  )}
                  Connecter mon Gmail
                </Button>
              )}
            </div>
          </div>
          {!oauthConfig?.configured && (
            <p className="text-sm text-amber-600 mt-4">
              Configurez d'abord les identifiants Google OAuth ci-dessus avant de pouvoir connecter Gmail.
            </p>
          )}
          
          {oauthStatus?.needsReauth && oauthStatus.missingScopes && oauthStatus.missingScopes.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
              <h4 className="font-medium text-amber-800 dark:text-amber-200 flex items-center gap-2 mb-2">
                <AlertTriangle className="h-4 w-4" />
                Permissions manquantes
              </h4>
              <p className="text-sm text-amber-700 dark:text-amber-300 mb-3">
                Certaines permissions nécessaires n'ont pas été accordées. Cliquez sur "Réautoriser" pour accorder toutes les permissions.
              </p>
              <ul className="text-sm text-amber-600 dark:text-amber-400 space-y-1">
                {oauthStatus.missingScopes.map((scope) => (
                  <li key={scope} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    {scope.includes('gmail.send') && "Envoyer des emails"}
                    {scope.includes('gmail.readonly') && "Lire les emails"}
                    {scope.includes('gmail.labels') && "Gérer les libellés"}
                    {scope.includes('userinfo.email') && "Accéder à votre adresse email"}
                    {!scope.includes('gmail') && !scope.includes('userinfo') && scope}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <SupabaseConfigCard />

      <OpenAIConfigCard />
    </div>
  );
}

function SupabaseConfigCard() {
  const { toast } = useToast();
  const [databaseUrl, setDatabaseUrl] = useState("");
  const [databasePassword, setDatabasePassword] = useState("");
  const [showUrl, setShowUrl] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  
  const { data: config, isLoading: configLoading, refetch } = useQuery<{
    configured: boolean;
    hasStoredUrl: boolean;
    hasEnvUrl: boolean;
    source: string;
  }>({
    queryKey: ["/api/supabase/config"],
  });
  
  const { data: status, isLoading: statusLoading } = useQuery<{
    gmail: { connected: boolean };
    supabase: { connected: boolean };
  }>({
    queryKey: ["/api/integrations/status"],
  });
  
  const isLoading = configLoading || statusLoading;
  const isConnected = status?.supabase?.connected;

  const saveMutation = useMutation({
    mutationFn: async (data: { databaseUrl: string; databasePassword: string }) => {
      const res = await fetch("/api/supabase/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Erreur de configuration");
      }
      return json;
    },
    onSuccess: () => {
      toast({ title: "Connexion réussie", description: "La base Supabase a été configurée avec succès." });
      refetch();
      queryClient.invalidateQueries({ queryKey: ["/api/integrations/status"] });
      setDatabaseUrl("");
      setDatabasePassword("");
      setShowConfig(false);
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/supabase/config", { method: "DELETE" });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Configuration supprimée", description: "L'URL Supabase a été retirée." });
      refetch();
      queryClient.invalidateQueries({ queryKey: ["/api/integrations/status"] });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database className="h-5 w-5 text-emerald-500" />
          Supabase
        </CardTitle>
        <CardDescription>
          Base de données PostgreSQL pour stocker vos labels, documents et emails traités
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : isConnected ? (
              <>
                <CheckCircle className="h-5 w-5 text-green-500" />
                <div>
                  <span className="text-green-600 font-medium">Connecté</span>
                  <span className="text-sm text-muted-foreground ml-2">
                    ({config?.source === "database" ? "URL stockée" : "variable d'environnement"})
                  </span>
                </div>
              </>
            ) : config?.configured ? (
              <>
                <XCircle className="h-5 w-5 text-red-500" />
                <div>
                  <span className="text-red-600 font-medium">Erreur de connexion</span>
                  <span className="text-sm text-muted-foreground ml-2">
                    (URL configurée mais connexion échouée)
                  </span>
                </div>
              </>
            ) : (
              <>
                <XCircle className="h-5 w-5 text-amber-500" />
                <span className="text-amber-600 font-medium">Non configuré</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => window.open("https://supabase.com/dashboard", "_blank")}
              data-testid="button-open-supabase"
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              Ouvrir Supabase
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setShowConfig(!showConfig)}
              data-testid="button-toggle-supabase-config"
            >
              <Settings className="h-4 w-4 mr-2" />
              {showConfig ? "Masquer" : "Configurer"}
            </Button>
          </div>
        </div>

        {showConfig && (
          <div className="border rounded-lg p-4 space-y-4 bg-muted/30">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Copiez l'URL de connexion depuis{" "}
                <a 
                  href="https://supabase.com/dashboard/project/_/settings/database" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="underline"
                >
                  Project Settings → Database → Connection string → URI
                </a>
                {" "}et entrez votre mot de passe séparément.
              </p>
            </div>
            
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium mb-1 block">URL de connexion</label>
                <div className="flex gap-2 flex-wrap">
                  <div className="flex-1 min-w-[250px]">
                    <Input
                      type={showUrl ? "text" : "password"}
                      placeholder="postgresql://postgres:[YOUR-PASSWORD]@db.xxx.supabase.co:5432/postgres"
                      value={databaseUrl}
                      onChange={(e) => setDatabaseUrl(e.target.value)}
                      data-testid="input-supabase-url"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setShowUrl(!showUrl)}
                    data-testid="button-toggle-url-visibility"
                  >
                    {showUrl ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Laissez [YOUR-PASSWORD] tel quel dans l'URL
                </p>
              </div>
              
              <div>
                <label className="text-sm font-medium mb-1 block">Mot de passe de la base de données</label>
                <div className="flex gap-2 flex-wrap">
                  <div className="flex-1 min-w-[250px]">
                    <Input
                      type={showPassword ? "text" : "password"}
                      placeholder="Votre mot de passe Supabase"
                      value={databasePassword}
                      onChange={(e) => setDatabasePassword(e.target.value)}
                      data-testid="input-supabase-password"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setShowPassword(!showPassword)}
                    data-testid="button-toggle-password-visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Le mot de passe défini lors de la création du projet Supabase
                </p>
              </div>
            </div>
            
            <div className="flex gap-2 flex-wrap">
              <Button
                onClick={() => saveMutation.mutate({ databaseUrl, databasePassword })}
                disabled={!databaseUrl || !databasePassword || saveMutation.isPending}
                data-testid="button-save-supabase-url"
              >
                {saveMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Connecter
              </Button>
              {config?.hasStoredUrl && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button 
                      variant="outline" 
                      className="text-destructive border-destructive/50"
                      data-testid="button-delete-supabase-config"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Supprimer
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Supprimer la configuration Supabase ?</AlertDialogTitle>
                      <AlertDialogDescription>
                        L'URL de la base de données sera retirée. Vous pourrez la reconfigurer plus tard.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Annuler</AlertDialogCancel>
                      <AlertDialogAction onClick={() => deleteMutation.mutate()}>
                        Supprimer
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </div>
        )}
        
        <p className="text-sm text-muted-foreground">
          Supabase stocke vos labels, documents et les emails traités par le workflow d'IA.
        </p>
      </CardContent>
    </Card>
  );
}

function OpenAIConfigCard() {
  const { toast } = useToast();
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  
  const { data: config, isLoading, refetch } = useQuery<{
    configured: boolean;
    hasStoredKey: boolean;
    hasEnvKey: boolean;
    source: string;
  }>({
    queryKey: ["/api/openai/config"],
  });

  const saveMutation = useMutation({
    mutationFn: async (data: { apiKey: string }) => {
      const res = await fetch("/api/openai/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Erreur de configuration");
      }
      return json;
    },
    onSuccess: () => {
      toast({ title: "Clé API sauvegardée", description: "La clé OpenAI a été enregistrée avec succès." });
      refetch();
      setApiKey("");
      setShowConfig(false);
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/openai/config", { method: "DELETE" });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Clé supprimée", description: "La clé API a été retirée." });
      refetch();
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-purple-500" />
          OpenAI (Boost IA)
        </CardTitle>
        <CardDescription>
          Clé API pour la fonctionnalité d'amélioration automatique des messages
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : config?.configured ? (
              <>
                <CheckCircle className="h-5 w-5 text-green-500" />
                <div>
                  <span className="text-green-600 font-medium">Configuré</span>
                  <span className="text-sm text-muted-foreground ml-2">
                    ({config.source === "database" ? "clé stockée" : "variable d'environnement"})
                  </span>
                </div>
              </>
            ) : (
              <>
                <XCircle className="h-5 w-5 text-amber-500" />
                <span className="text-amber-600 font-medium">Non configuré</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => window.open("https://platform.openai.com/api-keys", "_blank")}
              data-testid="button-open-openai"
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              Obtenir une clé
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setShowConfig(!showConfig)}
              data-testid="button-toggle-openai-config"
            >
              <Settings className="h-4 w-4 mr-2" />
              {showConfig ? "Masquer" : "Configurer"}
            </Button>
          </div>
        </div>

        {showConfig && (
          <div className="space-y-4 pt-4 border-t">
            <div className="bg-muted/50 p-4 rounded-lg space-y-3">
              <h4 className="font-medium text-sm">Comment obtenir une clé API OpenAI</h4>
              <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
                <li>Créez un compte sur <a href="https://platform.openai.com" target="_blank" rel="noopener" className="underline" data-testid="link-openai-platform">platform.openai.com</a></li>
                <li>Allez dans "API Keys" dans votre profil</li>
                <li>Cliquez "Create new secret key"</li>
                <li>Copiez la clé générée (elle commence par "sk-")</li>
                <li>Collez-la ci-dessous et cliquez Sauvegarder</li>
              </ol>
              <div className="mt-3 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                <p className="text-sm text-blue-700 dark:text-blue-400">
                  <strong>Note :</strong> La clé est stockée de façon sécurisée dans votre base de données. 
                  Elle n'est jamais exposée côté client.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Clé API OpenAI</Label>
              <div className="flex gap-2 items-center flex-wrap">
                <Input 
                  type={showKey ? "text" : "password"}
                  value={apiKey} 
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={config?.hasStoredKey ? "••••••••••••• (déjà configurée)" : "sk-..."}
                  className="flex-1 min-w-[200px]"
                  data-testid="input-openai-api-key"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowKey(!showKey)}
                  data-testid="button-toggle-key-visibility"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button 
                onClick={() => saveMutation.mutate({ apiKey })}
                disabled={saveMutation.isPending || !apiKey.trim()}
                data-testid="button-save-openai-key"
              >
                {saveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                Sauvegarder
              </Button>
              
              {config?.hasStoredKey && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button 
                      variant="outline" 
                      className="text-destructive border-destructive/50"
                      data-testid="button-delete-openai-key"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Supprimer la clé
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Supprimer la clé API ?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Le Boost IA ne fonctionnera plus jusqu'à ce que vous ajoutiez une nouvelle clé.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel data-testid="button-cancel-delete-openai">Annuler</AlertDialogCancel>
                      <AlertDialogAction 
                        onClick={() => deleteMutation.mutate()}
                        data-testid="button-confirm-delete-openai"
                      >
                        Supprimer
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </div>
        )}

        {!config?.configured && !showConfig && (
          <p className="text-sm text-amber-600">
            Configurez une clé API OpenAI pour utiliser la fonctionnalité Boost IA.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function LabelsSection() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingLabel, setEditingLabel] = useState<LabelType | null>(null);
  const [formData, setFormData] = useState({ name: "", description: "", color: "#3B82F6" });

  const { data: labels = [], isLoading } = useQuery<LabelType[]>({
    queryKey: ["/api/labels"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; description: string; color: string }) => {
      return apiRequest("POST", "/api/labels", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/labels"] });
      queryClient.invalidateQueries({ queryKey: ["/api/labels/email-counts"] });
      toast({ title: "Label créé", description: "Le label a été ajouté avec succès." });
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de créer le label.", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<LabelType> }) => {
      return apiRequest("PATCH", `/api/labels/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/labels"] });
      queryClient.invalidateQueries({ queryKey: ["/api/labels/email-counts"] });
      toast({ title: "Label mis à jour", description: "Les modifications ont été enregistrées." });
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de mettre à jour le label.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/labels/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/labels"] });
      queryClient.invalidateQueries({ queryKey: ["/api/labels/email-counts"] });
      toast({ title: "Label supprimé", description: "Le label a été supprimé." });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de supprimer le label.", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({ name: "", description: "", color: "#3B82F6" });
    setEditingLabel(null);
    setIsDialogOpen(false);
  };

  const handleEdit = (label: LabelType) => {
    setEditingLabel(label);
    setFormData({
      name: label.name,
      description: label.description || "",
      color: label.color || "#3B82F6",
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      toast({ title: "Erreur", description: "Le nom est requis.", variant: "destructive" });
      return;
    }
    if (!formData.description.trim()) {
      toast({ title: "Erreur", description: "La description est requise.", variant: "destructive" });
      return;
    }

    if (editingLabel) {
      updateMutation.mutate({ id: editingLabel.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-5 w-5 text-muted-foreground" />
              Gestion des labels
            </CardTitle>
            <CardDescription>
              Créez, modifiez ou supprimez les labels utilisés pour catégoriser les emails
            </CardDescription>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) resetForm(); setIsDialogOpen(open); }}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-label">
                <Plus className="h-4 w-4 mr-2" />
                Ajouter un label
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingLabel ? "Modifier le label" : "Nouveau label"}</DialogTitle>
                <DialogDescription>
                  {editingLabel ? "Modifiez les informations du label" : "Créez un nouveau label pour catégoriser vos emails"}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Nom *</Label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Ex: URGENT, REFUND, COMPLAINT..."
                    data-testid="input-label-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Description *</Label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Décrivez ce que représente ce label pour aider l'IA à catégoriser les emails..."
                    rows={3}
                    data-testid="input-label-description"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Couleur</Label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { color: "#3B82F6", name: "Bleu" },
                      { color: "#10B981", name: "Vert" },
                      { color: "#F59E0B", name: "Orange" },
                      { color: "#EF4444", name: "Rouge" },
                      { color: "#8B5CF6", name: "Violet" },
                      { color: "#EC4899", name: "Rose" },
                      { color: "#6366F1", name: "Indigo" },
                      { color: "#14B8A6", name: "Turquoise" },
                      { color: "#6B7280", name: "Gris" },
                    ].map((preset) => (
                      <button
                        key={preset.color}
                        type="button"
                        onClick={() => setFormData({ ...formData, color: preset.color })}
                        className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${
                          formData.color === preset.color ? "border-foreground ring-2 ring-offset-2 ring-primary" : "border-transparent"
                        }`}
                        style={{ backgroundColor: preset.color }}
                        title={preset.name}
                        data-testid={`color-${preset.color}`}
                      />
                    ))}
                  </div>
                  <div 
                    className="mt-2 h-6 px-3 rounded-full inline-flex items-center text-white text-sm font-medium"
                    style={{ backgroundColor: formData.color }}
                  >
                    {formData.name || "Aperçu"}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={resetForm}>
                  Annuler
                </Button>
                <Button 
                  onClick={handleSubmit}
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-submit-label"
                >
                  {(createMutation.isPending || updateMutation.isPending) && (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  )}
                  {editingLabel ? "Enregistrer" : "Créer"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : labels.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Tag className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>Aucun label pour le moment</p>
            <p className="text-sm">Créez votre premier label pour commencer</p>
          </div>
        ) : (
          <div className="space-y-3">
            {labels.map((label) => (
              <div 
                key={label.id} 
                className="flex items-center justify-between p-4 rounded-lg border bg-card hover-elevate"
                data-testid={`label-item-${label.id}`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div 
                    className="w-4 h-4 rounded-full shrink-0"
                    style={{ backgroundColor: label.color || "#3B82F6" }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{label.name}</div>
                    {label.description && (
                      <p className="text-sm text-muted-foreground truncate">{label.description}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-4">
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={() => handleEdit(label)}
                    data-testid={`button-edit-label-${label.id}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button 
                        variant="ghost" 
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        data-testid={`button-delete-label-${label.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Supprimer ce label ?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Cette action est irréversible. Le label "{label.name}" sera définitivement supprimé.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Annuler</AlertDialogCancel>
                        <AlertDialogAction 
                          onClick={() => deleteMutation.mutate(label.id)}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          Supprimer
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DocumentsSection() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingDocument, setEditingDocument] = useState<CompanyDocument | null>(null);
  const [formData, setFormData] = useState({ title: "", content: "", type: "faq", category: "" });

  const { data: documents = [], isLoading } = useQuery<CompanyDocument[]>({
    queryKey: ["/api/documents"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: { title: string; content: string; type: string; category?: string }) => {
      return apiRequest("POST", "/api/documents", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      toast({ title: "Document créé", description: "Le document a été ajouté avec succès." });
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de créer le document.", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<CompanyDocument> }) => {
      return apiRequest("PATCH", `/api/documents/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      toast({ title: "Document mis à jour", description: "Les modifications ont été enregistrées." });
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de mettre à jour le document.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/documents/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      toast({ title: "Document supprimé", description: "Le document a été supprimé." });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de supprimer le document.", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({ title: "", content: "", type: "faq", category: "" });
    setEditingDocument(null);
    setIsDialogOpen(false);
  };

  const handleEdit = (doc: CompanyDocument) => {
    setEditingDocument(doc);
    setFormData({
      title: doc.title,
      content: doc.content,
      type: doc.type,
      category: doc.category || "",
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.title || !formData.content) {
      toast({ title: "Erreur", description: "Le titre et le contenu sont requis.", variant: "destructive" });
      return;
    }

    if (editingDocument) {
      updateMutation.mutate({ id: editingDocument.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const getTypeLabel = (type: string) => {
    const types: Record<string, string> = {
      faq: "FAQ",
      policy: "Politique",
      template: "Modèle",
      guide: "Guide",
      other: "Autre",
    };
    return types[type] || type;
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      faq: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
      policy: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
      template: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
      guide: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
      other: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
    };
    return colors[type] || colors.other;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">Documents de l'entreprise</h3>
          <p className="text-sm text-muted-foreground">
            Ces documents sont utilisés par l'IA pour répondre aux emails
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) resetForm(); else setIsDialogOpen(true); }}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-document">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter un document
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingDocument ? "Modifier le document" : "Nouveau document"}
              </DialogTitle>
              <DialogDescription>
                {editingDocument 
                  ? "Modifiez les informations du document"
                  : "Ajoutez un document texte qui sera utilisé par l'IA pour répondre aux emails"
                }
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="title">Titre</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Ex: Politique de retour"
                  data-testid="input-document-title"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="type">Type</Label>
                  <Select
                    value={formData.type}
                    onValueChange={(value) => setFormData({ ...formData, type: value })}
                  >
                    <SelectTrigger data-testid="select-document-type">
                      <SelectValue placeholder="Sélectionner un type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="faq">FAQ</SelectItem>
                      <SelectItem value="policy">Politique</SelectItem>
                      <SelectItem value="template">Modèle de réponse</SelectItem>
                      <SelectItem value="guide">Guide</SelectItem>
                      <SelectItem value="other">Autre</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category">Catégorie (optionnel)</Label>
                  <Input
                    id="category"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    placeholder="Ex: Retours, Livraison"
                    data-testid="input-document-category"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="content">Contenu</Label>
                <Textarea
                  id="content"
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Entrez le contenu du document ici..."
                  className="min-h-[200px]"
                  data-testid="textarea-document-content"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={resetForm}>
                Annuler
              </Button>
              <Button 
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
                data-testid="button-save-document"
              >
                {(createMutation.isPending || updateMutation.isPending) && (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                )}
                {editingDocument ? "Enregistrer" : "Créer"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : documents.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Aucun document</h3>
            <p className="text-muted-foreground text-center mb-4">
              Ajoutez des documents pour que l'IA puisse les utiliser<br />
              lors de la rédaction des réponses aux emails.
            </p>
            <Button onClick={() => setIsDialogOpen(true)} data-testid="button-add-first-document">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter votre premier document
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => (
            <Card key={doc.id} className="hover-elevate" data-testid={`document-item-${doc.id}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <h4 className="font-medium truncate">{doc.title}</h4>
                      <Badge className={getTypeColor(doc.type)} variant="secondary">
                        {getTypeLabel(doc.type)}
                      </Badge>
                      {doc.category && (
                        <Badge variant="outline">{doc.category}</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {doc.content}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      Créé le {doc.createdAt && format(new Date(doc.createdAt), "d MMM yyyy", { locale: fr })}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button 
                      variant="ghost" 
                      size="icon"
                      onClick={() => handleEdit(doc)}
                      data-testid={`button-edit-document-${doc.id}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          data-testid={`button-delete-document-${doc.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Supprimer le document ?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Cette action est irréversible. Le document "{doc.title}" sera définitivement supprimé.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Annuler</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteMutation.mutate(doc.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Supprimer
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
