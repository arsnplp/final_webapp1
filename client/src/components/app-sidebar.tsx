import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarMenuBadge,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label as FormLabel } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ComposeEmailDialog } from "@/components/compose-email-dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  LayoutDashboard,
  Inbox,
  Star,
  FileText,
  Send,
  Archive,
  AlertTriangle,
  Plus,
  Settings,
  ShoppingCart,
  Package,
  RotateCcw,
  Headphones,
  Tag,
  ChevronUp,
  Loader2,
  Trash2,
} from "lucide-react";
import type { Label, SidebarStats } from "@shared/schema";

const mainNavItems = [
  { title: "Tableau de Bord", url: "/", icon: LayoutDashboard, countKey: null },
  { title: "Boîte de réception", url: "/inbox", icon: Inbox, countKey: "inbox" },
  { title: "Favoris", url: "/starred", icon: Star, countKey: "starred" },
  { title: "À traiter", url: "/needs-review", icon: AlertTriangle, countKey: "needsReview" },
  { title: "Brouillons", url: "/drafts", icon: FileText, countKey: "drafts" },
  { title: "Envoyés", url: "/sent", icon: Send, countKey: "sent" },
  { title: "Archivés", url: "/archived", icon: Archive, countKey: "archived" },
];

const labelIcons: Record<string, React.ElementType> = {
  "shopping-cart": ShoppingCart,
  "package": Package,
  "rotate-ccw": RotateCcw,
  "headphones": Headphones,
  "tag": Tag,
};

const colorOptions = [
  { value: "#7B3FF2", label: "Violet" },
  { value: "#3B82F6", label: "Bleu" },
  { value: "#10B981", label: "Vert" },
  { value: "#F59E0B", label: "Orange" },
  { value: "#EF4444", label: "Rouge" },
  { value: "#EC4899", label: "Rose" },
  { value: "#6B7280", label: "Gris" },
];

