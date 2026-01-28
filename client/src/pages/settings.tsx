import { useState } from "react";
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
  Link2
} from "lucide-react";
import type { CompanyDocument } from "@shared/schema";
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
          <TabsTrigger value="documents" className="gap-2" data-testid="tab-documents">
            <FileText className="h-4 w-4" />
            Documents
          </TabsTrigger>
        </TabsList>

        <TabsContent value="integrations">
          <IntegrationsSection />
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
  
  const { data: status, isLoading, refetch } = useQuery<{
    gmail: { connected: boolean };
    supabase: { connected: boolean };
  }>({
    queryKey: ["/api/integrations/status"],
  });

  const testGmailMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/gmail/status");
      return res.json();
    },
    onSuccess: (data) => {
      if (data.connected) {
        toast({ title: "Gmail connecté", description: "La connexion Gmail fonctionne correctement." });
      } else {
        toast({ title: "Gmail non connecté", description: data.error || "Impossible de se connecter à Gmail.", variant: "destructive" });
      }
      refetch();
    },
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-red-500" />
            Gmail
          </CardTitle>
          <CardDescription>
            Synchronisez vos emails depuis Gmail pour les gérer dans l'application
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              ) : status?.gmail?.connected ? (
                <>
                  <CheckCircle className="h-5 w-5 text-green-500" />
                  <span className="text-green-600 font-medium">Connecté</span>
                </>
              ) : (
                <>
                  <XCircle className="h-5 w-5 text-red-500" />
                  <span className="text-red-600 font-medium">Non connecté</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => testGmailMutation.mutate()}
                disabled={testGmailMutation.isPending}
                data-testid="button-test-gmail"
              >
                {testGmailMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                Tester
              </Button>
              {status?.gmail?.connected ? (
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
                        Pour déconnecter Gmail, vous devez accéder aux paramètres d'intégration de Replit.
                        Cliquez sur "Continuer" pour ouvrir la page des intégrations.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Annuler</AlertDialogCancel>
                      <AlertDialogAction 
                        onClick={() => {
                          window.open("/__repl#integrations", "_blank");
                          toast({ 
                            title: "Page d'intégrations ouverte", 
                            description: "Cliquez sur Gmail puis sur 'Disconnect' pour déconnecter." 
                          });
                        }}
                      >
                        Continuer
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : (
                <Button 
                  variant="default" 
                  size="sm"
                  onClick={() => {
                    window.open("/__repl#integrations", "_blank");
                    toast({ 
                      title: "Page d'intégrations ouverte", 
                      description: "Connectez Gmail avec les permissions 'Lire les emails'." 
                    });
                  }}
                  data-testid="button-connect-gmail"
                >
                  <Link2 className="h-4 w-4 mr-2" />
                  Connecter
                </Button>
              )}
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-4">
            L'intégration Gmail permet de lire vos emails en temps réel. 
            Assurez-vous d'accorder la permission <strong>"Lire les emails"</strong> lors de la connexion.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5 text-emerald-500" />
            Supabase
          </CardTitle>
          <CardDescription>
            Base de données PostgreSQL hébergée pour stocker vos données
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              ) : status?.supabase?.connected ? (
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
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => window.open("https://supabase.com/dashboard", "_blank")}
                data-testid="button-open-supabase"
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                Ouvrir Supabase
              </Button>
              {status?.supabase?.connected ? (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="text-destructive border-destructive/50 hover:bg-destructive/10"
                      data-testid="button-disconnect-supabase"
                    >
                      <Unplug className="h-4 w-4 mr-2" />
                      Déconnecter
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Déconnecter Supabase ?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Pour déconnecter Supabase, vous devez supprimer la variable SUPABASE_DATABASE_URL 
                        dans les secrets de votre projet Replit.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Annuler</AlertDialogCancel>
                      <AlertDialogAction 
                        onClick={() => {
                          window.open("/__repl#secrets", "_blank");
                          toast({ 
                            title: "Page des secrets ouverte", 
                            description: "Supprimez SUPABASE_DATABASE_URL pour déconnecter." 
                          });
                        }}
                      >
                        Ouvrir les secrets
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : (
                <Button 
                  variant="default" 
                  size="sm"
                  onClick={() => {
                    window.open("/__repl#secrets", "_blank");
                    toast({ 
                      title: "Page des secrets ouverte", 
                      description: "Ajoutez SUPABASE_DATABASE_URL pour connecter Supabase." 
                    });
                  }}
                  data-testid="button-connect-supabase"
                >
                  <Link2 className="h-4 w-4 mr-2" />
                  Configurer
                </Button>
              )}
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-4">
            Supabase fournit une base de données PostgreSQL externe. 
            Ajoutez la variable <strong>SUPABASE_DATABASE_URL</strong> dans vos secrets pour l'utiliser.
          </p>
        </CardContent>
      </Card>
    </div>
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
