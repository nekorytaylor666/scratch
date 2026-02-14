import { useMutation } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";

import { MatchResultCard } from "@/components/instagram/match-result-card";
import { ProductBriefForm } from "@/components/instagram/product-brief-form";
import { ProfileDashboard } from "@/components/instagram/profile-dashboard";
import { UsernameSearchForm } from "@/components/instagram/username-search-form";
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

function InstagramPage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [matchResult, setMatchResult] = useState<MatchData | null>(null);

  const scrapeMutation = useMutation({
    mutationFn: (username: string) =>
      trpcClient.instagram.scrapeProfile.mutate({ username }),
    onSuccess: (data) => {
      setProfile(data);
      setMatchResult(null);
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
