"use client";

import React from "react";
import { Inbox, CheckCircle, Clock, AlertTriangle } from "lucide-react";
import clsx from "clsx";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmailVolumeChart } from "@/components/features/dashboard/EmailVolumeChart";
import { CategoryChart } from "@/components/features/dashboard/CategoryChart";
import { DailySummary } from "@/components/features/dashboard/DailySummary";

export default function Dashboard() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text-main">Tableau de Bord</h1>
        <div className="text-sm text-text-secondary">
          Dernière mise à jour: À l&apos;instant
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="Emails Entrants"
          value="47"
          trend="+15%"
          trendUp={true}
          icon={Inbox}
          iconColor="text-primary"
          bgColor="bg-primary/10"
        />
        <KPICard
          label="Traités"
          value="23"
          trend="-8%"
          trendUp={false}
          icon={CheckCircle}
          iconColor="text-success"
          bgColor="bg-success/10"
        />
        <KPICard
          label="Temps de Réponse Moy."
          value="8m"
          trend="+25%"
          trendUp={true}
          icon={Clock}
          iconColor="text-blue-500"
          bgColor="bg-blue-500/10"
        />
        <KPICard
          label="En Attente"
          value="12"
          trend="0%"
          trendUp={true}
          icon={AlertTriangle}
          iconColor="text-warning"
          bgColor="bg-warning/10"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <EmailVolumeChart />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Placeholder for potential other widgets */}
          </div>
        </div>

        <div className="space-y-6">
          <CategoryChart />
          <DailySummary />
        </div>
      </div>
    </div>
  );
}

interface KPICardProps {
  label: string;
  value: string;
  trend: string;
  trendUp: boolean;
  icon: React.ElementType;
  iconColor: string;
  bgColor: string;
}

function KPICard({ label, value, trend, trendUp, icon: Icon, iconColor, bgColor }: KPICardProps) {
  return (
    <Card className="flex flex-col justify-between h-[150px] relative overflow-hidden group hover:shadow-level-2 transition-all duration-300 border-none bg-white/50 backdrop-blur-md">
      {/* Background Gradient Blob */}
      <div className={clsx("absolute -right-6 -top-6 w-24 h-24 rounded-full opacity-10 blur-2xl transition-transform group-hover:scale-150", bgColor.replace('/10', ''))} />

      <div className="flex justify-between items-start mb-4 relative z-10">
        <div className={clsx("w-12 h-12 rounded-xl flex items-center justify-center transition-colors duration-300", bgColor)}>
          <Icon size={22} className={iconColor} />
        </div>
        <Badge variant={trendUp ? "success" : "danger"} className="shadow-sm">{trend}</Badge>
      </div>
      <div className="relative z-10">
        <h2 className="text-4xl font-bold text-text-main mb-1 tracking-tight">{value}</h2>
        <p className="text-sm font-medium text-text-secondary uppercase tracking-wide opacity-80">{label}</p>
      </div>
    </Card>
  );
}
