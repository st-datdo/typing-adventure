-- CreateIndex
CREATE INDEX "GameSession_gameMode_level_userId_score_createdAt_idx" ON "GameSession"("gameMode", "level", "userId", "score" DESC, "createdAt");
