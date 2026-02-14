import { unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { google } from "@ai-sdk/google";
import { db } from "@scratch-marketing/db";
import {
  instagramProfile,
  matchResult,
  productBrief,
  videoAnalysis,
} from "@scratch-marketing/db/schema/instagram";
import { TRPCError } from "@trpc/server";
import { generateObject } from "ai";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod/v4";
import { protectedProcedure, router } from "../index";
import { uploadAndWaitForActive } from "../lib/google-file-manager";

const AT_PREFIX = /^@/;
const ONE_HOUR = 60 * 60 * 1000;
const MAX_CONCURRENT_UPLOADS = 3;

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

interface VideoDownloadResult {
  success: boolean;
  videos?: {
    filePath: string;
    shortcode: string;
    caption: string;
    likes: number;
    comments: number;
    timestamp: string;
  }[];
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

async function runVideoDownloader(
  username: string,
  outputDir: string
): Promise<VideoDownloadResult> {
  const scriptPath = new URL(
    "../../../../apps/server/scripts/download_instagram_videos.py",
    import.meta.url
  ).pathname;

  // biome-ignore lint/correctness/noUndeclaredVariables: Bun is a runtime global
  const proc = Bun.spawn(["python3", scriptPath, username, outputDir], {
    stdout: "pipe",
    stderr: "pipe",
  });

  const output = await new Response(proc.stdout).text();
  const exitCode = await proc.exited;

  if (exitCode !== 0) {
    const stderr = await new Response(proc.stderr).text();
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `Video downloader failed: ${stderr}`,
    });
  }

  try {
    return JSON.parse(output) as VideoDownloadResult;
  } catch {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to parse video downloader output",
    });
  }
}

