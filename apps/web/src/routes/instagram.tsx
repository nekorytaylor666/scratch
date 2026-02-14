import { useMutation } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Download, Loader2 } from "lucide-react";
import { useState } from "react";

import { MatchResultCard } from "@/components/instagram/match-result-card";
import { ProductBriefForm } from "@/components/instagram/product-brief-form";
import { ProfileDashboard } from "@/components/instagram/profile-dashboard";
import { UsernameSearchForm } from "@/components/instagram/username-search-form";
import { VideoAnalysisCard } from "@/components/instagram/video-analysis-card";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { trpcClient } from "@/utils/trpc";

export const Route = createFileRoute("/instagram")({
  component: InstagramPage,
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (!session.data) {
      redirect({
        to: "/login",
        throw: true,
      });
    }
    return { session };
  },
});

type ProfileData = Awaited<
  ReturnType<typeof trpcClient.instagram.scrapeProfile.mutate>
>;

type MatchData = Awaited<
  ReturnType<typeof trpcClient.instagram.runMatching.mutate>
>;

type VideoAnalysisData = Awaited<
  ReturnType<typeof trpcClient.instagram.downloadAndAnalyzeVideos.mutate>
>;

function InstagramPage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [matchResult, setMatchResult] = useState<MatchData | null>(null);
  const [videoResults, setVideoResults] = useState<VideoAnalysisData>([]);
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);

  const scrapeMutation = useMutation({
    mutationFn: (username: string) =>
      trpcClient.instagram.scrapeProfile.mutate({ username }),
    onSuccess: (data) => {
      setProfile(data);
      setMatchResult(null);
      setVideoResults([]);
      setSelectedVideoId(null);
    },
  });

  const downloadVideosMutation = useMutation({
    mutationFn: (params: { profileId: string; username: string }) =>
      trpcClient.instagram.downloadAndAnalyzeVideos.mutate(params),
    onSuccess: (data) => {
      setVideoResults(data);
    },
  });

  const submitBriefAndMatch = useMutation({
    mutationFn: async (brief: {
      title: string;
      description: string;
      targetAudience?: string;
      category?: string;
    }) => {
      if (!profile) {
        throw new Error("No profile loaded");
      }

      const savedBrief = await trpcClient.instagram.submitBrief.mutate(brief);

      const result = await trpcClient.instagram.runMatching.mutate({
        profileId: profile.id,
        briefId: savedBrief.id,
      });

      return result;
    },
    onSuccess: (data) => {
      setMatchResult(data);
    },
  });

  const videoBrandFitMutation = useMutation({
    mutationFn: async (params: {
      videoAnalysisId: string;
      brief: {
        title: string;
        description: string;
        targetAudience?: string;
        category?: string;
      };
    }) => {
      const savedBrief = await trpcClient.instagram.submitBrief.mutate(
        params.brief
      );
      return trpcClient.instagram.runVideoBrandFit.mutate({
        videoAnalysisId: params.videoAnalysisId,
        briefId: savedBrief.id,
      });
    },
    onSuccess: (data) => {
      setVideoResults((prev) => prev.map((v) => (v.id === data.id ? data : v)));
    },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-8 p-6">
      <div>
        <h1 className="font-bold text-2xl">Instagram Analytics</h1>
        <p className="text-muted-foreground text-sm">
          Analyze an Instagram profile and match it with your product
        </p>
      </div>

      <UsernameSearchForm
        isLoading={scrapeMutation.isPending}
        onSearch={(username) => scrapeMutation.mutate(username)}
      />

      {scrapeMutation.error && (
        <div className="rounded bg-destructive/10 p-3 text-destructive text-sm">
          {scrapeMutation.error.message}
        </div>
      )}

      {profile && <ProfileDashboard profile={profile} />}

      {profile && (
        <div className="space-y-4">
          <Button
            className="w-full"
            disabled={downloadVideosMutation.isPending}
            onClick={() =>
              downloadVideosMutation.mutate({
                profileId: profile.id,
                username: profile.username,
              })
            }
            size="lg"
          >
            {downloadVideosMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Downloading & Analyzing Videos...
              </>
            ) : (
              <>
                <Download className="mr-2 h-5 w-5" />
                Download & Analyze Videos
              </>
            )}
          </Button>

          {downloadVideosMutation.error && (
            <div className="rounded bg-destructive/10 p-3 text-destructive text-sm">
              {downloadVideosMutation.error.message}
            </div>
          )}
        </div>
      )}

      {videoResults.length > 0 && (
        <div className="space-y-6">
          <h2 className="font-semibold text-lg">
            Video Analyses ({videoResults.length})
          </h2>
          {videoResults.map((result) => (
            <div className="space-y-4" key={result.id}>
              {result.shortcode && (
                <p className="font-medium text-muted-foreground text-sm">
                  Post: {result.shortcode}
                </p>
              )}
              <VideoAnalysisCard
                audioAnalysis={result.audioAnalysis}
                brandFitReasoning={result.brandFitReasoning}
                brandFitRecommendations={result.brandFitRecommendations}
                brandFitScore={result.brandFitScore}
                brandFitStrengths={result.brandFitStrengths}
                brandFitWeaknesses={result.brandFitWeaknesses}
                contentStyle={result.contentStyle}
                contentSummary={result.contentSummary}
                engagementPrediction={result.engagementPrediction}
                topics={result.topics}
                visualElements={result.visualElements}
              />

              {!result.brandFitScore && (
                <div className="space-y-4">
                  <h3 className="font-semibold text-lg">
                    Video Brand Fit Analysis
                  </h3>
                  <p className="text-muted-foreground text-sm">
                    Submit a product brief to score this video's brand alignment
                  </p>
                  <ProductBriefForm
                    isLoading={
                      videoBrandFitMutation.isPending &&
                      selectedVideoId === result.id
                    }
                    onSubmit={(brief) => {
                      setSelectedVideoId(result.id);
                      videoBrandFitMutation.mutate({
                        videoAnalysisId: result.id,
                        brief,
                      });
                    }}
                  />
                  {videoBrandFitMutation.error &&
                    selectedVideoId === result.id && (
                      <div className="rounded bg-destructive/10 p-3 text-destructive text-sm">
                        {videoBrandFitMutation.error.message}
                      </div>
                    )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {profile && (
        <ProductBriefForm
          isLoading={submitBriefAndMatch.isPending}
          onSubmit={(brief) => submitBriefAndMatch.mutate(brief)}
        />
      )}

      {submitBriefAndMatch.error && (
        <div className="rounded bg-destructive/10 p-3 text-destructive text-sm">
          {submitBriefAndMatch.error.message}
        </div>
      )}

      {matchResult && (
        <MatchResultCard
          fitScore={matchResult.fitScore}
          reasoning={matchResult.reasoning}
          recommendations={matchResult.recommendations}
          strengths={matchResult.strengths}
          weaknesses={matchResult.weaknesses}
        />
      )}
    </div>
  );
}
