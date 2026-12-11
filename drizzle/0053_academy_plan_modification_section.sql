-- The iDesign plan-editing guide becomes the first Advanced Courses topic, "Modifying a Treatment Plan".
UPDATE "academy_articles" SET "section" = 'plan-modification', "position" = 0 WHERE "section" = 'knowledge-base' AND "slug" = 'how-to-edit-a-treatment-plan';
