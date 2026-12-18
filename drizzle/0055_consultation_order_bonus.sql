-- Phase 1b: every N paid clear aligner orders earn one consultation credit. Each bonus names the orders it used
-- in period_key ("orders:12,15"), so the same pair can never be credited twice, even by concurrent runs.
CREATE UNIQUE INDEX IF NOT EXISTS "consultation_credit_ledger_order_bonus_idx" ON "consultation_credit_ledger" ("period_key")
  WHERE "reason" = 'paid_order_bonus';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultation_order_credits_open_idx" ON "consultation_order_credits" ("doctor_account_id")
  WHERE "ledger_id" IS NULL AND "expired_at" IS NULL;
