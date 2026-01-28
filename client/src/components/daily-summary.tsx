import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { AISummary } from "@shared/schema";

interface DailySummaryProps {
  data: AISummary[];
  isLoading: boolean;
}

function SummaryIcon({ type }: { type: AISummary["type"] }) {
  switch (type) {
    case "positive":
      return <TrendingUp className="w-5 h-5 text-success" />;
    case "negative":
      return <TrendingDown className="w-5 h-5 text-destructive" />;
    default:
      return <Minus className="w-5 h-5 text-muted-foreground" />;
  }
}

export function DailySummary({ data, isLoading }: DailySummaryProps) {
  if (isLoading) {
    return (
      <Card className="border border-border/50 bg-card/80 backdrop-blur-sm">
        <CardHeader>
          <Skeleton className="h-6 w-36" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border border-border/50 bg-card/80 backdrop-blur-sm" data-testid="daily-summary">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold text-foreground">
          Résumé IA du Jour
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {data.map((item, index) => (
          <div 
            key={index} 
            className={`p-3 rounded-lg border ${
              item.type === "positive" 
                ? "bg-success/5 border-success/20" 
                : item.type === "negative"
                ? "bg-destructive/5 border-destructive/20"
                : "bg-muted/50 border-border"
            }`}
            data-testid={`summary-item-${index}`}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5">
                <SummaryIcon type={item.type} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium ${
                  item.type === "positive" 
                    ? "text-success" 
                    : item.type === "negative"
                    ? "text-destructive"
                    : "text-foreground"
                }`}>
                  {item.title}
                </p>
                <p className="text-sm text-muted-foreground mt-0.5 leading-relaxed">
                  {item.description}
                </p>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
