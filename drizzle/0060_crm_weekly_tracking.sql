CREATE TABLE IF NOT EXISTS "crm_weekly_updates" (
	"id" serial PRIMARY KEY NOT NULL,
	"crm_doctor_id" integer NOT NULL REFERENCES "crm_doctors"("id") ON DELETE cascade,
	"week_start" date NOT NULL,
	"body" text NOT NULL,
	"author_id" integer REFERENCES "admin_users"("id") ON DELETE set null,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "crm_weekly_updates_doctor_week_unique" ON "crm_weekly_updates" ("crm_doctor_id", "week_start");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "crm_weekly_updates_week_idx" ON "crm_weekly_updates" ("week_start");
--> statement-breakpoint
ALTER TABLE "crm_doctors" ADD COLUMN IF NOT EXISTS "is_big" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "crm_doctors" ADD COLUMN IF NOT EXISTS "sort_order" integer;
--> statement-breakpoint
UPDATE "crm_doctors" AS c SET "sort_order" = r.n
FROM (SELECT id, row_number() OVER (ORDER BY next_follow_up ASC NULLS LAST, lower(full_name), id) AS n FROM "crm_doctors") AS r
WHERE r.id = c.id AND c.sort_order IS NULL;
--> statement-breakpoint
-- Edits were not logged before now; keep the recent ones so "Last week" still finds them after the next edit.
INSERT INTO "crm_activities" ("crm_doctor_id", "kind", "body", "created_at")
SELECT id, 'change', 'Record edited', updated_at FROM "crm_doctors"
WHERE updated_at > now() - interval '14 days' AND updated_at > created_at + interval '1 minute';
