-- DropIndex
DROP INDEX "GameSession_gameMode_level_idx";

-- DropIndex
DROP INDEX "GameSession_wpm_idx";

-- DropIndex
DROP INDEX "User_email_idx";

-- DropIndex
DROP INDEX "UserAchievement_userId_idx";

-- CreateIndex
CREATE INDEX "RaceResult_userId_createdAt_idx" ON "RaceResult"("userId", "createdAt" DESC);
