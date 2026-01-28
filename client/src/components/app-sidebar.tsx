import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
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
import { ComposeEmailDialog } from "@/components/compose-email-dialog";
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

export function AppSidebar() {
  const [location] = useLocation();
  const [composeOpen, setComposeOpen] = useState(false);
  
  const { data: stats, isLoading: statsLoading } = useQuery<SidebarStats>({
    queryKey: ["/api/sidebar/stats"],
  });

  const { data: labels, isLoading: labelsLoading } = useQuery<Label[]>({
    queryKey: ["/api/labels"],
  });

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
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-5 w-5"
              data-testid="button-add-label"
            >
              <Plus size={14} />
            </Button>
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
                    <SidebarMenuItem key={label.id}>
                      <SidebarMenuButton asChild>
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
                      {label.emailCount && label.emailCount > 0 && (
                        <SidebarMenuBadge>{label.emailCount}</SidebarMenuBadge>
                      )}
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
