CREATE TABLE IF NOT EXISTS "sales_asset_sections" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sales_asset_groups" (
	"id" serial PRIMARY KEY NOT NULL,
	"section_id" integer NOT NULL REFERENCES "sales_asset_sections"("id") ON DELETE cascade,
	"title" text NOT NULL,
	"icon" text,
	"tone" text DEFAULT 'neutral' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sales_asset_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"section_id" integer NOT NULL REFERENCES "sales_asset_sections"("id") ON DELETE cascade,
	"group_id" integer REFERENCES "sales_asset_groups"("id") ON DELETE cascade,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"note" text,
	"link_url" text,
	"file" jsonb,
	"body_html" text,
	"secondary_label" text,
	"secondary_url" text,
	"secondary_file" jsonb,
	"country" text,
	"important" boolean DEFAULT false NOT NULL,
	"expired" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"new_until" timestamp with time zone,
	"position" integer DEFAULT 0 NOT NULL,
	"created_by" integer REFERENCES "admin_users"("id") ON DELETE set null,
	"updated_by" integer REFERENCES "admin_users"("id") ON DELETE set null,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sales_asset_groups_section_idx" ON "sales_asset_groups" ("section_id", "position");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sales_asset_entries_section_idx" ON "sales_asset_entries" ("section_id", "position");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sales_asset_entries_group_idx" ON "sales_asset_entries" ("group_id");