function handleScraperError(
  result: ScraperResult | VideoDownloadResult
): never {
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

async function processChunked<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += concurrency) {
    const chunk = items.slice(i, i + concurrency);
    const chunkResults = await Promise.all(chunk.map(fn));
    results.push(...chunkResults);
  }
  return results;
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

  downloadAndAnalyzeVideos: protectedProcedure
    .input(z.object({ profileId: z.string(), username: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const outputDir = join(
        tmpdir(),
        `ig-videos-${input.username}-${Date.now()}`
      );

      const result = await runVideoDownloader(input.username, outputDir);

      if (!result.success) {
        handleScraperError(result);
      }

      if (!result.videos?.length) {
        return [];
      }

      const records = await processChunked(
        result.videos,
        MAX_CONCURRENT_UPLOADS,
        async (video) => {
          try {
            const { uri, name } = await uploadAndWaitForActive(
              video.filePath,
              "video/mp4",
              `${video.shortcode}.mp4`
            );

            const id = crypto.randomUUID();

            const [record] = await db
              .insert(videoAnalysis)
              .values({
                id,
                profileId: input.profileId,
                userId: ctx.session.user.id,
                sourceType: "instagram_download",
                shortcode: video.shortcode,
                postMetadata: {
                  caption: video.caption,
                  likes: video.likes,
                  comments: video.comments,
                  timestamp: video.timestamp,
                },
                mimeType: "video/mp4",
                originalFilename: `${video.shortcode}.mp4`,
                googleFileUri: uri,
                googleFileName: name,
                status: "uploaded",
              })
              .returning();

            // Run content analysis inline
            const { object } = await generateObject({
              model: google("gemini-2.5-flash"),
              schema: z.object({
                contentSummary: z
                  .string()
                  .describe("Brief summary of the video content"),
                topics: z
                  .array(z.string())
                  .describe("Main topics covered in the video"),
                visualElements: z
                  .array(z.string())
                  .describe(
                    "Key visual elements (settings, props, graphics, text overlays)"
                  ),
                audioAnalysis: z.object({
                  hasSpeech: z.boolean(),
                  hasMusic: z.boolean(),
                  tone: z
                    .string()
                    .describe(
                      "Overall tone (energetic, calm, professional, casual, etc.)"
                    ),
                  language: z.string().describe("Primary language spoken"),
                }),
                engagementPrediction: z.object({
                  score: z
                    .number()
                    .min(0)
                    .max(100)
                    .describe("Predicted engagement score 0-100"),
                  reasoning: z
                    .string()
                    .describe("Why this engagement level is predicted"),
                }),
                contentStyle: z.object({
                  format: z
                    .string()
                    .describe(
                      "Content format (tutorial, vlog, review, skit, etc.)"
                    ),
                  pacing: z
                    .string()
                    .describe("Pacing description (fast, moderate, slow)"),
                  production: z
                    .string()
                    .describe(
                      "Production quality (professional, semi-pro, amateur)"
                    ),
                }),
              }),
              messages: [
                {
                  role: "user",
                  content: [
                    {
                      type: "file",
                      data: uri,
                      mimeType: "video/mp4" as const,
                    },
                    {
                      type: "text",
                      text: "Analyze this video content thoroughly. Provide a detailed content analysis including topics, visual elements, audio characteristics, engagement prediction, and content style.",
                    },
                  ],
                },
              ],
            });

            const [updated] = await db
              .update(videoAnalysis)
              .set({
                status: "completed",
                contentSummary: object.contentSummary,
                topics: object.topics,
                visualElements: object.visualElements,
                audioAnalysis: object.audioAnalysis,
                engagementPrediction: object.engagementPrediction,
                contentStyle: object.contentStyle,
              })
              .where(eq(videoAnalysis.id, record.id))
              .returning();

            return updated;
          } finally {
            try {
              await unlink(video.filePath);
            } catch {
              // temp file cleanup is best-effort
            }
          }
        }
      );

      return records;
    }),

  analyzeVideo: protectedProcedure
    .input(z.object({ videoAnalysisId: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const [record] = await db
        .select()
        .from(videoAnalysis)
        .where(
          and(
            eq(videoAnalysis.id, input.videoAnalysisId),
            eq(videoAnalysis.userId, ctx.session.user.id)
          )
        )
        .limit(1);

      if (!record) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Video analysis not found",
        });
      }

      await db
        .update(videoAnalysis)
        .set({ status: "processing" })
        .where(eq(videoAnalysis.id, record.id));

      try {
        const { object } = await generateObject({
          model: google("gemini-2.5-flash"),
          schema: z.object({
            contentSummary: z
              .string()
              .describe("Brief summary of the video content"),
            topics: z
              .array(z.string())
              .describe("Main topics covered in the video"),
            visualElements: z
              .array(z.string())
              .describe(
                "Key visual elements (settings, props, graphics, text overlays)"
              ),
            audioAnalysis: z.object({
              hasSpeech: z.boolean(),
              hasMusic: z.boolean(),
              tone: z
                .string()
                .describe(
                  "Overall tone (energetic, calm, professional, casual, etc.)"
                ),
              language: z.string().describe("Primary language spoken"),
            }),
            engagementPrediction: z.object({
              score: z
                .number()
                .min(0)
                .max(100)
                .describe("Predicted engagement score 0-100"),
              reasoning: z
                .string()
                .describe("Why this engagement level is predicted"),
            }),
            contentStyle: z.object({
              format: z
                .string()
                .describe(
                  "Content format (tutorial, vlog, review, skit, etc.)"
                ),
              pacing: z
                .string()
                .describe("Pacing description (fast, moderate, slow)"),
              production: z
                .string()
                .describe(
                  "Production quality (professional, semi-pro, amateur)"
                ),
            }),
          }),
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "file",
                  data: record.googleFileUri,
                  mimeType: record.mimeType as
                    | "video/mp4"
                    | "video/webm"
                    | "video/quicktime",
                },
                {
                  type: "text",
                  text: "Analyze this video content thoroughly. Provide a detailed content analysis including topics, visual elements, audio characteristics, engagement prediction, and content style.",
                },
              ],
            },
          ],
        });

        const [updated] = await db
          .update(videoAnalysis)
          .set({
            status: "completed",
            contentSummary: object.contentSummary,
            topics: object.topics,
            visualElements: object.visualElements,
            audioAnalysis: object.audioAnalysis,
            engagementPrediction: object.engagementPrediction,
            contentStyle: object.contentStyle,
          })
          .where(eq(videoAnalysis.id, record.id))
          .returning();

        return updated;
      } catch (error) {
        await db
          .update(videoAnalysis)
          .set({
            status: "failed",
            errorMessage:
              error instanceof Error ? error.message : "Analysis failed",
          })
          .where(eq(videoAnalysis.id, record.id));
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Video analysis failed",
          cause: error,
        });
      }
    }),

  runVideoBrandFit: protectedProcedure
    .input(z.object({ videoAnalysisId: z.string(), briefId: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const [record] = await db
        .select()
        .from(videoAnalysis)
        .where(
          and(
            eq(videoAnalysis.id, input.videoAnalysisId),
            eq(videoAnalysis.userId, ctx.session.user.id)
          )
        )
        .limit(1);

      if (!record) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Video analysis not found",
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
          message: "Product brief not found",
        });
      }

      const { object } = await generateObject({
        model: google("gemini-2.5-flash"),
        schema: z.object({
          brandFitScore: z
            .number()
            .min(0)
            .max(100)
            .describe("How well the video aligns with the brand (0-100)"),
          brandFitReasoning: z
            .string()
            .describe("Detailed explanation of the brand fit score"),
          brandFitStrengths: z
            .array(z.string())
            .describe("Why this video content fits the brand"),
          brandFitWeaknesses: z
            .array(z.string())
            .describe("Potential concerns or mismatches with the brand"),
          brandFitRecommendations: z
            .array(z.string())
            .describe("Suggestions for improving brand alignment"),
        }),
        messages: [
          {
            role: "user",
            content: [
              {
                type: "file",
                data: record.googleFileUri,
                mimeType: record.mimeType as
                  | "video/mp4"
                  | "video/webm"
                  | "video/quicktime",
              },
              {
                type: "text",
                text: `Analyze how well this video content fits the following product/brand.

PRODUCT BRIEF:
- Title: ${brief.title}
- Description: ${brief.description}
- Target Audience: ${brief.targetAudience ?? "N/A"}
- Category: ${brief.category ?? "N/A"}

Evaluate the brand fit considering the video's tone, style, audience appeal, and content alignment with the product.`,
              },
            ],
          },
        ],
      });

      const [updated] = await db
        .update(videoAnalysis)
        .set({
          briefId: input.briefId,
          brandFitScore: object.brandFitScore,
          brandFitReasoning: object.brandFitReasoning,
          brandFitStrengths: object.brandFitStrengths,
          brandFitWeaknesses: object.brandFitWeaknesses,
          brandFitRecommendations: object.brandFitRecommendations,
        })
        .where(eq(videoAnalysis.id, record.id))
        .returning();

      return updated;
    }),

  getVideoAnalyses: protectedProcedure
    .input(z.object({ profileId: z.string() }))
    .query(({ input, ctx }) => {
      return db
        .select()
        .from(videoAnalysis)
        .where(
          and(
            eq(videoAnalysis.profileId, input.profileId),
            eq(videoAnalysis.userId, ctx.session.user.id)
          )
        )
        .orderBy(desc(videoAnalysis.createdAt));
    }),

  getVideoAnalysis: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ input, ctx }) => {
      const [record] = await db
        .select()
        .from(videoAnalysis)
        .where(
          and(
            eq(videoAnalysis.id, input.id),
            eq(videoAnalysis.userId, ctx.session.user.id)
          )
        )
        .limit(1);

      return record ?? null;
    }),
});