export function AppSidebar() {
  const [location] = useLocation();
  const [composeOpen, setComposeOpen] = useState(false);
  const [labelDialogOpen, setLabelDialogOpen] = useState(false);
  const [labelForm, setLabelForm] = useState({ name: "", description: "", color: "#7B3FF2" });
  const { toast } = useToast();
  
  const { data: stats, isLoading: statsLoading } = useQuery<SidebarStats>({
    queryKey: ["/api/sidebar/stats"],
  });

  const { data: labels, isLoading: labelsLoading } = useQuery<Label[]>({
    queryKey: ["/api/labels"],
  });

  // Fetch dynamic email counts per label from Supabase
  const { data: labelEmailCounts } = useQuery<Record<string, number>>({
    queryKey: ["/api/labels/email-counts"],
  });

  const createLabelMutation = useMutation({
    mutationFn: async (data: { name: string; description: string; color: string }) => {
      return apiRequest("POST", "/api/labels", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/labels"] });
      queryClient.invalidateQueries({ queryKey: ["/api/labels/email-counts"] });
      toast({ title: "Étiquette créée", description: "L'étiquette a été ajoutée avec succès." });
      setLabelForm({ name: "", description: "", color: "#7B3FF2" });
      setLabelDialogOpen(false);
    },
    onError: (error: any) => {
      toast({ 
        title: "Erreur", 
        description: error?.message || "Impossible de créer l'étiquette.", 
        variant: "destructive" 
      });
    },
  });

  const deleteLabelMutation = useMutation({
    mutationFn: async (labelId: string) => {
      return apiRequest("DELETE", `/api/labels/${labelId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/labels"] });
      queryClient.invalidateQueries({ queryKey: ["/api/labels/email-counts"] });
      toast({ title: "Étiquette supprimée", description: "L'étiquette a été supprimée avec succès." });
    },
    onError: (error: any) => {
      toast({ 
        title: "Erreur", 
        description: error?.message || "Impossible de supprimer l'étiquette.", 
        variant: "destructive" 
      });
    },
  });

  const handleDeleteLabel = (labelId: string, labelName: string) => {
    if (window.confirm(`Êtes-vous sûr de vouloir supprimer l'étiquette "${labelName}" ?`)) {
      deleteLabelMutation.mutate(labelId);
    }
  };

  const handleCreateLabel = () => {
    if (!labelForm.name.trim()) {
      toast({ title: "Erreur", description: "Le nom est obligatoire.", variant: "destructive" });
      return;
    }
    if (!labelForm.description.trim()) {
      toast({ title: "Erreur", description: "La description est obligatoire.", variant: "destructive" });
      return;
    }
    createLabelMutation.mutate(labelForm);
  };

  return (
    <>
      <ComposeEmailDialog open={composeOpen} onOpenChange={setComposeOpen} />
      
      <Sidebar className="border-r border-sidebar-border" data-testid="app-sidebar">
        <SidebarHeader className="p-4 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-primary-foreground font-bold text-lg">
              R
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-semibold text-sidebar-foreground truncate">Le Roi des Affaires</h2>
              <p className="text-xs text-muted-foreground">Support E-commerce</p>
            </div>
          </div>
        </SidebarHeader>

        <div className="p-3">
          <Button 
            className="w-full justify-start gap-2"
            onClick={() => setComposeOpen(true)}
            data-testid="button-new-message"
          >
            <Plus size={18} />
            Nouveau message
          </Button>
        </div>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNavItems.map((item) => {
                const isActive = location === item.url;
                const count = item.countKey ? (stats as any)?.[item.countKey] : null;
                
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton 
                      asChild 
                      isActive={isActive}
                      className={isActive ? "bg-primary/10 text-primary border-l-2 border-primary" : ""}
                    >
                      <Link href={item.url} data-testid={`link-${item.url.replace("/", "") || "dashboard"}`}>
                        <item.icon size={18} />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                    {count !== null && count > 0 && (
                      <SidebarMenuBadge className="bg-primary/10 text-primary">
                        {count}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="flex items-center justify-between">
            <span>Étiquettes</span>
            <Dialog open={labelDialogOpen} onOpenChange={setLabelDialogOpen}>
              <DialogTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-5 w-5"
                  data-testid="button-add-label"
                >
                  <Plus size={14} />
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Nouvelle étiquette</DialogTitle>
                  <DialogDescription>
                    Créez une nouvelle étiquette pour catégoriser vos emails
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <FormLabel htmlFor="label-name">Nom *</FormLabel>
                    <Input
                      id="label-name"
                      value={labelForm.name}
                      onChange={(e) => setLabelForm({ ...labelForm, name: e.target.value })}
                      placeholder="Ex: Commandes urgentes"
                      data-testid="input-label-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <FormLabel htmlFor="label-description">Description *</FormLabel>
                    <Textarea
                      id="label-description"
                      value={labelForm.description}
                      onChange={(e) => setLabelForm({ ...labelForm, description: e.target.value })}
                      placeholder="Décrivez clairement à quoi sert cette étiquette..."
                      className="min-h-[80px]"
                      data-testid="input-label-description"
                    />
                    <p className="text-xs text-muted-foreground">
                      Une description claire aide l'IA à catégoriser les emails correctement
                    </p>
                  </div>
                  <div className="space-y-2">
                    <FormLabel>Couleur</FormLabel>
                    <div className="flex gap-2 flex-wrap">
                      {colorOptions.map((color) => (
                        <button
                          key={color.value}
                          type="button"
                          className={`w-8 h-8 rounded-full border-2 transition-all ${
                            labelForm.color === color.value 
                              ? "border-foreground scale-110" 
                              : "border-transparent hover:scale-105"
                          }`}
                          style={{ backgroundColor: color.value }}
                          onClick={() => setLabelForm({ ...labelForm, color: color.value })}
                          title={color.label}
                          data-testid={`color-${color.label.toLowerCase()}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setLabelForm({ name: "", description: "", color: "#7B3FF2" });
                      setLabelDialogOpen(false);
                    }}
                  >
                    Annuler
                  </Button>
                  <Button 
                    onClick={handleCreateLabel}
                    disabled={createLabelMutation.isPending}
                    data-testid="button-save-label"
                  >
                    {createLabelMutation.isPending && (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    )}
                    Créer
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {labelsLoading ? (
                [...Array(3)].map((_, i) => (
                  <SidebarMenuItem key={i}>
                    <div className="flex items-center gap-2 px-2 py-1.5">
                      <Skeleton className="w-3 h-3 rounded-full" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                  </SidebarMenuItem>
                ))
              ) : labels && labels.length > 0 ? (
                labels.filter(l => l.isActive).map((label) => {
                  const IconComponent = labelIcons[label.icon || "tag"] || Tag;
                  return (
                    <SidebarMenuItem key={label.id} className="group flex items-center gap-1">
                      <SidebarMenuButton asChild className="flex-1">
                        <Link 
                          href={`/label/${label.id}`}
                          data-testid={`link-label-${label.id}`}
                        >
                          <div 
                            className="w-3 h-3 rounded-full shrink-0" 
                            style={{ backgroundColor: label.color || "#3B82F6" }}
                          />
                          <span className="truncate">{label.name}</span>
                        </Link>
                      </SidebarMenuButton>
                      {labelEmailCounts && labelEmailCounts[label.id] > 0 && (
                        <SidebarMenuBadge className="mr-1" data-testid={`badge-count-${label.id}`}>
                          {labelEmailCounts[label.id]}
                        </SidebarMenuBadge>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="invisible group-hover:visible px-1 shrink-0"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleDeleteLabel(label.id, label.name);
                        }}
                        disabled={deleteLabelMutation.isPending}
                        data-testid={`button-delete-label-${label.id}`}
                      >
                        <Trash2 size={14} className="text-destructive" />
                      </Button>
                    </SidebarMenuItem>
                  );
                })
              ) : (
                <SidebarMenuItem>
                  <div className="px-2 py-1.5 text-xs text-muted-foreground">
                    Aucune étiquette
                  </div>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <button className="w-full" data-testid="button-collapse">
                <ChevronUp size={18} />
                <span>Réduire</span>
              </button>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link href="/settings" data-testid="link-settings">
                <Settings size={18} />
                <span>Paramètres</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
    </>
  );
}
