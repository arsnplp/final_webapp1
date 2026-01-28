import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import type { WeeklyVolume } from "@shared/schema";

interface EmailVolumeChartProps {
  data: WeeklyVolume[];
  isLoading: boolean;
}

const CHART_COLORS = {
  achats: "hsl(142, 76%, 45%)",
  autres: "hsl(220, 15%, 70%)",
  commandes: "hsl(36, 90%, 55%)",
  remboursements: "hsl(263, 86%, 60%)",
  support: "hsl(200, 80%, 55%)",
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card border border-border rounded-lg shadow-lg p-3">
        <p className="text-sm font-medium text-foreground mb-2">{label}</p>
        {payload.map((entry: any, index: number) => (
          <div key={index} className="flex items-center gap-2 text-sm">
            <div 
              className="w-3 h-3 rounded-full" 
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground capitalize">{entry.dataKey}:</span>
            <span className="font-medium text-foreground">{entry.value}</span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

export function EmailVolumeChart({ data, isLoading }: EmailVolumeChartProps) {
  if (isLoading) {
    return (
      <Card className="border border-border/50 bg-card/80 backdrop-blur-sm">
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[300px] w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border border-border/50 bg-card/80 backdrop-blur-sm" data-testid="email-volume-chart">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold text-foreground">
          Volume d'Emails Hebdomadaire
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis 
                dataKey="day" 
                axisLine={false}
                tickLine={false}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
              />
              <YAxis 
                axisLine={false}
                tickLine={false}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "hsl(var(--muted) / 0.3)" }} />
              <Bar dataKey="achats" stackId="a" fill={CHART_COLORS.achats} radius={[0, 0, 0, 0]} />
              <Bar dataKey="autres" stackId="a" fill={CHART_COLORS.autres} radius={[0, 0, 0, 0]} />
              <Bar dataKey="commandes" stackId="a" fill={CHART_COLORS.commandes} radius={[0, 0, 0, 0]} />
              <Bar dataKey="remboursements" stackId="a" fill={CHART_COLORS.remboursements} radius={[0, 0, 0, 0]} />
              <Bar dataKey="support" stackId="a" fill={CHART_COLORS.support} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-wrap gap-4 mt-4 justify-center">
          {Object.entries(CHART_COLORS).map(([key, color]) => (
            <div key={key} className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
              <span className="text-sm text-muted-foreground capitalize">{key}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
