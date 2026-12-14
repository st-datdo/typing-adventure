-- CreateTable
CREATE TABLE "DailyChallengeResult" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dayKey" TEXT NOT NULL,
    "ageGroup" TEXT NOT NULL DEFAULT 'big',
    "wpm" INTEGER NOT NULL,
    "accuracy" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,
    "timeSeconds" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyChallengeResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DailyChallengeResult_dayKey_ageGroup_idx" ON "DailyChallengeResult"("dayKey", "ageGroup");

-- CreateIndex
CREATE UNIQUE INDEX "DailyChallengeResult_userId_dayKey_key" ON "DailyChallengeResult"("userId", "dayKey");

-- AddForeignKey
ALTER TABLE "DailyChallengeResult" ADD CONSTRAINT "DailyChallengeResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
