ALTER TABLE "Assignment" ADD COLUMN "lessonIndex" INTEGER;

UPDATE "Assignment" SET "gameMode" = 'classic' WHERE "gameMode" IN ('words', 'sentences');

UPDATE "Assignment" SET "lessonIndex" = 0 WHERE "gameMode" = 'lesson' AND "lessonIndex" IS NULL;
