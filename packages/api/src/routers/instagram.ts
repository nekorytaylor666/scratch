import { google } from "@ai-sdk/google";
import { db } from "@scratch-marketing/db";
import {
  instagramProfile,
  matchResult,
  productBrief,
} from "@scratch-marketing/db/schema/instagram";
import { TRPCError } from "@trpc/server";
import { generateObject } from "ai";
import { eq } from "drizzle-orm";
import { z } from "zod/v4";

import { protectedProcedure, router } from "../index";

const AT_PREFIX = /^@/;
const ONE_HOUR = 60 * 60 * 1000;

const ERROR_CODE_MAP: Record<string, string> = {
  PROFILE_NOT_FOUND: "NOT_FOUND",
  PRIVATE_PROFILE: "FORBIDDEN",
  RATE_LIMITED: "TOO_MANY_REQUESTS",
};

interface ScraperResult {
  success: boolean;
  data?: Record<string, unknown>;
  error?: { code: string; message: string };
}

async function runScraper(username: string): Promise<ScraperResult> {
  const scriptPath = new URL(
    "../../../../apps/server/scripts/scrape_instagram.py",
    import.meta.url
  ).pathname;

  // biome-ignore lint/correctness/noUndeclaredVariables: Bun is a runtime global
  const proc = Bun.spawn(["python3", scriptPath, username], {
    stdout: "pipe",
    stderr: "pipe",
  });

  const output = await new Response(proc.stdout).text();
  const exitCode = await proc.exited;

  if (exitCode !== 0) {
    const stderr = await new Response(proc.stderr).text();
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `Scraper failed: ${stderr}`,
    });
  }

  try {
    return JSON.parse(output) as ScraperResult;
  } catch {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to parse scraper output",
    });
  }
}

function handleScraperError(result: ScraperResult): never {
  const errorCode = result.error?.code ?? "";
  const trpcCode = ERROR_CODE_MAP[errorCode] ?? "INTERNAL_SERVER_ERROR";
  throw new TRPCError({
    code: trpcCode as Parameters<typeof TRPCError>[0]["code"],
    message: result.error?.message ?? "Scraper error",
  });
}

function buildProfileValues(id: string, data: Record<string, unknown>) {
  return {
    id,
    username: data.username as string,
    fullName: (data.fullName as string) ?? null,
    bio: (data.bio as string) ?? null,
    profilePicUrl: (data.profilePicUrl as string) ?? null,
    followers: (data.followers as number) ?? 0,
    following: (data.following as number) ?? 0,
    mediaCount: (data.mediaCount as number) ?? 0,
    isPrivate: (data.isPrivate as boolean) ?? false,
    isVerified: (data.isVerified as boolean) ?? false,
    engagementRate: (data.engagementRate as number) ?? null,
    avgLikes: (data.avgLikes as number) ?? null,
    avgComments: (data.avgComments as number) ?? null,
    postsPerWeek: (data.postsPerWeek as number) ?? null,
    topHashtags: (data.topHashtags as string[]) ?? null,
    contentThemes: (data.contentThemes as string[]) ?? null,
    recentPosts:
      (data.recentPosts as {
        caption: string;
        likes: number;
        comments: number;
        timestamp: string;
        hashtags: string[];
      }[]) ?? null,
    scrapedAt: new Date(),
  };
}

