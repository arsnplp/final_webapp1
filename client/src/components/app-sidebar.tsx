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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LayoutDashboard,
  Inbox,
  Star,
  FileText,
  Send,
  AlertOctagon,
  Trash2,
  Plus,
  Settings,
  ChevronDown,
  ShoppingCart,
  RefreshCcw,
  Hash,
  HelpCircle,
  ChevronUp,
} from "lucide-react";
import type { Label, SidebarStats } from "@shared/schema";

const mainNavItems = [
  { title: "Tableau de Bord", url: "/", icon: LayoutDashboard, countKey: null },
  { title: "Boîte de réception", url: "/inbox", icon: Inbox, countKey: "inbox" },
  { title: "Favoris", url: "/favorites", icon: Star, countKey: "favorites" },
  { title: "Brouillons", url: "/drafts", icon: FileText, countKey: "drafts" },
  { title: "Envoyés", url: "/sent", icon: Send, countKey: "sent" },
  { title: "Spams", url: "/spam", icon: AlertOctagon, countKey: "spam" },
  { title: "Corbeille", url: "/trash", icon: Trash2, countKey: null },
];

const labelIcons: Record<string, React.ElementType> = {
  "shopping-cart": ShoppingCart,
  "refresh-ccw": RefreshCcw,
  "hash": Hash,
  "help-circle": HelpCircle,
};

export function AppSidebar() {
  const [location] = useLocation();
  
  const { data: stats, isLoading: statsLoading } = useQuery<SidebarStats>({
    queryKey: ["/api/sidebar/stats"],
  });

  const { data: labels, isLoading: labelsLoading } = useQuery<Label[]>({
    queryKey: ["/api/labels"],
  });

  return (
    <Sidebar className="border-r-0" data-testid="app-sidebar">
      <SidebarHeader className="p-4 border-b border-sidebar-border/30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-white font-bold text-lg">
            R
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold text-white truncate">Le Roi des Affaires</h2>
            <p className="text-xs text-white/70">Support E-commerce</p>
          </div>
        </div>
      </SidebarHeader>

      <div className="p-3">
        <Button 
          className="w-full justify-start gap-2 bg-white/90 text-primary"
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
                const count = item.countKey && stats ? (stats as any)[item.countKey] : null;
                
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      className={`text-white/90 ${isActive ? 'bg-white/20' : ''}`}
                      data-testid={`nav-item-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      <Link href={item.url}>
                        <item.icon size={18} />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                    {count !== null && count > 0 && (
                      <SidebarMenuBadge className="bg-white/20 text-white text-xs">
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
          <SidebarGroupLabel className="text-white/60 text-xs uppercase tracking-wider flex items-center justify-between px-3">
            <span>Étiquettes</span>
            <Button 
              variant="ghost" 
              size="icon" 
              className="text-white/60"
              data-testid="button-add-label"
            >
              <Plus size={14} />
            </Button>
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {labelsLoading ? (
                <>
                  <SidebarMenuItem>
                    <Skeleton className="h-8 w-full bg-white/10" />
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <Skeleton className="h-8 w-full bg-white/10" />
                  </SidebarMenuItem>
                </>
              ) : (
                labels?.map((label) => {
                  const IconComponent = labelIcons[label.icon] || Hash;
                  return (
                    <SidebarMenuItem key={label.id}>
                      <SidebarMenuButton
                        asChild
                        className="text-white/90"
                        data-testid={`label-item-${label.name.toLowerCase().replace(/\s+/g, '-')}`}
                      >
                        <Link href={`/label/${label.id}`}>
                          <div 
                            className="w-2 h-2 rounded-full mr-1" 
                            style={{ backgroundColor: label.color }}
                          />
                          <IconComponent size={16} />
                          <span>{label.name}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/30 p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton 
              className="text-white/80"
              data-testid="nav-item-reduce"
            >
              <ChevronUp size={18} />
              <span>Réduire</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton 
              asChild
              className="text-white/80"
              data-testid="nav-item-settings"
            >
              <Link href="/settings">
                <Settings size={18} />
                <span>Paramètres</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
