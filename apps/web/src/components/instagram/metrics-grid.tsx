import { CalendarDays, Heart, MessageCircle, TrendingUp } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface MetricsGridProps {
  engagementRate: number | null;
  avgLikes: number | null;
  avgComments: number | null;
  postsPerWeek: number | null;
}

const formatNumber = (n: number | null) => {
  if (n === null) {
    return "N/A";
  }
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1)}M`;
  }
  if (n >= 1000) {
    return `${(n / 1000).toFixed(1)}K`;
  }
  return n.toFixed(0);
};

export function MetricsGrid({
  engagementRate,
  avgLikes,
  avgComments,
  postsPerWeek,
}: MetricsGridProps) {
  const metrics = [
    {
      label: "Engagement Rate",
      value: engagementRate !== null ? `${engagementRate.toFixed(2)}%` : "N/A",
      icon: TrendingUp,
    },
    {
      label: "Avg Likes",
      value: formatNumber(avgLikes),
      icon: Heart,
    },
    {
      label: "Avg Comments",
      value: formatNumber(avgComments),
      icon: MessageCircle,
    },
    {
      label: "Posts / Week",
      value: postsPerWeek !== null ? postsPerWeek.toFixed(1) : "N/A",
      icon: CalendarDays,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {metrics.map((metric) => (
        <Card key={metric.label} size="sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="font-medium text-muted-foreground text-xs">
              {metric.label}
            </CardTitle>
            <metric.icon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="font-bold text-2xl">{metric.value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
