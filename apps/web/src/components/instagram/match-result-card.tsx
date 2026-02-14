import { AlertTriangle, CheckCircle2, Lightbulb } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";

interface MatchResultProps {
  fitScore: number;
  reasoning: string;
  strengths: string[] | null;
  weaknesses: string[] | null;
  recommendations: string[] | null;
}

const getScoreColor = (score: number) => {
  if (score >= 75) {
    return "text-green-500";
  }
  if (score >= 50) {
    return "text-yellow-500";
  }
  return "text-red-500";
};

const getProgressColor = (score: number) => {
  if (score >= 75) {
    return "[&>div]:bg-green-500";
  }
  if (score >= 50) {
    return "[&>div]:bg-yellow-500";
  }
  return "[&>div]:bg-red-500";
};

export function MatchResultCard({
  fitScore,
  reasoning,
  strengths,
  weaknesses,
  recommendations,
}: MatchResultProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Match Analysis</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="text-muted-foreground text-sm">Fit Score</span>
            <span className={`font-bold text-4xl ${getScoreColor(fitScore)}`}>
              {fitScore}
              <span className="font-normal text-lg text-muted-foreground">
                /100
              </span>
            </span>
          </div>
          <Progress className={getProgressColor(fitScore)} value={fitScore} />
        </div>

        <div className="space-y-2">
          <h4 className="font-medium text-sm">Summary</h4>
          <p className="text-muted-foreground text-sm leading-relaxed">
            {reasoning}
          </p>
        </div>

        <Separator />

        {strengths?.length ? (
          <div className="space-y-2">
            <h4 className="flex items-center gap-2 font-medium text-sm">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              Strengths
            </h4>
            <ul className="space-y-1">
              {strengths.map((s) => (
                <li className="text-muted-foreground text-sm" key={s}>
                  {s}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {weaknesses?.length ? (
          <div className="space-y-2">
            <h4 className="flex items-center gap-2 font-medium text-sm">
              <AlertTriangle className="h-4 w-4 text-yellow-500" />
              Weaknesses
            </h4>
            <ul className="space-y-1">
              {weaknesses.map((w) => (
                <li className="text-muted-foreground text-sm" key={w}>
                  {w}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {recommendations?.length ? (
          <div className="space-y-2">
            <h4 className="flex items-center gap-2 font-medium text-sm">
              <Lightbulb className="h-4 w-4 text-blue-500" />
              Recommendations
            </h4>
            <ul className="space-y-1">
              {recommendations.map((r) => (
                <li className="text-muted-foreground text-sm" key={r}>
                  {r}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
