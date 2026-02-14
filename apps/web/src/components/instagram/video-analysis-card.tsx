import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Film,
  Lightbulb,
  Music,
  Speech,
  TrendingUp,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";

interface VideoAnalysisCardProps {
  contentSummary: string | null;
  topics: string[] | null;
  visualElements: string[] | null;
  audioAnalysis: {
    hasSpeech: boolean;
    hasMusic: boolean;
    tone: string;
    language: string;
  } | null;
  engagementPrediction: {
    score: number;
    reasoning: string;
  } | null;
  contentStyle: {
    format: string;
    pacing: string;
    production: string;
  } | null;
  brandFitScore?: number | null;
  brandFitReasoning?: string | null;
  brandFitStrengths?: string[] | null;
  brandFitWeaknesses?: string[] | null;
  brandFitRecommendations?: string[] | null;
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

export function VideoAnalysisCard({
  contentSummary,
  topics,
  visualElements,
  audioAnalysis,
  engagementPrediction,
  contentStyle,
  brandFitScore,
  brandFitReasoning,
  brandFitStrengths,
  brandFitWeaknesses,
  brandFitRecommendations,
}: VideoAnalysisCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Film className="h-5 w-5" />
          Video Analysis Results
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {contentSummary && (
          <div className="space-y-2">
            <h4 className="font-medium text-sm">Content Summary</h4>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {contentSummary}
            </p>
          </div>
        )}

        {topics?.length ? (
          <div className="space-y-2">
            <h4 className="font-medium text-sm">Topics</h4>
            <div className="flex flex-wrap gap-2">
              {topics.map((topic) => (
                <Badge key={topic} variant="secondary">
                  {topic}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        {visualElements?.length ? (
          <div className="space-y-2">
            <h4 className="flex items-center gap-2 font-medium text-sm">
              <Eye className="h-4 w-4" />
              Visual Elements
            </h4>
            <div className="flex flex-wrap gap-2">
              {visualElements.map((element) => (
                <Badge key={element} variant="outline">
                  {element}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        {audioAnalysis && (
          <div className="space-y-2">
            <h4 className="font-medium text-sm">Audio Analysis</h4>
            <div className="flex flex-wrap gap-3 text-muted-foreground text-sm">
              {audioAnalysis.hasSpeech && (
                <span className="flex items-center gap-1">
                  <Speech className="h-3.5 w-3.5" /> Speech
                </span>
              )}
              {audioAnalysis.hasMusic && (
                <span className="flex items-center gap-1">
                  <Music className="h-3.5 w-3.5" /> Music
                </span>
              )}
              <span>Tone: {audioAnalysis.tone}</span>
              <span>Language: {audioAnalysis.language}</span>
            </div>
          </div>
        )}

        {engagementPrediction && (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <h4 className="flex items-center gap-2 font-medium text-sm">
                <TrendingUp className="h-4 w-4" />
                Engagement Prediction
              </h4>
              <span
                className={`font-bold text-2xl ${getScoreColor(engagementPrediction.score)}`}
              >
                {engagementPrediction.score}
                <span className="font-normal text-muted-foreground text-sm">
                  /100
                </span>
              </span>
            </div>
            <Progress
              className={getProgressColor(engagementPrediction.score)}
              value={engagementPrediction.score}
            />
            <p className="text-muted-foreground text-sm">
              {engagementPrediction.reasoning}
            </p>
          </div>
        )}

        {contentStyle && (
          <div className="space-y-2">
            <h4 className="font-medium text-sm">Content Style</h4>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Format</span>
                <p className="font-medium">{contentStyle.format}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Pacing</span>
                <p className="font-medium">{contentStyle.pacing}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Production</span>
                <p className="font-medium">{contentStyle.production}</p>
              </div>
            </div>
          </div>
        )}

        {brandFitScore != null && (
          <>
            <Separator />

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-muted-foreground text-sm">
                    Brand Fit Score
                  </span>
                  <span
                    className={`font-bold text-4xl ${getScoreColor(brandFitScore)}`}
                  >
                    {brandFitScore}
                    <span className="font-normal text-lg text-muted-foreground">
                      /100
                    </span>
                  </span>
                </div>
                <Progress
                  className={getProgressColor(brandFitScore)}
                  value={brandFitScore}
                />
              </div>

              {brandFitReasoning && (
                <div className="space-y-2">
                  <h4 className="font-medium text-sm">Summary</h4>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {brandFitReasoning}
                  </p>
                </div>
              )}

              {brandFitStrengths?.length ? (
                <div className="space-y-2">
                  <h4 className="flex items-center gap-2 font-medium text-sm">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    Strengths
                  </h4>
                  <ul className="space-y-1">
                    {brandFitStrengths.map((s) => (
                      <li className="text-muted-foreground text-sm" key={s}>
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {brandFitWeaknesses?.length ? (
                <div className="space-y-2">
                  <h4 className="flex items-center gap-2 font-medium text-sm">
                    <AlertTriangle className="h-4 w-4 text-yellow-500" />
                    Weaknesses
                  </h4>
                  <ul className="space-y-1">
                    {brandFitWeaknesses.map((w) => (
                      <li className="text-muted-foreground text-sm" key={w}>
                        {w}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {brandFitRecommendations?.length ? (
                <div className="space-y-2">
                  <h4 className="flex items-center gap-2 font-medium text-sm">
                    <Lightbulb className="h-4 w-4 text-blue-500" />
                    Recommendations
                  </h4>
                  <ul className="space-y-1">
                    {brandFitRecommendations.map((r) => (
                      <li className="text-muted-foreground text-sm" key={r}>
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
