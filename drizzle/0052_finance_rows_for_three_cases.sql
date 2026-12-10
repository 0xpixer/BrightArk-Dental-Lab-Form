-- Three clear aligner orders submitted before Finance records were created automatically (0037) never got one.
-- Same values as createFinanceRowForCase; prices stay empty for admin.
INSERT INTO "idesign_orders" (
  "case_id", "order_no", "patient_name", "category", "doctor_account_id", "doctor_name", "sales_account_id", "salesperson_name",
  "country", "latest_progress", "payment_status", "source_created_on", "source_updated_on", "created_by"
)
SELECT
  c."id", c."order_no", c."patient_name", 'iAlign', d."id", coalesce(nullif(d."full_name", ''), d."username", '-'), s."id", coalesce(nullif(s."full_name", ''), s."username", '-'),
  coalesce(nullif(d."country", ''), '-'), 'Entering Info', 'Invoice not issue', (c."created_at" AT TIME ZONE 'UTC')::date, (c."created_at" AT TIME ZONE 'UTC')::date, c."created_by"
FROM "idesign_cases" c
LEFT JOIN "admin_users" d ON d."id" = c."doctor_account_id"
LEFT JOIN "admin_users" s ON s."id" = coalesce(c."sales_account_id", (
  SELECT a."sales_id" FROM "sales_doctor_assignments" a WHERE a."doctor_id" = c."doctor_account_id" ORDER BY a."created_at" LIMIT 1
))
WHERE c."order_no" IN ('IDA-20261118-79989F', 'IDA-20261110-137B81', 'IDA-20261104-2C16EC')
  AND c."imported_order_id" IS NULL
ON CONFLICT ("case_id") DO NOTHING;
