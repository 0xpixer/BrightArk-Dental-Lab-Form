CREATE TABLE IF NOT EXISTS "clinic_listings" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL UNIQUE,
	"name" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"address_line1" text,
	"address_line2" text,
	"city" text,
	"state" text,
	"postcode" text,
	"country" text,
	"country_code" text,
	"lat" double precision,
	"lng" double precision,
	"geocode_status" text DEFAULT 'pending' NOT NULL,
	"geocode_accuracy" text,
	"phone" text,
	"whatsapp" text,
	"email" text,
	"website" text,
	"booking_url" text,
	"hours" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"closures" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"timezone" text,
	"treatments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"has_scanner" boolean DEFAULT false NOT NULL,
	"languages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"partner_level" text,
	"featured" boolean DEFAULT false NOT NULL,
	"description" text,
	"logo_url" text,
	"photos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"sales_id" integer REFERENCES "admin_users"("id") ON DELETE set null,
	"consent_at" timestamp with time zone,
	"consent_by_id" integer REFERENCES "admin_users"("id") ON DELETE set null,
	"consent_method" text,
	"consent_note" text,
	"internal_notes" text,
	"last_verified_at" timestamp with time zone,
	"review_requested_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"created_by" integer REFERENCES "admin_users"("id") ON DELETE set null,
	"updated_by" integer REFERENCES "admin_users"("id") ON DELETE set null,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clinic_listings_status_check" CHECK ("status" IN ('draft', 'published', 'hidden')),
	-- Nothing reaches the website without the clinic's recorded consent and a map position.
	CONSTRAINT "clinic_listings_published_check" CHECK ("status" <> 'published' OR ("consent_at" IS NOT NULL AND "lat" IS NOT NULL AND "lng" IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_listings_status_idx" ON "clinic_listings" ("status", "country_code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_listings_updated_idx" ON "clinic_listings" ("updated_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "clinic_listing_doctors" (
	"listing_id" text NOT NULL REFERENCES "clinic_listings"("id") ON DELETE cascade,
	"doctor_id" integer NOT NULL REFERENCES "admin_users"("id") ON DELETE cascade,
	"show_publicly" boolean DEFAULT false NOT NULL,
	"public_name" text,
	"public_title" text,
	"photo_url" text,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	PRIMARY KEY ("listing_id", "doctor_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_listing_doctors_doctor_idx" ON "clinic_listing_doctors" ("doctor_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "clinic_listing_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"listing_id" text NOT NULL REFERENCES "clinic_listings"("id") ON DELETE cascade,
	"actor_id" integer REFERENCES "admin_users"("id") ON DELETE set null,
	"action" text NOT NULL,
	"detail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_listing_events_listing_idx" ON "clinic_listing_events" ("listing_id", "created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "clinic_enquiries" (
	"id" text PRIMARY KEY NOT NULL,
	"listing_id" text REFERENCES "clinic_listings"("id") ON DELETE set null,
	"name" text NOT NULL,
	"phone" text,
	"email" text,
	"preferred_contact" text NOT NULL,
	"treatment" text,
	"message" text,
	"consent_text" text NOT NULL,
	"consent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"page_url" text,
	"search_area" text,
	"locale" text,
	"status" text DEFAULT 'new' NOT NULL,
	"assigned_to" integer REFERENCES "admin_users"("id") ON DELETE set null,
	"last_reminded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_enquiries_status_idx" ON "clinic_enquiries" ("status", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_enquiries_listing_idx" ON "clinic_enquiries" ("listing_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_enquiries_assigned_idx" ON "clinic_enquiries" ("assigned_to");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "clinic_enquiry_notes" (
	"id" serial PRIMARY KEY NOT NULL,
	"enquiry_id" text NOT NULL REFERENCES "clinic_enquiries"("id") ON DELETE cascade,
	"author_id" integer REFERENCES "admin_users"("id") ON DELETE set null,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_enquiry_notes_enquiry_idx" ON "clinic_enquiry_notes" ("enquiry_id", "created_at");