export const instagramRouter = router({
  scrapeProfile: protectedProcedure
    .input(z.object({ username: z.string().min(1) }))
    .mutation(async ({ input }) => {
      const username = input.username.replace(AT_PREFIX, "");

      const cached = await db
        .select()
        .from(instagramProfile)
        .where(eq(instagramProfile.username, username))
        .limit(1);

      if (cached[0]) {
        const age = Date.now() - cached[0].scrapedAt.getTime();
        if (age < ONE_HOUR) {
          return cached[0];
        }
      }

      const result = await runScraper(username);

      if (!(result.success && result.data)) {
        handleScraperError(result);
      }

      const id = cached[0]?.id ?? crypto.randomUUID();
      const values = buildProfileValues(id, result.data);

      const [profile] = await db
        .insert(instagramProfile)
        .values(values)
        .onConflictDoUpdate({
          target: instagramProfile.username,
          set: { ...values, updatedAt: new Date() },
        })
        .returning();

      return profile;
    }),

  getProfile: protectedProcedure
    .input(z.object({ username: z.string().min(1) }))
    .query(async ({ input }) => {
      const username = input.username.replace(AT_PREFIX, "");
      const result = await db
        .select()
        .from(instagramProfile)
        .where(eq(instagramProfile.username, username))
        .limit(1);

      return result[0] ?? null;
    }),

  submitBrief: protectedProcedure
    .input(
      z.object({
        title: z.string().min(1),
        description: z.string().min(1),
        targetAudience: z.string().optional(),
        category: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const [brief] = await db
        .insert(productBrief)
        .values({
          id: crypto.randomUUID(),
          userId: ctx.session.user.id,
          title: input.title,
          description: input.description,
          targetAudience: input.targetAudience ?? null,
          category: input.category ?? null,
        })
        .returning();

      return brief;
    }),

  runMatching: protectedProcedure
    .input(z.object({ profileId: z.string(), briefId: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const [profile] = await db
        .select()
        .from(instagramProfile)
        .where(eq(instagramProfile.id, input.profileId))
        .limit(1);

      if (!profile) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Profile not found",
        });
      }

      const [brief] = await db
        .select()
        .from(productBrief)
        .where(eq(productBrief.id, input.briefId))
        .limit(1);

      if (!brief) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Brief not found",
        });
      }

      const { object } = await generateObject({
        model: google("gemini-2.5-flash"),
        schema: z.object({
          fitScore: z
            .number()
            .min(0)
            .max(100)
            .describe("How well the blogger fits the product (0-100)"),
          reasoning: z
            .string()
            .describe("Detailed explanation of the fit score"),
          strengths: z
            .array(z.string())
            .describe("Why this blogger is a good fit"),
          weaknesses: z
            .array(z.string())
            .describe("Potential concerns or mismatches"),
          recommendations: z
            .array(z.string())
            .describe("Suggestions for the collaboration"),
        }),
        prompt: `Analyze how well this Instagram blogger would promote the given product.

BLOGGER PROFILE:
- Username: @${profile.username}
- Full Name: ${profile.fullName ?? "N/A"}
- Bio: ${profile.bio ?? "N/A"}
- Followers: ${profile.followers.toLocaleString()}
- Following: ${profile.following.toLocaleString()}
- Engagement Rate: ${profile.engagementRate?.toFixed(2) ?? "N/A"}%
- Average Likes: ${profile.avgLikes?.toFixed(0) ?? "N/A"}
- Average Comments: ${profile.avgComments?.toFixed(0) ?? "N/A"}
- Posts Per Week: ${profile.postsPerWeek?.toFixed(1) ?? "N/A"}
- Top Hashtags: ${profile.topHashtags?.join(", ") ?? "N/A"}
- Content Themes: ${profile.contentThemes?.join(", ") ?? "N/A"}
- Recent Posts: ${JSON.stringify(profile.recentPosts?.slice(0, 6) ?? [])}

PRODUCT BRIEF:
- Title: ${brief.title}
- Description: ${brief.description}
- Target Audience: ${brief.targetAudience ?? "N/A"}
- Category: ${brief.category ?? "N/A"}

Provide a thorough analysis.`,
      });

      const [matchRow] = await db
        .insert(matchResult)
        .values({
          id: crypto.randomUUID(),
          profileId: input.profileId,
          briefId: input.briefId,
          userId: ctx.session.user.id,
          fitScore: object.fitScore,
          reasoning: object.reasoning,
          strengths: object.strengths,
          weaknesses: object.weaknesses,
          recommendations: object.recommendations,
        })
        .returning();

      return matchRow;
    }),
});
