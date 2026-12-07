-- Split Clear Aligners 101 into topic sections by tag. The portal getting-started guide moves to the Knowledge Base.
UPDATE "academy_articles" SET "section" = 'clinical-cases' WHERE "section" = 'clear-aligners-101' AND "slug" IN ('clinical-gallery-crowding-and-narrow-arches', 'clinical-optimization-in-brightark-treatment-plans');
--> statement-breakpoint
UPDATE "academy_articles" SET "section" = 'plan-review' WHERE "section" = 'clear-aligners-101' AND "slug" IN ('plan-review-tooth-morphology', 'plan-review-initial-relationship', 'plan-review-final-positions-occlusion', 'plan-review-final-positions-safe-limits', 'plan-review-staging', 'plan-review-attachments', 'plan-review-elastics', 'plan-review-gingiva-periodontium');
--> statement-breakpoint
UPDATE "academy_articles" SET "section" = 'attachment-bonding' WHERE "section" = 'clear-aligners-101' AND "slug" IN ('attachment-bonding-kit-and-preparation', 'attachment-bonding-template-and-curing', 'attachment-bonding-tips-etching-and-adhesive', 'attachment-bonding-tips-resin-and-template');
--> statement-breakpoint
UPDATE "academy_articles" SET "section" = 'ipr' WHERE "section" = 'clear-aligners-101' AND "slug" IN ('ipr-indications-and-contraindications', 'ipr-principles', 'ipr-high-speed-burs', 'ipr-diamond-strips-and-discs', 'ipr-precautions', 'ipr-clinical-tips-measuring-and-recording');
--> statement-breakpoint
UPDATE "academy_articles" SET "section" = 'knowledge-base', "position" = 5 WHERE "section" = 'clear-aligners-101' AND "slug" = 'getting-started-with-the-brightark-order-portal';
