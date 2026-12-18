CREATE TABLE IF NOT EXISTS "consultants" (
  "id" serial PRIMARY KEY NOT NULL,
  "account_id" integer NOT NULL UNIQUE REFERENCES "admin_users"("id") ON DELETE CASCADE,
  "display_title" text,
  "bio" text,
  "timezone" text DEFAULT 'Asia/Shanghai' NOT NULL,
  "slot_minutes" integer DEFAULT 30 NOT NULL,
  "default_meeting_url" text,
  "is_active" boolean DEFAULT true NOT NULL,
  "position" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "consultant_weekly_slots" (
  "id" serial PRIMARY KEY NOT NULL,
  "consultant_id" integer NOT NULL REFERENCES "consultants"("id") ON DELETE CASCADE,
  "weekday" integer NOT NULL CHECK ("weekday" BETWEEN 0 AND 6),
  "start_time" text NOT NULL,
  "end_time" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultant_weekly_slots_consultant_idx" ON "consultant_weekly_slots" ("consultant_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "consultant_exceptions" (
  "id" serial PRIMARY KEY NOT NULL,
  "consultant_id" integer NOT NULL REFERENCES "consultants"("id") ON DELETE CASCADE,
  "date" date NOT NULL,
  "start_time" text,
  "end_time" text,
  "kind" text NOT NULL CHECK ("kind" IN ('blocked', 'extra')),
  "note" text,
  "created_by" integer REFERENCES "admin_users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultant_exceptions_consultant_date_idx" ON "consultant_exceptions" ("consultant_id", "date");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "consultation_bookings" (
  "id" serial PRIMARY KEY NOT NULL,
  "booking_no" text NOT NULL UNIQUE,
  "consultant_id" integer NOT NULL REFERENCES "consultants"("id") ON DELETE RESTRICT,
  "doctor_account_id" integer NOT NULL REFERENCES "admin_users"("id") ON DELETE CASCADE,
  "booked_by_account_id" integer REFERENCES "admin_users"("id") ON DELETE SET NULL,
  "case_id" integer REFERENCES "idesign_cases"("id") ON DELETE SET NULL,
  "topic" text NOT NULL,
  "notes" text,
  "attachment_urls" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "starts_at" timestamp with time zone NOT NULL,
  "ends_at" timestamp with time zone NOT NULL,
  "doctor_timezone" text,
  "status" text DEFAULT 'confirmed' NOT NULL CHECK ("status" IN ('confirmed', 'completed', 'cancelled', 'no_show')),
  "meeting_url" text,
  "reschedule_count" integer DEFAULT 0 NOT NULL,
  "reminder_24h_sent_at" timestamp with time zone,
  "reminder_1h_sent_at" timestamp with time zone,
  "cancelled_by" integer REFERENCES "admin_users"("id") ON DELETE SET NULL,
  "cancel_reason" text,
  "cancelled_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CHECK ("ends_at" > "starts_at"),
  -- One consultant can never hold two live bookings that overlap. Range types have built-in GiST
  -- support, so the consultant is matched as a one-value int range and no extension is needed.
  CONSTRAINT "consultation_bookings_no_overlap" EXCLUDE USING gist (
    int4range("consultant_id", "consultant_id", '[]') WITH &&,
    tstzrange("starts_at", "ends_at", '[)') WITH &&
  ) WHERE ("status" = 'confirmed')
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultation_bookings_consultant_start_idx" ON "consultation_bookings" ("consultant_id", "starts_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultation_bookings_doctor_start_idx" ON "consultation_bookings" ("doctor_account_id", "starts_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "consultation_credit_ledger" (
  "id" serial PRIMARY KEY NOT NULL,
  "doctor_account_id" integer NOT NULL REFERENCES "admin_users"("id") ON DELETE CASCADE,
  "delta" integer NOT NULL,
  "reason" text NOT NULL CHECK ("reason" IN ('member_monthly_grant', 'regular_quarterly_grant', 'paid_order_bonus', 'booking', 'booking_refund', 'manual_adjust', 'yearly_expire')),
  "period_key" text,
  "booking_id" integer REFERENCES "consultation_bookings"("id") ON DELETE SET NULL,
  "source_order_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "note" text,
  "created_by" integer REFERENCES "admin_users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultation_credit_ledger_doctor_idx" ON "consultation_credit_ledger" ("doctor_account_id", "created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "consultation_credit_ledger_period_idx" ON "consultation_credit_ledger" ("doctor_account_id", "reason", "period_key")
  WHERE "reason" IN ('member_monthly_grant', 'regular_quarterly_grant', 'yearly_expire');
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "consultation_order_credits" (
  "id" serial PRIMARY KEY NOT NULL,
  "idesign_order_id" integer NOT NULL UNIQUE REFERENCES "idesign_orders"("id") ON DELETE CASCADE,
  "doctor_account_id" integer NOT NULL REFERENCES "admin_users"("id") ON DELETE CASCADE,
  "ledger_id" integer REFERENCES "consultation_credit_ledger"("id") ON DELETE SET NULL,
  "expired_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "consultation_notices" (
  "id" serial PRIMARY KEY NOT NULL,
  "doctor_account_id" integer NOT NULL REFERENCES "admin_users"("id") ON DELETE CASCADE,
  "notice_key" text NOT NULL,
  "sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "consultation_notices_doctor_key_idx" ON "consultation_notices" ("doctor_account_id", "notice_key");
--> statement-breakpoint
-- Dr Gong Li is the first (and for now only) consultant. Weekly hours and the Zoom link are set in the app.
INSERT INTO "consultants" ("account_id", "display_title", "timezone", "slot_minutes")
SELECT "id", 'BrightArk Clinical Consultant', 'Asia/Shanghai', 30 FROM "admin_users" WHERE lower("email") = '1093189128@qq.com'
ON CONFLICT ("account_id") DO NOTHING;
--> statement-breakpoint
-- Launch time: paid orders count toward bonus credits only after this moment (phase 1b).
INSERT INTO "app_settings" ("key", "value") VALUES ('consultation_launch_at', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
ON CONFLICT ("key") DO NOTHING;
