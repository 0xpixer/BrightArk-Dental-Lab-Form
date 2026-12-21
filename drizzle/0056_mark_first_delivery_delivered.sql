-- Two orders have a recorded first delivery but stayed Shipped: IDA-20261118-79989F was pre-filled with batch 1-10
-- and no date before sales entered the date, and IMP-00000041 was dated before deliveries moved the status.
-- Skipped if the status or the delivery has changed since. The linked imported order mirrors the status.
WITH moved AS (
  UPDATE "idesign_cases" c SET "latest_progress" = 'Delivered', "updated_at" = now()
  FROM "aligner_production" p
  WHERE p."case_id" = c."id" AND p."delivered_batch" IS NOT NULL AND p."batch_delivered_on" IS NOT NULL
    AND c."order_no" IN ('IDA-20261118-79989F', 'IMP-00000041') AND c."latest_progress" = 'Shipped'
  RETURNING c."id", c."imported_order_id"
), mirrored AS (
  UPDATE "idesign_orders" o SET "latest_progress" = 'Delivered', "source_updated_on" = (now() AT TIME ZONE 'UTC')::date, "updated_at" = now()
  FROM moved WHERE o."id" = moved."imported_order_id"
)
INSERT INTO "idesign_case_activities" ("case_id", "event_type", "detail", "actor_role", "actor_name")
SELECT "id", 'status_changed', 'Status changed from Shipped to Delivered (first stages delivered)', 'system', 'System' FROM moved;
