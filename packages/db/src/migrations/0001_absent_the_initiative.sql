CREATE TABLE "video_analysis" (
	"id" text PRIMARY KEY NOT NULL,
	"profile_id" text NOT NULL,
	"user_id" text NOT NULL,
	"brief_id" text,
	"source_type" text DEFAULT 'upload' NOT NULL,
	"mime_type" text NOT NULL,
	"original_filename" text,
	"google_file_uri" text NOT NULL,
	"google_file_name" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"error_message" text,
	"content_summary" text,
	"topics" jsonb,
	"visual_elements" jsonb,
	"audio_analysis" jsonb,
	"engagement_prediction" jsonb,
	"content_style" jsonb,
	"brand_fit_score" integer,
	"brand_fit_reasoning" text,
	"brand_fit_strengths" jsonb,
	"brand_fit_weaknesses" jsonb,
	"brand_fit_recommendations" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "video_analysis" ADD CONSTRAINT "video_analysis_profile_id_instagram_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."instagram_profile"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video_analysis" ADD CONSTRAINT "video_analysis_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video_analysis" ADD CONSTRAINT "video_analysis_brief_id_product_brief_id_fk" FOREIGN KEY ("brief_id") REFERENCES "public"."product_brief"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "video_analysis_profileId_idx" ON "video_analysis" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "video_analysis_userId_idx" ON "video_analysis" USING btree ("user_id");