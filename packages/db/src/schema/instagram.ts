import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

export const instagramProfile = pgTable(
  "instagram_profile",
  {
    id: text("id").primaryKey(),
    username: text("username").notNull().unique(),
    fullName: text("full_name"),
    bio: text("bio"),
    profilePicUrl: text("profile_pic_url"),
    followers: integer("followers").notNull().default(0),
    following: integer("following").notNull().default(0),
    mediaCount: integer("media_count").notNull().default(0),
    isPrivate: boolean("is_private").notNull().default(false),
    isVerified: boolean("is_verified").notNull().default(false),
    engagementRate: real("engagement_rate"),
    avgLikes: real("avg_likes"),
    avgComments: real("avg_comments"),
    postsPerWeek: real("posts_per_week"),
    topHashtags: jsonb("top_hashtags").$type<string[]>(),
    contentThemes: jsonb("content_themes").$type<string[]>(),
    recentPosts:
      jsonb("recent_posts").$type<
        {
          caption: string;
          likes: number;
          comments: number;
          timestamp: string;
          hashtags: string[];
        }[]
      >(),
    scrapedAt: timestamp("scraped_at").defaultNow().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("instagram_profile_username_idx").on(table.username)]
);

export const productBrief = pgTable(
  "product_brief",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    targetAudience: text("target_audience"),
    category: text("category"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("product_brief_userId_idx").on(table.userId)]
);

export const matchResult = pgTable(
  "match_result",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => instagramProfile.id, { onDelete: "cascade" }),
    briefId: text("brief_id")
      .notNull()
      .references(() => productBrief.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    fitScore: integer("fit_score").notNull(),
    reasoning: text("reasoning").notNull(),
    strengths: jsonb("strengths").$type<string[]>(),
    weaknesses: jsonb("weaknesses").$type<string[]>(),
    recommendations: jsonb("recommendations").$type<string[]>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("match_result_profileId_idx").on(table.profileId),
    index("match_result_briefId_idx").on(table.briefId),
    index("match_result_userId_idx").on(table.userId),
  ]
);

export const videoAnalysis = pgTable(
  "video_analysis",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => instagramProfile.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    briefId: text("brief_id").references(() => productBrief.id, {
      onDelete: "set null",
    }),
    sourceType: text("source_type").notNull().default("upload"),
    shortcode: text("shortcode"),
    postMetadata: jsonb("post_metadata").$type<{
      caption: string;
      likes: number;
      comments: number;
      timestamp: string;
    }>(),
    mimeType: text("mime_type").notNull(),
    originalFilename: text("original_filename"),
    googleFileUri: text("google_file_uri").notNull(),
    googleFileName: text("google_file_name").notNull(),
    status: text("status").notNull().default("pending"),
    errorMessage: text("error_message"),
    contentSummary: text("content_summary"),
    topics: jsonb("topics").$type<string[]>(),
    visualElements: jsonb("visual_elements").$type<string[]>(),
    audioAnalysis: jsonb("audio_analysis").$type<{
      hasSpeech: boolean;
      hasMusic: boolean;
      tone: string;
      language: string;
    }>(),
    engagementPrediction: jsonb("engagement_prediction").$type<{
      score: number;
      reasoning: string;
    }>(),
    contentStyle: jsonb("content_style").$type<{
      format: string;
      pacing: string;
      production: string;
    }>(),
    brandFitScore: integer("brand_fit_score"),
    brandFitReasoning: text("brand_fit_reasoning"),
    brandFitStrengths: jsonb("brand_fit_strengths").$type<string[]>(),
    brandFitWeaknesses: jsonb("brand_fit_weaknesses").$type<string[]>(),
    brandFitRecommendations: jsonb("brand_fit_recommendations").$type<
      string[]
    >(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("video_analysis_profileId_idx").on(table.profileId),
    index("video_analysis_userId_idx").on(table.userId),
  ]
);

export const instagramProfileRelations = relations(
  instagramProfile,
  ({ many }) => ({
    matchResults: many(matchResult),
    videoAnalyses: many(videoAnalysis),
  })
);

export const productBriefRelations = relations(productBrief, ({ many }) => ({
  matchResults: many(matchResult),
  videoAnalyses: many(videoAnalysis),
}));

export const matchResultRelations = relations(matchResult, ({ one }) => ({
  profile: one(instagramProfile, {
    fields: [matchResult.profileId],
    references: [instagramProfile.id],
  }),
  brief: one(productBrief, {
    fields: [matchResult.briefId],
    references: [productBrief.id],
  }),
}));

export const videoAnalysisRelations = relations(videoAnalysis, ({ one }) => ({
  profile: one(instagramProfile, {
    fields: [videoAnalysis.profileId],
    references: [instagramProfile.id],
  }),
  brief: one(productBrief, {
    fields: [videoAnalysis.briefId],
    references: [productBrief.id],
  }),
}));
