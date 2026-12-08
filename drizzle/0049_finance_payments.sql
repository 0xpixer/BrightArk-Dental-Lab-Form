CREATE TABLE IF NOT EXISTS "finance_payments" (
  "id" serial PRIMARY KEY NOT NULL,
  "finance_id" integer NOT NULL REFERENCES "idesign_orders"("id") ON DELETE CASCADE,
  "amount" text NOT NULL,
  "payment_status" text NOT NULL DEFAULT 'Unpaid',
  "invoice_no" text,
  "invoice_date" date,
  "due_date" date,
  "payment_date" date,
  "invoice_file_url" text,
  "invoice_file_name" text,
  "note" text,
  "created_by" integer REFERENCES "admin_users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "finance_payments_finance_idx" ON "finance_payments" ("finance_id");
