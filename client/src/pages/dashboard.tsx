import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Inbox, CheckCircle, Clock, AlertTriangle, TrendingUp, TrendingDown, RotateCcw, Calendar, Loader2 } from "lucide-react";
import type { DashboardStats, WeeklyVolume, CategoryDistribution, AISummary } from "@shared/schema";
import { EmailVolumeChart } from "@/components/email-volume-chart";
import { CategoryChart } from "@/components/category-chart";
import { DailySummary } from "@/components/daily-summary";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface KPICardProps {
  label: string;
  value: string;
  trend: number;
  icon: React.ElementType;
  iconBgClass: string;
  iconClass: string;
}

function KPICard({ label, value, trend, icon: Icon, iconBgClass, iconClass }: KPICardProps) {
  const isPositive = trend >= 0;
  const trendText = `${isPositive ? "+" : ""}${trend}%`;
  
  return (
    <Card className="relative overflow-visible group transition-all duration-300 border border-border/50 bg-card/80 backdrop-blur-sm" data-testid={`kpi-card-${label.toLowerCase().replace(/\s+/g, '-')}`}>
      <div className={`absolute -right-4 -top-4 w-20 h-20 rounded-full opacity-20 blur-2xl transition-transform duration-500 group-hover:scale-150 ${iconBgClass}`} />
      <CardContent className="pt-5 pb-5 relative z-10">
        <div className="flex justify-between items-start mb-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${iconBgClass}`}>
            <Icon size={22} className={iconClass} />
          </div>
          <Badge 
            variant="outline" 
            className={`text-xs font-medium ${isPositive ? 'text-success border-success/30 bg-success/10' : 'text-destructive border-destructive/30 bg-destructive/10'}`}
            data-testid={`trend-badge-${label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            {isPositive ? <TrendingUp size={12} className="mr-1" /> : <TrendingDown size={12} className="mr-1" />}
            {trendText}
          </Badge>
        </div>
        <div>
          <h2 className="text-4xl font-bold text-foreground mb-1 tracking-tight" data-testid={`kpi-value-${label.toLowerCase().replace(/\s+/g, '-')}`}>{value}</h2>
          <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide" data-testid={`kpi-label-${label.toLowerCase().replace(/\s+/g, '-')}`}>{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function KPICardSkeleton() {
  return (
    <Card className="border border-border/50 bg-card/80">
      <CardContent className="pt-5 pb-5">
        <div className="flex justify-between items-start mb-4">
          <Skeleton className="w-12 h-12 rounded-xl" />
          <Skeleton className="w-14 h-5 rounded-full" />
        </div>
        <div>
          <Skeleton className="h-10 w-20 mb-2" />
          <Skeleton className="h-4 w-32" />
        </div>
      </CardContent>
    </Card>
  );
}

interface DashboardPeriod {
  periodStart: string;
  daysRemaining: number;
  periodDays: number;
}

export default function Dashboard() {
  const { toast } = useToast();
  
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: weeklyVolume, isLoading: volumeLoading } = useQuery<WeeklyVolume[]>({
    queryKey: ["/api/dashboard/weekly-volume"],
  });

  const { data: categories, isLoading: categoriesLoading } = useQuery<CategoryDistribution[]>({
    queryKey: ["/api/dashboard/categories"],
  });

  const { data: summary, isLoading: summaryLoading } = useQuery<AISummary[]>({
    queryKey: ["/api/dashboard/summary"],
  });

  const { data: period } = useQuery<DashboardPeriod>({
    queryKey: ["/api/dashboard/period"],
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/dashboard/reset");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/weekly-volume"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/categories"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/period"] });
      toast({ 
        title: "Statistiques réinitialisées", 
        description: "Une nouvelle période de 30 jours a commencé." 
      });
    },
    onError: () => {
      toast({ 
        title: "Erreur", 
        description: "Impossible de réinitialiser les statistiques.", 
        variant: "destructive" 
      });
    },
  });

  const handleReset = () => {
    if (window.confirm("Êtes-vous sûr de vouloir réinitialiser les statistiques ? Cette action démarrera une nouvelle période de 30 jours.")) {
      resetMutation.mutate();
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('fr-FR', { 
      day: 'numeric', 
      month: 'long', 
      year: 'numeric' 
    });
  };

  return (
    <div className="space-y-6 p-6" data-testid="dashboard-page">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground" data-testid="dashboard-title">Tableau de Bord</h1>
          {period && (
            <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground" data-testid="period-info">
              <Calendar size={14} />
              <span>Période: {formatDate(period.periodStart)}</span>
              <Badge variant="outline" className="text-xs">
                {period.daysRemaining} jours restants
              </Badge>
            </div>
          )}
        </div>
        <Button 
          variant="outline" 
          size="sm"
          onClick={handleReset}
          disabled={resetMutation.isPending}
          data-testid="button-reset-stats"
        >
          {resetMutation.isPending ? (
            <Loader2 size={16} className="animate-spin mr-2" />
          ) : (
            <RotateCcw size={16} className="mr-2" />
          )}
          Réinitialiser
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="kpi-grid">
        {statsLoading ? (
          <>
            <KPICardSkeleton />
            <KPICardSkeleton />
            <KPICardSkeleton />
            <KPICardSkeleton />
          </>
        ) : stats ? (
          <>
            <KPICard
              label="Emails Entrants"
              value={stats.emailsEntrants.toString()}
              trend={stats.emailsEntrantsTrend}
              icon={Inbox}
              iconBgClass="bg-primary/10"
              iconClass="text-primary"
            />
            <KPICard
              label="Traités"
              value={stats.emailsTraites.toString()}
              trend={stats.emailsTraitesTrend}
              icon={CheckCircle}
              iconBgClass="bg-success/10"
              iconClass="text-success"
            />
            <KPICard
              label="Temps de Réponse Moy."
              value={`${stats.tempsReponseMoyen}m`}
              trend={stats.tempsReponseMoyenTrend}
              icon={Clock}
              iconBgClass="bg-chart-5/10"
              iconClass="text-chart-5"
            />
            <KPICard
              label="En Attente"
              value={stats.emailsEnAttente.toString()}
              trend={stats.emailsEnAttenteTrend}
              icon={AlertTriangle}
              iconBgClass="bg-warning/10"
              iconClass="text-warning"
            />
          </>
        ) : null}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <EmailVolumeChart data={weeklyVolume || []} isLoading={volumeLoading} />
        </div>
        <div className="space-y-6">
          <CategoryChart data={categories || []} isLoading={categoriesLoading} />
          <DailySummary data={summary || []} isLoading={summaryLoading} />
        </div>
      </div>
    </div>
  );
}
