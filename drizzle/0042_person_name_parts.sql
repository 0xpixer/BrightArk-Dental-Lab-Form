ALTER TABLE "admin_users" ADD COLUMN "name_prefix" text;--> statement-breakpoint
ALTER TABLE "admin_users" ADD COLUMN "first_name" text;--> statement-breakpoint
ALTER TABLE "admin_users" ADD COLUMN "last_name" text;--> statement-breakpoint
ALTER TABLE "crm_doctors" ADD COLUMN "name_prefix" text;--> statement-breakpoint
ALTER TABLE "crm_doctors" ADD COLUMN "first_name" text;--> statement-breakpoint
ALTER TABLE "crm_doctors" ADD COLUMN "last_name" text;--> statement-breakpoint
ALTER TABLE "crm_doctors" ADD COLUMN "duplicate_ok_key" text;--> statement-breakpoint
ALTER TABLE "pending_registrations" ADD COLUMN "name_prefix" text;--> statement-breakpoint
ALTER TABLE "pending_registrations" ADD COLUMN "first_name" text;--> statement-breakpoint
ALTER TABLE "pending_registrations" ADD COLUMN "last_name" text;--> statement-breakpoint
-- Split existing names into prefix / first / last (same rules as splitFullName in src/lib/personName.ts):
-- a leading title becomes the prefix (default Dr), the last word the last name, the rest the first name.
-- The display name is then recomposed as "Prefix First Last".
WITH cleaned AS (
  SELECT id, btrim(regexp_replace(full_name, '\s+', ' ', 'g')) AS name FROM crm_doctors
), matched AS (
  SELECT id, name, regexp_match(name, '^\s*(drg|dr|doctor|professor|prof|mrs|mr|ms|miss|nurse)(?:\.\s*|\s+)(.+)$', 'i') AS m FROM cleaned WHERE name <> ''
), parts AS (
  SELECT id,
    CASE lower(m[1]) WHEN 'drg' THEN 'Dr' WHEN 'dr' THEN 'Dr' WHEN 'doctor' THEN 'Dr' WHEN 'prof' THEN 'Prof' WHEN 'professor' THEN 'Prof'
      WHEN 'mr' THEN 'Mr' WHEN 'mrs' THEN 'Mrs' WHEN 'ms' THEN 'Ms' WHEN 'miss' THEN 'Miss' WHEN 'nurse' THEN 'Nurse' ELSE 'Dr' END AS prefix,
    btrim(coalesce(m[2], name)) AS rest
  FROM matched
)
UPDATE crm_doctors AS c SET
  name_prefix = p.prefix,
  first_name = CASE WHEN position(' ' in p.rest) > 0 THEN regexp_replace(p.rest, ' [^ ]*$', '') END,
  last_name = regexp_replace(p.rest, '^.* ', ''),
  full_name = btrim(concat_ws(' ', p.prefix, CASE WHEN position(' ' in p.rest) > 0 THEN regexp_replace(p.rest, ' [^ ]*$', '') END, regexp_replace(p.rest, '^.* ', '')))
FROM parts AS p WHERE c.id = p.id AND c.last_name IS NULL;
--> statement-breakpoint
WITH cleaned AS (
  SELECT id, btrim(regexp_replace(full_name, '\s+', ' ', 'g')) AS name FROM admin_users WHERE role = 'doctor' AND full_name IS NOT NULL
), matched AS (
  SELECT id, name, regexp_match(name, '^\s*(drg|dr|doctor|professor|prof|mrs|mr|ms|miss|nurse)(?:\.\s*|\s+)(.+)$', 'i') AS m FROM cleaned WHERE name <> ''
), parts AS (
  SELECT id,
    CASE lower(m[1]) WHEN 'drg' THEN 'Dr' WHEN 'dr' THEN 'Dr' WHEN 'doctor' THEN 'Dr' WHEN 'prof' THEN 'Prof' WHEN 'professor' THEN 'Prof'
      WHEN 'mr' THEN 'Mr' WHEN 'mrs' THEN 'Mrs' WHEN 'ms' THEN 'Ms' WHEN 'miss' THEN 'Miss' WHEN 'nurse' THEN 'Nurse' ELSE 'Dr' END AS prefix,
    btrim(coalesce(m[2], name)) AS rest
  FROM matched
)
UPDATE admin_users AS u SET
  name_prefix = p.prefix,
  first_name = CASE WHEN position(' ' in p.rest) > 0 THEN regexp_replace(p.rest, ' [^ ]*$', '') END,
  last_name = regexp_replace(p.rest, '^.* ', ''),
  full_name = btrim(concat_ws(' ', p.prefix, CASE WHEN position(' ' in p.rest) > 0 THEN regexp_replace(p.rest, ' [^ ]*$', '') END, regexp_replace(p.rest, '^.* ', '')))
FROM parts AS p WHERE u.id = p.id AND u.last_name IS NULL;
--> statement-breakpoint
-- Tag renames: KA -> Member, Non-KA -> Regular (VIP is new).
UPDATE crm_doctors SET account_type = 'Member' WHERE account_type = 'KA';
--> statement-breakpoint
UPDATE crm_doctors SET account_type = 'Regular' WHERE account_type = 'Non-KA';
