-- Records without a sales account take the one the same doctor's other records all share.
UPDATE "idesign_orders" o
SET "sales_account_id" = m."sales_account_id", "assignment_updated_at" = now()
FROM (
  SELECT "doctor_name", min("sales_account_id") AS "sales_account_id"
  FROM "idesign_orders"
  WHERE "sales_account_id" IS NOT NULL AND trim("doctor_name") NOT IN ('', '-')
  GROUP BY "doctor_name"
  HAVING count(DISTINCT "sales_account_id") = 1
) m
WHERE o."sales_account_id" IS NULL AND o."doctor_name" = m."doctor_name";
--> statement-breakpoint
-- Aligner cases created from those records follow them (as syncImportedIDesignCases does).
UPDATE "idesign_cases" c
SET "sales_account_id" = o."sales_account_id"
FROM "idesign_orders" o
WHERE c."imported_order_id" = o."id" AND c."sales_account_id" IS NULL AND o."sales_account_id" IS NOT NULL;
