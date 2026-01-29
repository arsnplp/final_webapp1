import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Search,
  LayoutGrid,
  List,
  RefreshCw,
  Bell,
  Command,
  Loader2,
  User,
} from "lucide-react";

export function Header() {
  const { toast } = useToast();

  const { data: oauthStatus } = useQuery<{
    connected: boolean;
    email?: string;
    name?: string;
    picture?: string;
  }>({
    queryKey: ["/api/auth/google/status"],
  });

  const userEmail = oauthStatus?.email || "";
  const userName = oauthStatus?.name || (userEmail ? userEmail.split("@")[0] : "Utilisateur");
  const userPicture = oauthStatus?.picture || "";
  const userInitials = userName ? userName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() : "U";
  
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
      queryClient.invalidateQueries({ queryKey: ["/api/labels"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sidebar/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/categories"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de synchronisation",
        description: error.message || "Impossible de synchroniser Gmail",
        variant: "destructive",
      });
    },
  });

  return (
    <header className="h-16 border-b border-border flex items-center justify-between gap-4 px-4 bg-card/50 backdrop-blur-sm" data-testid="app-header">
      <div className="flex items-center gap-3 flex-wrap">
        <SidebarTrigger className="text-muted-foreground" data-testid="button-sidebar-toggle" />
        
        <div className="relative w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            type="search"
            placeholder="Rechercher..."
            className="pl-10 pr-12 bg-background border-border"
            data-testid="input-search"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-0.5 text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
            <Command size={12} />
            <span>K</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center border border-border rounded-lg overflow-hidden">
          <Button 
            variant="ghost" 
            size="icon" 
            className="rounded-none border-r border-border"
            data-testid="button-view-list"
          >
            <List size={18} />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            className="rounded-none"
            data-testid="button-view-grid"
          >
            <LayoutGrid size={18} />
          </Button>
        </div>

        <Button 
          variant="ghost" 
          size="icon"
          onClick={() => syncMutation.mutate()}
          disabled={syncMutation.isPending}
          data-testid="button-sync-gmail"
        >
          {syncMutation.isPending ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <RefreshCw size={18} />
          )}
        </Button>

        <Button 
          variant="ghost" 
          size="icon"
          data-testid="button-notifications"
        >
          <Bell size={18} />
        </Button>

        <div className="flex items-center gap-3 pl-2 border-l border-border ml-2">
          <Avatar className="h-9 w-9" data-testid="user-avatar">
            {userPicture && <AvatarImage src={userPicture} alt={userName} />}
            <AvatarFallback className="bg-primary text-primary-foreground text-sm font-medium">
              {oauthStatus?.connected ? userInitials : <User size={16} />}
            </AvatarFallback>
          </Avatar>
          <div className="hidden lg:block">
            <p className="text-sm font-medium text-foreground" data-testid="text-username">
              {oauthStatus?.connected ? userName : "Non connecté"}
            </p>
            <p className="text-xs text-muted-foreground">
              {oauthStatus?.connected ? userEmail : "Gmail non lié"}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
