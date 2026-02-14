import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

import { ContentThemes } from "./content-themes";
import { EngagementChart } from "./engagement-chart";
import { MetricsGrid } from "./metrics-grid";
import { TopHashtags } from "./top-hashtags";

interface ProfileData {
  username: string;
  fullName: string | null;
  bio: string | null;
  profilePicUrl: string | null;
  followers: number;
  following: number;
  mediaCount: number;
  isVerified: boolean;
  engagementRate: number | null;
  avgLikes: number | null;
  avgComments: number | null;
  postsPerWeek: number | null;
  topHashtags: string[] | null;
  contentThemes: string[] | null;
  recentPosts:
    | {
        caption: string;
        likes: number;
        comments: number;
        timestamp: string;
        hashtags: string[];
      }[]
    | null;
}

export function ProfileDashboard({ profile }: { profile: ProfileData }) {
  return (
    <div className="space-y-6">
      {/* Profile Header */}
      <div className="flex items-start gap-4">
        {profile.profilePicUrl ? (
          <img
            alt={`${profile.username}'s avatar`}
            className="h-16 w-16 rounded-full object-cover"
            height={64}
            src={profile.profilePicUrl}
            width={64}
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted font-bold text-2xl">
            {profile.username[0]?.toUpperCase()}
          </div>
        )}
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-xl">@{profile.username}</h2>
            {profile.isVerified && <Badge variant="secondary">Verified</Badge>}
          </div>
          {profile.fullName && (
            <p className="text-muted-foreground text-sm">{profile.fullName}</p>
          )}
          {profile.bio && <p className="mt-1 text-sm">{profile.bio}</p>}
          <div className="mt-2 flex gap-4 text-muted-foreground text-sm">
            <span>
              <strong>{profile.followers.toLocaleString()}</strong> followers
            </span>
            <span>
              <strong>{profile.following.toLocaleString()}</strong> following
            </span>
            <span>
              <strong>{profile.mediaCount.toLocaleString()}</strong> posts
            </span>
          </div>
        </div>
      </div>

      <MetricsGrid
        avgComments={profile.avgComments}
        avgLikes={profile.avgLikes}
        engagementRate={profile.engagementRate}
        postsPerWeek={profile.postsPerWeek}
      />

      {profile.recentPosts?.length ? (
        <EngagementChart posts={profile.recentPosts} />
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <TopHashtags
          hashtags={profile.topHashtags}
          posts={profile.recentPosts}
        />
        <ContentThemes themes={profile.contentThemes} />
      </div>

      <Separator />
    </div>
  );
}
